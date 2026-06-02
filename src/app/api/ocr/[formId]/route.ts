import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { runOcr } from "@/lib/ocr";

// POST /api/ocr/[formId] - runs OCR on an uploaded form
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ formId: string }> }
) {
  try {
    const user = await getAuthUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { formId } = await params;
    const form = await prisma.uploadedForm.findUnique({
      where: { id: formId },
      include: { result: { include: { votes: { include: { candidate: true } } } } },
    });

    if (!form) {
      return NextResponse.json({ success: false, error: "Form not found" }, { status: 404 });
    }

    // Agents can only trigger OCR for their own forms
    if (user.role === "AGENT" && form.result.agentId !== user.id) {
      return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
    }

    await prisma.uploadedForm.update({
      where: { id: formId },
      data: { ocrStatus: "PROCESSING" },
    });

    const absolutePath = path.join(process.cwd(), form.filePath);
    const ocrResult = await runOcr(absolutePath, form.fileType);

    if (!ocrResult.success) {
      await prisma.uploadedForm.update({
        where: { id: formId },
        data: { ocrStatus: "FAILED", ocrRawText: ocrResult.error },
      });
      return NextResponse.json({ success: false, error: ocrResult.error }, { status: 422 });
    }

    // Compare OCR results with submitted votes and flag mismatches
    const submittedVotes = form.result.votes;
    let isFlagged = false;

    for (const vote of submittedVotes) {
      // NOTE: OCR name matching uses first-word heuristic; a production system
    // should use a proper fuzzy-matching library for higher accuracy.
    const ocrMatch = ocrResult.candidateVotes.find(
        (cv) =>
          cv.candidateName.toLowerCase().includes(vote.candidate.name.toLowerCase().split(" ")[0])
      );

      if (ocrMatch) {
        const mismatch = ocrMatch.votes !== vote.votes;
        if (mismatch) isFlagged = true;
        await prisma.resultVote.update({
          where: { id: vote.id },
          data: { ocrVotes: ocrMatch.votes, ocrMismatch: mismatch },
        });
      }
    }

    await prisma.uploadedForm.update({
      where: { id: formId },
      data: {
        ocrStatus: "COMPLETED",
        ocrRawText: ocrResult.rawText,
        ocrData: ocrResult.candidateVotes as unknown as object,
        ocrConfidence: ocrResult.overallConfidence,
      },
    });

    if (isFlagged) {
      await prisma.result.update({
        where: { id: form.resultId },
        data: { isFlagged: true },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        ocrStatus: "COMPLETED",
        ocrConfidence: ocrResult.overallConfidence,
        candidateVotes: ocrResult.candidateVotes,
        isFlagged,
      },
    });
  } catch (err) {
    console.error("OCR error:", err);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

// GET /api/ocr/[formId] - get OCR status
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ formId: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const { formId } = await params;
  const form = await prisma.uploadedForm.findUnique({ where: { id: formId } });
  if (!form) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    data: {
      ocrStatus: form.ocrStatus,
      ocrConfidence: form.ocrConfidence,
      ocrData: form.ocrData,
    },
  });
}
