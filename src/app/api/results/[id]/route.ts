import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

// GET /api/results/[id]
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const result = await prisma.result.findUnique({
      where: { id },
      include: {
        votes: { include: { candidate: true } },
        pollingCenter: true,
        agent: { select: { id: true, name: true, phone: true } },
        form: true,
        approvedBy: { select: { id: true, name: true } },
      },
    });

    if (!result) {
      return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
    }

    // Agents can only see their own result
    if (user.role === "AGENT" && result.agentId !== user.id) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    console.error("Get result error:", err);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
