import { createWorker } from "tesseract.js";
import * as fs from "fs";

export interface OcrCandidateVote {
  candidateName: string;
  votes: number;
  confidence: number;
}

export interface OcrResult {
  rawText: string;
  candidateVotes: OcrCandidateVote[];
  overallConfidence: number;
  success: boolean;
  error?: string;
}

/**
 * Runs OCR on the given file path and attempts to extract candidate vote tallies.
 */
export async function runOcr(filePath: string, mimeType: string): Promise<OcrResult> {
  const imagePath = filePath;
  const tempConverted: string | null = null;

  try {
    // PDF: convert first page to image using sharp (if available)
    if (mimeType === "application/pdf") {
      // For PDFs, we try to use a buffer read approach;
      // Tesseract can handle images, so we skip PDF conversion in this impl
      // and rely on tesseract's built-in handling for common image types.
      // A production implementation would use pdf2pic or pdftoppm.
      return {
        rawText: "",
        candidateVotes: [],
        overallConfidence: 0,
        success: false,
        error: "PDF OCR requires server-side PDF-to-image conversion. Please upload a JPG or PNG.",
      };
    }

    const worker = await createWorker("eng");
    const {
      data: { text, confidence },
    } = await worker.recognize(imagePath);
    await worker.terminate();

    const candidateVotes = parseVotesFromText(text);

    return {
      rawText: text,
      candidateVotes,
      overallConfidence: confidence,
      success: true,
    };
  } catch (err) {
    return {
      rawText: "",
      candidateVotes: [],
      overallConfidence: 0,
      success: false,
      error: err instanceof Error ? err.message : "OCR failed",
    };
  } finally {
    if (tempConverted && fs.existsSync(tempConverted)) {
      fs.unlinkSync(tempConverted);
    }
  }
}

/**
 * Heuristically extracts candidate name + vote pairs from OCR text.
 * Looks for lines that contain a name followed by a number.
 */
function parseVotesFromText(text: string): OcrCandidateVote[] {
  const results: OcrCandidateVote[] = [];
  const lines = text.split("\n").filter((l) => l.trim());

  for (const line of lines) {
    // Match patterns like "JOHN DOE  1234" or "John Doe: 1,234"
    const match = line.match(/^([A-Za-z\s\.\-']+?)\s+(\d[\d,]*)\s*$/);
    if (match) {
      const name = match[1].trim();
      const votes = parseInt(match[2].replace(/,/g, ""), 10);
      if (name.length >= 3 && !isNaN(votes)) {
        results.push({ candidateName: name, votes, confidence: 0.7 });
      }
    }
  }

  return results;
}
