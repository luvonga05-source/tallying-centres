import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

// GET /api/admin/results - list all submissions
export async function GET(req: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    const ward = url.searchParams.get("ward");
    const flagged = url.searchParams.get("flagged");

    const results = await prisma.result.findMany({
      where: {
        ...(status ? { status: status as "PENDING" | "APPROVED" | "REJECTED" } : {}),
        ...(flagged === "true" ? { isFlagged: true } : {}),
        ...(ward ? { pollingCenter: { ward } } : {}),
      },
      include: {
        pollingCenter: true,
        agent: { select: { id: true, name: true, phone: true } },
        votes: { include: { candidate: true } },
        form: true,
        approvedBy: { select: { id: true, name: true } },
      },
      orderBy: { submittedAt: "desc" },
    });

    const total = await prisma.pollingCenter.count();
    const reported = await prisma.result.count();

    return NextResponse.json({
      success: true,
      data: { results, summary: { total, reported, pending: total - reported } },
    });
  } catch (err) {
    console.error("Admin list results error:", err);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
