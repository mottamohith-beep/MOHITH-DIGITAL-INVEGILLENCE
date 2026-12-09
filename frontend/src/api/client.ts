import type {
  CaseSummary,
  CreateCasePayload,
  EvidenceDetail,
  EvidenceItem,
  OverviewData,
  VerifyResult,
} from "../types/forensics";

const API_BASE = "/api";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) {
        detail = body.detail;
      }
    } catch {
      // Fallback to status text when non-JSON error returned
    }
    throw new ApiError(detail, res.status);
  }
  return (await res.json()) as T;
}

export async function fetchOverview(): Promise<OverviewData> {
  const res = await fetch(`${API_BASE}/overview`);
  return handleResponse<OverviewData>(res);
}

export async function fetchCases(): Promise<CaseSummary[]> {
  const res = await fetch(`${API_BASE}/cases`);
  return handleResponse<CaseSummary[]>(res);
}

export async function createCase(payload: CreateCasePayload): Promise<CaseSummary> {
  const res = await fetch(`${API_BASE}/cases`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<CaseSummary>(res);
}

export async function fetchCaseEvidence(caseId: string): Promise<EvidenceItem[]> {
  const res = await fetch(`${API_BASE}/cases/${encodeURIComponent(caseId)}/evidence`);
  return handleResponse<EvidenceItem[]>(res);
}

export async function fetchEvidenceDetail(evidenceId: string): Promise<EvidenceDetail> {
  const res = await fetch(`${API_BASE}/evidence/${encodeURIComponent(evidenceId)}`);
  return handleResponse<EvidenceDetail>(res);
}

export async function uploadEvidence(
  caseId: string,
  params: {
    file: File;
    clientSha256: string;
    collectedBy: string;
    sourceSystem: string;
    notes: string;
  }
): Promise<EvidenceDetail> {
  const form = new FormData();
  form.append("file", params.file);
  form.append("client_sha256", params.clientSha256);
  form.append("collected_by", params.collectedBy);
  form.append("source_system", params.sourceSystem);
  form.append("notes", params.notes);

  const res = await fetch(`${API_BASE}/cases/${encodeURIComponent(caseId)}/evidence`, {
    method: "POST",
    body: form,
  });
  return handleResponse<EvidenceDetail>(res);
}

export async function verifyEvidence(
  evidenceId: string,
  actor = "Investigator"
): Promise<VerifyResult> {
  const res = await fetch(
    `${API_BASE}/evidence/${encodeURIComponent(evidenceId)}/verify?actor=${encodeURIComponent(
      actor
    )}`,
    { method: "POST" }
  );
  return handleResponse<VerifyResult>(res);
}

export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const bytes = Array.from(new Uint8Array(digest));
  return bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function formatUtcTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
