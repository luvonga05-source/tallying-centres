"use client";

import { useEffect, useState, FormEvent, useRef } from "react";
import { useRouter } from "next/navigation";

interface Candidate {
  id: string;
  name: string;
  party: string;
}

interface PollingCenter {
  id: string;
  name: string;
  ward: string;
  code: string;
}

interface ResultVote {
  candidateId: string;
  votes: number;
  ocrVotes?: number;
  ocrMismatch: boolean;
  candidate: Candidate;
}

interface UploadedForm {
  id: string;
  filePath: string;
  ocrStatus: string;
  ocrConfidence?: number;
}

interface SubmittedResult {
  id: string;
  status: string;
  submittedAt: string;
  votes: ResultVote[];
  form?: UploadedForm;
  isFlagged: boolean;
  notes?: string;
}

export default function AgentDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; pollingCenterId?: string } | null>(null);
  const [pollingCenter, setPollingCenter] = useState<PollingCenter | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [submittedResult, setSubmittedResult] = useState<SubmittedResult | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function init() {
      try {
        const meRes = await fetch("/api/auth/me");
        if (!meRes.ok) { router.push("/agent/login"); return; }
        const meJson = await meRes.json();
        if (!meJson.success || meJson.data.role !== "AGENT") {
          router.push("/agent/login"); return;
        }
        setUser(meJson.data);

        const [candidatesRes, existingRes] = await Promise.all([
          fetch("/api/candidates"),
          fetch("/api/results"),
        ]);

        if (candidatesRes.ok) {
          const cJson = await candidatesRes.json();
          if (cJson.success) {
            setCandidates(cJson.data);
            const initial: Record<string, string> = {};
            for (const c of cJson.data) initial[c.id] = "";
            setVotes(initial);
          }
        }

        if (existingRes.ok) {
          const rJson = await existingRes.json();
          if (rJson.success && rJson.data) setSubmittedResult(rJson.data);
        }

        if (meJson.data.pollingCenterId) {
          const pcRes = await fetch(`/api/polling-centers/${meJson.data.pollingCenterId}`);
          if (pcRes.ok) {
            const pcJson = await pcRes.json();
            if (pcJson.success) setPollingCenter(pcJson.data);
          }
        }
      } catch (err) {
        console.error(err);
        setError("Failed to load dashboard data. Please refresh the page.");
      }
    }
    init();
  }, [router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!file) { setError("Please upload Form 35A before submitting."); return; }
    if (!user?.pollingCenterId) { setError("No polling center assigned."); return; }

    const voteData = candidates.map((c) => ({
      candidateId: c.id,
      votes: parseInt(votes[c.id] ?? "0", 10),
    }));

    if (voteData.some((v) => isNaN(v.votes) || v.votes < 0)) {
      setError("All votes must be non-negative integers.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pollingCenterId: user.pollingCenterId, votes: voteData }),
      });
      const json = await res.json();
      if (!json.success) { setError(json.error); setSubmitting(false); return; }

      const resultId = json.data.id;

      // Upload form
      setUploading(true);
      const formData = new FormData();
      formData.append("file", file);
      formData.append("resultId", resultId);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      const uploadJson = await uploadRes.json();
      setUploading(false);

      if (!uploadJson.success) {
        setError(`Results saved but form upload failed: ${uploadJson.error}`);
      } else {
        setSuccess("Results submitted successfully! OCR processing started.");
        const latest = await fetch("/api/results");
        const latestJson = await latest.json();
        if (latestJson.success) setSubmittedResult(latestJson.data);
      }
    } catch {
      setError("Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/agent/login");
  }

  const STATUS_COLORS: Record<string, string> = {
    PENDING: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
    APPROVED: "bg-green-500/20 text-green-300 border-green-500/30",
    REJECTED: "bg-red-500/20 text-red-300 border-red-500/30",
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-900 via-black to-red-900 text-white">
      <header className="bg-black/60 backdrop-blur-sm border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-white">🗳️ Agent Portal</h1>
            <p className="text-sm text-gray-400">{user?.name}</p>
          </div>
          <button
            onClick={handleLogout}
            className="px-4 py-2 text-sm bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {pollingCenter && (
          <div className="bg-white/10 border border-white/10 rounded-xl p-4 mb-6">
            <p className="text-sm text-gray-400">Assigned Polling Center</p>
            <p className="text-lg font-semibold">{pollingCenter.name}</p>
            <p className="text-sm text-gray-400">
              {pollingCenter.ward} — {pollingCenter.code}
            </p>
          </div>
        )}

        {submittedResult ? (
          <div className="bg-white/10 border border-white/10 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Submitted Results</h2>
              <span
                className={`text-xs font-medium px-3 py-1 rounded-full border ${STATUS_COLORS[submittedResult.status] ?? ""}`}
              >
                {submittedResult.status}
              </span>
            </div>

            {submittedResult.isFlagged && (
              <div className="bg-orange-900/50 border border-orange-500/50 rounded-xl p-3 mb-4 text-sm text-orange-300">
                ⚠️ This submission has been flagged for review due to OCR discrepancies.
              </div>
            )}

            {submittedResult.notes && (
              <div className="bg-blue-900/30 border border-blue-500/30 rounded-xl p-3 mb-4 text-sm text-blue-300">
                📝 Admin note: {submittedResult.notes}
              </div>
            )}

            <table className="w-full text-sm mb-4">
              <thead>
                <tr className="text-gray-400 text-left border-b border-white/10">
                  <th className="pb-2">Candidate</th>
                  <th className="pb-2">Party</th>
                  <th className="pb-2 text-right">Votes</th>
                  <th className="pb-2 text-right">OCR</th>
                </tr>
              </thead>
              <tbody>
                {submittedResult.votes.map((v) => (
                  <tr key={v.candidateId} className={`border-b border-white/5 ${v.ocrMismatch ? "bg-orange-500/10" : ""}`}>
                    <td className="py-2">{v.candidate.name}</td>
                    <td className="py-2 text-gray-400">{v.candidate.party}</td>
                    <td className="py-2 text-right font-mono">{v.votes.toLocaleString()}</td>
                    <td className="py-2 text-right font-mono text-gray-400">
                      {v.ocrVotes !== undefined ? (
                        <span className={v.ocrMismatch ? "text-orange-400" : "text-green-400"}>
                          {v.ocrVotes.toLocaleString()}
                        </span>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {submittedResult.form && (
              <div className="mt-4 p-3 bg-white/5 rounded-xl text-sm">
                <p className="text-gray-400 mb-1">Form 35A</p>
                <div className="flex items-center justify-between">
                  <a
                    href={submittedResult.form.filePath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-400 hover:underline"
                  >
                    View Uploaded Form
                  </a>
                  <span className="text-xs text-gray-500">
                    OCR: {submittedResult.form.ocrStatus}
                    {submittedResult.form.ocrConfidence !== undefined &&
                      ` (${Math.round(submittedResult.form.ocrConfidence)}% confidence)`}
                  </span>
                </div>
              </div>
            )}

            <p className="text-xs text-gray-500 mt-4">
              Submitted: {new Date(submittedResult.submittedAt).toLocaleString()}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="bg-white/10 border border-white/10 rounded-2xl p-6 space-y-6">
            <h2 className="text-lg font-semibold">Submit Polling Center Results</h2>

            {/* Vote entries */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-gray-400 uppercase tracking-wider">
                Vote Tallies
              </h3>
              {candidates.length === 0 ? (
                <p className="text-gray-500 text-sm">Loading candidates…</p>
              ) : (
                candidates.map((c) => (
                  <div key={c.id} className="flex items-center gap-4">
                    <div className="flex-1">
                      <p className="font-medium">{c.name}</p>
                      <p className="text-sm text-gray-400">{c.party}</p>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={votes[c.id] ?? ""}
                      onChange={(e) =>
                        setVotes((prev) => ({ ...prev, [c.id]: e.target.value }))
                      }
                      placeholder="0"
                      required
                      className="w-32 bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-right font-mono text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                ))
              )}
            </div>

            {/* File Upload */}
            <div>
              <h3 className="text-sm font-medium text-gray-400 uppercase tracking-wider mb-2">
                Form 35A Upload <span className="text-red-400">*</span>
              </h3>
              <div
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-white/20 rounded-xl p-6 text-center cursor-pointer hover:border-green-500/50 transition-colors"
              >
                {file ? (
                  <div>
                    <p className="text-green-400 font-medium">{file.name}</p>
                    <p className="text-xs text-gray-400 mt-1">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-gray-400">Click to upload PDF, JPG, or PNG</p>
                    <p className="text-xs text-gray-600 mt-1">Max 10 MB</p>
                  </div>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>

            {error && (
              <div className="bg-red-900/50 border border-red-500/50 rounded-xl px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            {success && (
              <div className="bg-green-900/50 border border-green-500/50 rounded-xl px-4 py-3 text-sm text-green-300">
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || uploading}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-green-800 disabled:cursor-not-allowed rounded-xl py-3 font-semibold text-white transition-colors"
            >
              {uploading ? "Uploading form…" : submitting ? "Submitting…" : "Submit Results"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
