"use client";

import { useEffect, useState, useCallback } from "react";
import type { DashboardStats } from "@/types";

const REFRESH_INTERVAL = 30_000;
const REFRESH_SECONDS = 30;

function ProgressBar({ value, color = "bg-green-500" }: { value: number; color?: string }) {
  return (
    <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
      <div
        className={`h-3 rounded-full transition-all duration-700 ${color}`}
        style={{ width: `${Math.min(value, 100)}%` }}
      />
    </div>
  );
}

export default function PublicDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(REFRESH_SECONDS);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/public/dashboard");
      const json = await res.json();
      if (json.success) {
        setStats(json.data);
        setError(null);
      } else {
        setError(json.error ?? "Failed to load");
      }
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
      setCountdown(REFRESH_SECONDS);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchData]);

  useEffect(() => {
    const tick = setInterval(
      () => setCountdown((c) => (c <= 1 ? REFRESH_SECONDS : c - 1)),
      1000
    );
    return () => clearInterval(tick);
  }, []);

  const CANDIDATE_COLORS = [
    "bg-red-500",
    "bg-blue-500",
    "bg-green-500",
    "bg-yellow-500",
    "bg-purple-500",
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-900 via-black to-red-900 text-white">
      {/* Header */}
      <header className="bg-black/60 backdrop-blur-sm border-b border-white/10 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">🗳️ Likuyani MP Tallying System</h1>
            <p className="text-green-300 text-sm">Live Election Results</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-gray-400">
              Refreshes in <span className="text-green-400 font-mono font-bold">{countdown}s</span>
            </span>
            <div className="flex gap-2">
              <a
                href="/agent/login"
                className="px-3 py-1.5 text-sm bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
              >
                Agent Login
              </a>
              <a
                href="/admin/login"
                className="px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
              >
                Admin
              </a>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-green-400 border-t-transparent" />
          </div>
        )}

        {error && (
          <div className="bg-red-900/50 border border-red-500 rounded-xl p-6 text-center">
            <p className="text-red-300">{error}</p>
            <button
              onClick={fetchData}
              className="mt-4 px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {stats && !loading && (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {[
                { label: "Total Centers", value: stats.totalCenters, icon: "🏫" },
                {
                  label: "Reported",
                  value: stats.reportedCenters,
                  icon: "✅",
                  color: "text-green-400",
                },
                {
                  label: "Pending",
                  value: stats.pendingCenters,
                  icon: "⏳",
                  color: "text-yellow-400",
                },
                {
                  label: "% Reporting",
                  value: `${stats.percentageReporting}%`,
                  icon: "📊",
                  color: "text-blue-400",
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-xl p-5"
                >
                  <div className="text-2xl mb-1">{card.icon}</div>
                  <div className={`text-3xl font-bold ${card.color ?? "text-white"}`}>
                    {card.value}
                  </div>
                  <div className="text-gray-400 text-sm mt-1">{card.label}</div>
                </div>
              ))}
            </div>

            {/* Reporting Progress */}
            <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-xl p-6 mb-8">
              <h2 className="text-lg font-semibold mb-3">Reporting Progress</h2>
              <ProgressBar value={stats.percentageReporting} color="bg-green-500" />
              <p className="text-sm text-gray-400 mt-2">
                {stats.reportedCenters} of {stats.totalCenters} polling centers have reported
              </p>
            </div>

            {/* Candidate Leaderboard */}
            <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-xl p-6 mb-8">
              <h2 className="text-lg font-semibold mb-5">🏆 Candidate Leaderboard</h2>
              <div className="space-y-5">
                {stats.candidates.map((candidate, index) => (
                  <div key={candidate.id}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl font-bold text-gray-400 w-8">
                          {index + 1}
                        </span>
                        <div>
                          <p className="font-semibold">{candidate.name}</p>
                          <p className="text-sm text-gray-400">{candidate.party}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-xl">
                          {candidate.totalVotes.toLocaleString()}
                        </p>
                        <p className="text-sm text-gray-400">{candidate.percentage}%</p>
                      </div>
                    </div>
                    <ProgressBar
                      value={candidate.percentage}
                      color={CANDIDATE_COLORS[index % CANDIDATE_COLORS.length]}
                    />
                  </div>
                ))}
                {stats.candidates.length === 0 && (
                  <p className="text-gray-400 text-center py-4">
                    No results available yet
                  </p>
                )}
              </div>
            </div>

            {/* Ward Results */}
            <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-xl p-6">
              <h2 className="text-lg font-semibold mb-5">📍 Results by Ward</h2>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {stats.wardResults.map((ward) => (
                  <div
                    key={ward.ward}
                    className="bg-black/30 rounded-xl p-4 border border-white/10"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-semibold">{ward.ward}</h3>
                      <span className="text-xs text-gray-400 bg-white/10 px-2 py-0.5 rounded-full">
                        {ward.reportedCenters}/{ward.totalCenters}
                      </span>
                    </div>
                    <ProgressBar
                      value={
                        ward.totalCenters > 0
                          ? (ward.reportedCenters / ward.totalCenters) * 100
                          : 0
                      }
                      color="bg-blue-500"
                    />
                    <div className="mt-3 space-y-1">
                      {ward.candidates
                        .filter((c) => c.votes > 0)
                        .sort((a, b) => b.votes - a.votes)
                        .map((c) => (
                          <div
                            key={c.candidateId}
                            className="flex justify-between text-sm"
                          >
                            <span className="text-gray-300 truncate">{c.candidateName}</span>
                            <span className="font-mono font-semibold ml-2">
                              {c.votes.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      {ward.candidates.every((c) => c.votes === 0) && (
                        <p className="text-xs text-gray-500">No results yet</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-center text-xs text-gray-500 mt-6">
              Last updated: {new Date(stats.lastUpdated).toLocaleString()}
            </p>
          </>
        )}
      </main>
    </div>
  );
}
