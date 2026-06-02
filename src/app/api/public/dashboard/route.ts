import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [allCenters, allCandidates, approvedResults] = await Promise.all([
      prisma.pollingCenter.findMany({ orderBy: { ward: "asc" } }),
      prisma.candidate.findMany({ orderBy: { order: "asc" } }),
      prisma.result.findMany({
        where: { status: "APPROVED" },
        include: {
          votes: { include: { candidate: true } },
          pollingCenter: true,
        },
      }),
    ]);

    const totalCenters = allCenters.length;
    const reportedCenters = approvedResults.length;
    const pendingCenters = totalCenters - reportedCenters;
    const percentageReporting =
      totalCenters > 0 ? Math.round((reportedCenters / totalCenters) * 100) : 0;

    // Tally votes per candidate
    const candidateTotals: Record<string, number> = {};
    for (const result of approvedResults) {
      for (const vote of result.votes) {
        candidateTotals[vote.candidateId] =
          (candidateTotals[vote.candidateId] ?? 0) + vote.votes;
      }
    }

    const grandTotal = Object.values(candidateTotals).reduce((a, b) => a + b, 0);

    const candidates = allCandidates.map((c) => ({
      id: c.id,
      name: c.name,
      party: c.party,
      photoUrl: c.photoUrl,
      totalVotes: candidateTotals[c.id] ?? 0,
      percentage:
        grandTotal > 0
          ? Math.round(((candidateTotals[c.id] ?? 0) / grandTotal) * 1000) / 10
          : 0,
    }));

    // Sort by votes descending (leaderboard)
    candidates.sort((a, b) => b.totalVotes - a.totalVotes);

    // Group by ward
    const wardMap: Record<
      string,
      { ward: string; totalCenters: number; reportedCenters: number; candidates: { candidateId: string; candidateName: string; votes: number }[] }
    > = {};

    for (const center of allCenters) {
      if (!wardMap[center.ward]) {
        wardMap[center.ward] = {
          ward: center.ward,
          totalCenters: 0,
          reportedCenters: 0,
          candidates: allCandidates.map((c) => ({
            candidateId: c.id,
            candidateName: c.name,
            votes: 0,
          })),
        };
      }
      wardMap[center.ward].totalCenters++;
    }

    for (const result of approvedResults) {
      const ward = result.pollingCenter.ward;
      if (wardMap[ward]) {
        wardMap[ward].reportedCenters++;
        for (const vote of result.votes) {
          const candidateEntry = wardMap[ward].candidates.find(
            (c) => c.candidateId === vote.candidateId
          );
          if (candidateEntry) candidateEntry.votes += vote.votes;
        }
      }
    }

    const wardResults = Object.values(wardMap).sort((a, b) => a.ward.localeCompare(b.ward));

    return NextResponse.json({
      success: true,
      data: {
        totalCenters,
        reportedCenters,
        pendingCenters,
        percentageReporting,
        candidates,
        wardResults,
        lastUpdated: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("Public dashboard error:", err);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
