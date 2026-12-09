from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

EvidenceStatus = Literal["verified", "anomaly", "missing_conflict"]


class CaseCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(default="", max_length=2000)
    lead_investigator: str = Field(..., min_length=2, max_length=120)


class CaseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    description: str
    lead_investigator: str
    status: str
    is_demo: bool
    created_at: datetime
    evidence_count: int = 0
    verified_count: int = 0
    anomaly_count: int = 0
    conflict_count: int = 0


class CustodyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    evidence_id: str
    action: str
    actor: str
    sha256_snapshot: str
    details: str
    timestamp: datetime


class EvidenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    case_id: str
    filename: str
    evidence_type: str
    mime_type: str
    size_bytes: int
    sha256_hash: str
    is_immutable: bool
    status: str
    status_reason: str
    collected_by: str
    source_system: str
    notes: str
    ingested_at: datetime
    last_verified_at: datetime
    custody_count: int = 0


class EvidenceDetailOut(EvidenceOut):
    custody_logs: list[CustodyOut] = []


class VerifyResultOut(BaseModel):
    evidence_id: str
    status: EvidenceStatus
    expected_sha256: str
    computed_sha256: str | None
    matches: bool
    is_immutable: bool
    checked_at: datetime
    message: str
    custody_entry: CustodyOut


class TimelineEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    case_id: str
    evidence_id: str | None
    timestamp: datetime
    title: str
    summary: str
    severity: str
    actor: str


class AnomalyChartPoint(BaseModel):
    date: str
    label: str
    total_events: int
    anomalies: int
    conflicts: int


class IntegrityBreakdown(BaseModel):
    total: int
    verified: int
    anomaly: int
    missing_conflict: int


class OverviewStats(BaseModel):
    total_evidence: int
    anomalies_detected: int
    hash_verified_count: int
    missing_conflict_count: int
    custody_events: int
    timeline_events: int


class OverviewOut(BaseModel):
    demo_case: CaseOut
    stats: OverviewStats
    integrity: IntegrityBreakdown
    anomaly_chart: list[AnomalyChartPoint]
    evidence_integrity_list: list[EvidenceOut]
    recent_timeline: list[TimelineEventOut]
