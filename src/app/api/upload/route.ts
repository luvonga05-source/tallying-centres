import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user || user.role !== "AGENT") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const resultId = formData.get("resultId") as string | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "No file provided" }, { status: 400 });
    }

    if (!resultId) {
      return NextResponse.json({ success: false, error: "resultId is required" }, { status: 400 });
    }

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { success: false, error: "Only PDF, JPG, and PNG files are allowed" },
        { status: 400 }
      );
    }

    // Validate file size
    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { success: false, error: "File must not exceed 10 MB" },
        { status: 400 }
      );
    }

    // Verify result belongs to this agent
    const result = await prisma.result.findUnique({ where: { id: resultId } });
    if (!result || result.agentId !== user.id) {
      return NextResponse.json(
        { success: false, error: "Result not found or access denied" },
        { status: 404 }
      );
    }

    // Build upload path
    const uploadDir = path.join(process.cwd(), "uploads");
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    const ext = file.name.split(".").pop() ?? "bin";
    const fileName = `${resultId}-${Date.now()}.${ext}`;
    const filePath = path.join(uploadDir, fileName);

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(filePath, buffer);

    // Save to DB (upsert in case re-upload)
    const existingForm = await prisma.uploadedForm.findUnique({ where: { resultId } });

    let uploadedForm;
    if (existingForm) {
      uploadedForm = await prisma.uploadedForm.update({
        where: { resultId },
        data: {
          filePath: `/uploads/${fileName}`,
          fileType: file.type,
          fileSizeBytes: file.size,
          ocrStatus: "PENDING",
          ocrRawText: null,
          ocrData: undefined,
          ocrConfidence: null,
        },
      });
    } else {
      uploadedForm = await prisma.uploadedForm.create({
        data: {
          resultId,
          filePath: `/uploads/${fileName}`,
          fileType: file.type,
          fileSizeBytes: file.size,
          ocrStatus: "PENDING",
        },
      });
    }

    await createAuditLog({
      action: "FORM_UPLOADED",
      entityType: "UploadedForm",
      entityId: uploadedForm.id,
      agentId: user.id,
      changes: { resultId, fileName, fileType: file.type, fileSize: file.size },
      request: req,
    });

    // Trigger OCR asynchronously (fire-and-forget via fetch to ocr endpoint)
    const ocrUrl = new URL(`/api/ocr/${uploadedForm.id}`, req.url);
    fetch(ocrUrl.toString(), {
      method: "POST",
      headers: { Cookie: req.headers.get("cookie") ?? "" },
    }).catch((err) => console.error("OCR trigger failed:", err));

    return NextResponse.json(
      {
        success: true,
        data: {
          id: uploadedForm.id,
          filePath: uploadedForm.filePath,
          ocrStatus: uploadedForm.ocrStatus,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
