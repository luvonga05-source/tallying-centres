import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { createAuditLog, getClientIp } from "@/lib/audit";

// POST /api/results - agent submits results
export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user || user.role !== "AGENT") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { pollingCenterId, votes } = body as {
      pollingCenterId: string;
      votes: { candidateId: string; votes: number }[];
    };

    if (!pollingCenterId || !votes?.length) {
      return NextResponse.json(
        { success: false, error: "pollingCenterId and votes are required" },
        { status: 400 }
      );
    }

    // Validate votes are non-negative integers
    for (const v of votes) {
      if (typeof v.votes !== "number" || !Number.isInteger(v.votes) || v.votes < 0) {
        return NextResponse.json(
          { success: false, error: "Votes must be non-negative integers" },
          { status: 400 }
        );
      }
    }

    // Check agent is assigned to this polling center
    const agent = await prisma.agent.findUnique({ where: { id: user.id } });
    if (!agent || agent.pollingCenterId !== pollingCenterId) {
      return NextResponse.json(
        { success: false, error: "You are not assigned to this polling center" },
        { status: 403 }
      );
    }

    // Check for duplicate submission
    const existing = await prisma.result.findUnique({ where: { pollingCenterId } });
    if (existing) {
      return NextResponse.json(
        { success: false, error: "Results already submitted for this polling center" },
        { status: 409 }
      );
    }

    // Verify all candidates exist
    const candidateIds = votes.map((v) => v.candidateId);
    const candidates = await prisma.candidate.findMany({ where: { id: { in: candidateIds } } });
    if (candidates.length !== candidateIds.length) {
      return NextResponse.json(
        { success: false, error: "One or more candidate IDs are invalid" },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);

    const result = await prisma.result.create({
      data: {
        pollingCenterId,
        agentId: user.id,
        submitterIp: ip,
        votes: {
          create: votes.map((v) => ({
            candidateId: v.candidateId,
            votes: v.votes,
          })),
        },
      },
      include: {
        votes: { include: { candidate: true } },
        pollingCenter: true,
      },
    });

    await createAuditLog({
      action: "RESULT_SUBMITTED",
      entityType: "Result",
      entityId: result.id,
      agentId: user.id,
      changes: { pollingCenterId, votes },
      request: req,
    });

    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (err) {
    console.error("Submit results error:", err);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// GET /api/results - agent gets their submitted result
export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user || user.role !== "AGENT") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const agent = await prisma.agent.findUnique({ where: { id: user.id } });
    if (!agent?.pollingCenterId) {
      return NextResponse.json({ success: true, data: null });
    }

    const result = await prisma.result.findUnique({
      where: { pollingCenterId: agent.pollingCenterId },
      include: {
        votes: { include: { candidate: true } },
        pollingCenter: true,
        form: true,
      },
    });

    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    console.error("Get results error:", err);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
