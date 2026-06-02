"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Candidate {
  id: string;
  name: string;
  party: string;
}

interface ResultVote {
  id: string;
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

interface Result {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  submittedAt: string;
  submitterIp?: string;
  isFlagged: boolean;
  notes?: string;
  pollingCenter: { id: string; name: string; ward: string; code: string };
  agent: { id: string; name: string; phone: string };
  votes: ResultVote[];
  form?: UploadedForm;
  approvedBy?: { name: string };
  approvedAt?: string;
}

type FilterStatus = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

export default function AdminDashboard() {
  const router = useRouter();
  const [admin, setAdmin] = useState<{ name: string } | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [summary, setSummary] = useState({ total: 0, reported: 0, pending: 0 });
  const [filter, setFilter] = useState<FilterStatus>("ALL");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [selected, setSelected] = useState<Result | null>(null);
  const [actionNote, setActionNote] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [editVotes, setEditVotes] = useState<Record<string, string>>({});
  const [editMode, setEditMode] = useState(false);

  const fetchResults = useCallback(async () => {
    const params = new URLSearchParams();
    if (filter !== "ALL") params.set("status", filter);
    if (flaggedOnly) params.set("flagged", "true");
    const res = await fetch(`/api/admin/results?${params}`);
    const json = await res.json();
    if (json.success) {
      setResults(json.data.results);
      setSummary(json.data.summary);
    }
  }, [filter, flaggedOnly]);

  useEffect(() => {
    async function init() {
      const meRes = await fetch("/api/auth/me");
      if (!meRes.ok) { router.push("/admin/login"); return; }
      const meJson = await meRes.json();
      if (!meJson.success || meJson.data.role !== "ADMIN") {
        router.push("/admin/login"); return;
      }
      setAdmin(meJson.data);
    }
    init();
  }, [router]);

  useEffect(() => { fetchResults(); }, [fetchResults]);

  async function handleAction(action: "APPROVE" | "REJECT") {
    if (!selected) return;
    setActionLoading(true);
    const body: Record<string, unknown> = { action, notes: actionNote };
    if (editMode) {
      body.votes = Object.entries(editVotes).map(([candidateId, v]) => ({
        candidateId,
        votes: parseInt(v, 10),
      }));
    }
    const res = await fetch(`/api/admin/results/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (json.success) {
      setSelected(null);
      setActionNote("");
      setEditMode(false);
      fetchResults();
    }
    setActionLoading(false);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/admin/login");
  }

  const STATUS_BADGE: Record<string, string> = {
    PENDING: "bg-yellow-500/20 text-yellow-300 border border-yellow-500/30",
    APPROVED: "bg-green-500/20 text-green-300 border border-green-500/30",
    REJECTED: "bg-red-500/20 text-red-300 border border-red-500/30",
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <header className="bg-gray-900 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-white">🔐 Admin Dashboard</h1>
            <p className="text-sm text-gray-400">{admin?.name}</p>
          </div>
          <div className="flex gap-3">
            <Link href="/" className="px-3 py-1.5 text-sm bg-white/10 hover:bg-white/20 rounded-lg transition-colors">
              Public View
            </Link>
            <button
              onClick={handleLogout}
              className="px-4 py-1.5 text-sm bg-red-900/50 hover:bg-red-800 rounded-lg transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Summary */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { label: "Total Centers", value: summary.total },
            { label: "Reported", value: summary.reported, color: "text-green-400" },
            { label: "Pending", value: summary.pending, color: "text-yellow-400" },
          ].map((s) => (
            <div key={s.label} className="bg-gray-900 rounded-xl p-4 border border-white/10">
              <p className={`text-2xl font-bold ${s.color ?? "text-white"}`}>{s.value}</p>
              <p className="text-sm text-gray-400">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <div className="flex gap-1 bg-gray-900 rounded-xl p-1">
            {(["ALL", "PENDING", "APPROVED", "REJECTED"] as FilterStatus[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                  filter === f ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-400 cursor-pointer">
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
              className="accent-orange-500"
            />
            Flagged only
          </label>
        </div>

        {/* Results table */}
        <div className="bg-gray-900 rounded-xl border border-white/10 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-white/5">
              <tr className="text-left text-gray-400">
                <th className="px-4 py-3">Polling Center</th>
                <th className="px-4 py-3">Ward</th>
                <th className="px-4 py-3">Agent</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Flags</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {results.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    No results found
                  </td>
                </tr>
              )}
              {results.map((r) => (
                <tr key={r.id} className="border-t border-white/5 hover:bg-white/5 transition-colors">
                  <td className="px-4 py-3 font-medium">{r.pollingCenter.name}</td>
                  <td className="px-4 py-3 text-gray-400">{r.pollingCenter.ward}</td>
                  <td className="px-4 py-3 text-gray-400">{r.agent.phone}</td>
                  <td className="px-4 py-3 text-gray-400">
                    {new Date(r.submittedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs ${STATUS_BADGE[r.status]}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {r.isFlagged && (
                      <span className="text-orange-400 text-xs">⚠️ Flagged</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => {
                        setSelected(r);
                        setEditMode(false);
                        setActionNote(r.notes ?? "");
                        const ev: Record<string, string> = {};
                        for (const v of r.votes) ev[v.candidateId] = String(v.votes);
                        setEditVotes(ev);
                      }}
                      className="px-3 py-1 text-xs bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {/* Review Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 rounded-2xl border border-white/10 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-lg">{selected.pollingCenter.name}</h2>
                <p className="text-sm text-gray-400">
                  {selected.pollingCenter.ward} — {selected.pollingCenter.code}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="text-gray-400 hover:text-white text-xl"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-5">
              {selected.isFlagged && (
                <div className="bg-orange-900/40 border border-orange-500/40 rounded-xl p-3 text-sm text-orange-300">
                  ⚠️ OCR mismatch detected — highlighted rows show discrepancies
                </div>
              )}

              {/* Votes table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-400 uppercase tracking-wider">
                    Votes
                  </h3>
                  {selected.status === "PENDING" && (
                    <button
                      onClick={() => setEditMode((prev) => !prev)}
                      className="text-xs text-blue-400 hover:text-blue-300"
                    >
                      {editMode ? "Cancel Edit" : "Edit Votes"}
                    </button>
                  )}
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-400 text-left border-b border-white/10">
                      <th className="pb-2">Candidate</th>
                      <th className="pb-2">Party</th>
                      <th className="pb-2 text-right">Submitted</th>
                      <th className="pb-2 text-right">OCR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.votes.map((v) => (
                      <tr
                        key={v.candidateId}
                        className={`border-b border-white/5 ${v.ocrMismatch ? "bg-orange-500/10" : ""}`}
                      >
                        <td className="py-2">{v.candidate.name}</td>
                        <td className="py-2 text-gray-400">{v.candidate.party}</td>
                        <td className="py-2 text-right">
                          {editMode ? (
                            <input
                              type="number"
                              min="0"
                              value={editVotes[v.candidateId] ?? ""}
                              onChange={(e) =>
                                setEditVotes((prev) => ({
                                  ...prev,
                                  [v.candidateId]: e.target.value,
                                }))
                              }
                              className="w-24 bg-white/10 border border-white/20 rounded-lg px-2 py-1 text-right font-mono text-sm"
                            />
                          ) : (
                            <span className="font-mono">{v.votes.toLocaleString()}</span>
                          )}
                        </td>
                        <td className="py-2 text-right font-mono text-gray-400">
                          {v.ocrVotes !== undefined ? (
                            <span className={v.ocrMismatch ? "text-orange-400" : "text-green-400"}>
                              {v.ocrVotes.toLocaleString()}
                              {v.ocrMismatch && " ⚠️"}
                            </span>
                          ) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Form link */}
              {selected.form && (
                <div className="bg-white/5 rounded-xl p-3 text-sm">
                  <p className="text-gray-400 mb-1">Form 35A</p>
                  <div className="flex items-center justify-between">
                    <a
                      href={selected.form.filePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-400 hover:underline"
                    >
                      View Document ↗
                    </a>
                    <span className="text-xs text-gray-500">
                      OCR: {selected.form.ocrStatus}
                      {selected.form.ocrConfidence !== undefined &&
                        ` (${Math.round(selected.form.ocrConfidence)}%)`}
                    </span>
                  </div>
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="block text-sm text-gray-400 mb-1.5">
                  Admin Notes
                </label>
                <textarea
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  rows={3}
                  placeholder="Add notes (optional)…"
                  className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              {/* Actions */}
              {selected.status === "PENDING" && (
                <div className="flex gap-3">
                  <button
                    onClick={() => handleAction("APPROVE")}
                    disabled={actionLoading}
                    className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-green-900 rounded-xl py-2.5 font-semibold transition-colors"
                  >
                    {actionLoading ? "…" : "✓ Approve"}
                  </button>
                  <button
                    onClick={() => handleAction("REJECT")}
                    disabled={actionLoading}
                    className="flex-1 bg-red-700 hover:bg-red-800 disabled:bg-red-900 rounded-xl py-2.5 font-semibold transition-colors"
                  >
                    {actionLoading ? "…" : "✗ Reject"}
                  </button>
                </div>
              )}

              {selected.status !== "PENDING" && (
                <div className="text-sm text-gray-400 text-center">
                  {selected.status === "APPROVED" ? "✅ Approved" : "❌ Rejected"}
                  {selected.approvedBy && ` by ${selected.approvedBy.name}`}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
