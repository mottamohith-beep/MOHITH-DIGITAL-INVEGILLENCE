export type EvidenceStatus = "verified" | "anomaly" | "missing_conflict";

export interface CaseSummary {
  id: string;
  title: string;
  description: string;
  lead_investigator: string;
  status: string;
  is_demo: boolean;
  created_at: string;
  evidence_count: number;
  verified_count: number;
  anomaly_count: number;
  conflict_count: number;
}

export interface CustodyLog {
  id: number;
  evidence_id: string;
  action: string;
  actor: string;
  sha256_snapshot: string;
  details: string;
  timestamp: string;
}

export interface EvidenceItem {
  id: string;
  case_id: string;
  filename: string;
  evidence_type: string;
  mime_type: string;
  size_bytes: number;
  sha256_hash: string;
  is_immutable: boolean;
  status: EvidenceStatus;
  status_reason: string;
  collected_by: string;
  source_system: string;
  notes: string;
  ingested_at: string;
  last_verified_at: string;
  custody_count: number;
}

export interface EvidenceDetail extends EvidenceItem {
  custody_logs: CustodyLog[];
}

export interface VerifyResult {
  evidence_id: string;
  status: EvidenceStatus;
  expected_sha256: string;
  computed_sha256: string | null;
  matches: boolean;
  is_immutable: boolean;
  checked_at: string;
  message: string;
  custody_entry: CustodyLog;
}

export interface TimelineEvent {
  id: string;
  case_id: string;
  evidence_id: string | null;
  timestamp: string;
  title: string;
  summary: string;
  severity: EvidenceStatus;
  actor: string;
}

export interface AnomalyChartPoint {
  date: string;
  label: string;
  total_events: number;
  anomalies: number;
  conflicts: number;
}

export interface IntegrityBreakdown {
  total: number;
  verified: number;
  anomaly: number;
  missing_conflict: number;
}

export interface OverviewStats {
  total_evidence: number;
  anomalies_detected: number;
  hash_verified_count: number;
  missing_conflict_count: number;
  custody_events: number;
  timeline_events: number;
}

export interface OverviewData {
  demo_case: CaseSummary;
  stats: OverviewStats;
  integrity: IntegrityBreakdown;
  anomaly_chart: AnomalyChartPoint[];
  evidence_integrity_list: EvidenceItem[];
  recent_timeline: TimelineEvent[];
}

export interface CreateCasePayload {
  title: string;
  description: string;
  lead_investigator: string;
}
