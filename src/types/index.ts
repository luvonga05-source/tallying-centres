export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface DashboardStats {
  totalCenters: number;
  reportedCenters: number;
  pendingCenters: number;
  percentageReporting: number;
  candidates: CandidateTally[];
  wardResults: WardResult[];
  lastUpdated: string;
}

export interface CandidateTally {
  id: string;
  name: string;
  party: string;
  photoUrl?: string;
  totalVotes: number;
  percentage: number;
}

export interface WardResult {
  ward: string;
  totalCenters: number;
  reportedCenters: number;
  candidates: { candidateId: string; candidateName: string; votes: number }[];
}

export interface ResultWithDetails {
  id: string;
  pollingCenter: { id: string; name: string; ward: string; code: string };
  agent: { id: string; name: string; phone: string };
  status: "PENDING" | "APPROVED" | "REJECTED";
  submittedAt: string;
  submitterIp?: string;
  approvedAt?: string;
  approvedBy?: { id: string; name: string };
  notes?: string;
  isFlagged: boolean;
  votes: {
    candidateId: string;
    candidateName: string;
    party: string;
    votes: number;
    ocrVotes?: number;
    ocrMismatch: boolean;
  }[];
  form?: {
    id: string;
    filePath: string;
    fileType: string;
    fileSizeBytes: number;
    ocrStatus: string;
    ocrConfidence?: number;
  };
}
