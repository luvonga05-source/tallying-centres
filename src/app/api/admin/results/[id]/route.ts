import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";

// GET /api/admin/results/[id]
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await prisma.result.findUnique({
    where: { id },
    include: {
      pollingCenter: true,
      agent: { select: { id: true, name: true, phone: true } },
      votes: { include: { candidate: true } },
      form: true,
      approvedBy: { select: { id: true, name: true } },
    },
  });

  if (!result) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  // Fetch audit logs for this result separately (string-based entity reference)
  const auditLogs = await prisma.auditLog.findMany({
    where: { entityType: "Result", entityId: id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return NextResponse.json({ success: true, data: { ...result, auditLogs } });
}

// PATCH /api/admin/results/[id] - approve, reject, or edit
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { action, notes, votes } = body as {
      action?: "APPROVE" | "REJECT";
      notes?: string;
      votes?: { candidateId: string; votes: number }[];
    };

    const existing = await prisma.result.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};
    const auditChanges: Record<string, unknown> = {};

    if (action === "APPROVE") {
      updates.status = "APPROVED";
      updates.approvedById = user.id;
      updates.approvedAt = new Date();
      auditChanges.action = "APPROVED";
    } else if (action === "REJECT") {
      updates.status = "REJECTED";
      updates.approvedById = user.id;
      updates.approvedAt = new Date();
      auditChanges.action = "REJECTED";
    }

    if (notes !== undefined) {
      updates.notes = notes;
      auditChanges.notes = notes;
    }

    const result = await prisma.result.update({
      where: { id },
      data: updates,
    });

    // Edit individual votes
    if (votes?.length) {
      for (const v of votes) {
        if (!Number.isInteger(v.votes) || v.votes < 0) {
          return NextResponse.json(
            { success: false, error: "Votes must be non-negative integers" },
            { status: 400 }
          );
        }
        const existing = await prisma.resultVote.findFirst({
          where: { resultId: id, candidateId: v.candidateId },
        });
        if (existing) {
          auditChanges[`vote_${v.candidateId}`] = { from: existing.votes, to: v.votes };
          await prisma.resultVote.update({
            where: { id: existing.id },
            data: { votes: v.votes },
          });
        }
      }
    }

    await createAuditLog({
      action: action ?? "RESULT_EDITED",
      entityType: "Result",
      entityId: id,
      adminId: user.id,
      changes: auditChanges,
      request: req,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    console.error("Admin update result error:", err);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
