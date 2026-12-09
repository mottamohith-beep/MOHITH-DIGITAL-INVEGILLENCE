from collections import OrderedDict

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ChainOfCustody, EvidenceItem, ForensicCase, TimelineEvent
from app.schemas import (
    AnomalyChartPoint,
    CaseOut,
    EvidenceOut,
    IntegrityBreakdown,
    OverviewOut,
    OverviewStats,
    TimelineEventOut,
)
from app.seed import DEMO_CASE_ID

router = APIRouter(prefix="/overview", tags=["overview"])


def build_case_summary(case: ForensicCase) -> CaseOut:
    items = case.evidence_items
    return CaseOut(
        id=case.id,
        title=case.title,
        description=case.description,
        lead_investigator=case.lead_investigator,
        status=case.status,
        is_demo=case.is_demo,
        created_at=case.created_at,
        evidence_count=len(items),
        verified_count=sum(1 for item in items if item.status == "verified"),
        anomaly_count=sum(1 for item in items if item.status == "anomaly"),
        conflict_count=sum(1 for item in items if item.status == "missing_conflict"),
    )


@router.get("", response_model=OverviewOut)
def get_overview(db: Session = Depends(get_db)) -> OverviewOut:
    """
    Return the shared Demo data case overview so every stat card, active case row,
    anomaly chart bucket, SHA-256 integrity table, and timeline entry matches 1:1.
    """
    demo_case = db.get(ForensicCase, DEMO_CASE_ID)
    if demo_case is None:
        raise HTTPException(status_code=404, detail="Shared demo case DI-2026-019 not found.")

    evidence_items = (
        db.query(EvidenceItem)
        .filter(EvidenceItem.case_id == DEMO_CASE_ID)
        .order_by(EvidenceItem.id.asc())
        .all()
    )
    timeline_events = (
        db.query(TimelineEvent)
        .filter(TimelineEvent.case_id == DEMO_CASE_ID)
        .order_by(TimelineEvent.timestamp.desc())
        .all()
    )
    custody_count = (
        db.query(func.count(ChainOfCustody.id))
        .join(EvidenceItem, ChainOfCustody.evidence_id == EvidenceItem.id)
        .filter(EvidenceItem.case_id == DEMO_CASE_ID)
        .scalar()
        or 0
    )

    verified = sum(1 for item in evidence_items if item.status == "verified")
    anomaly_files = sum(1 for item in evidence_items if item.status == "anomaly")
    conflicts = sum(1 for item in evidence_items if item.status == "missing_conflict")

    # Group timeline events chronologically by UTC day for the anomaly chart
    buckets: OrderedDict[str, dict[str, int | str]] = OrderedDict()
    for event in sorted(timeline_events, key=lambda e: e.timestamp):
        day_key = event.timestamp.strftime("%Y-%m-%d")
        day_label = event.timestamp.strftime("%b %d")
        if day_key not in buckets:
            buckets[day_key] = {
                "date": day_key,
                "label": day_label,
                "total_events": 0,
                "anomalies": 0,
                "conflicts": 0,
            }
        buckets[day_key]["total_events"] = int(buckets[day_key]["total_events"]) + 1
        if event.severity == "anomaly":
            buckets[day_key]["anomalies"] = int(buckets[day_key]["anomalies"]) + 1
        elif event.severity == "missing_conflict":
            buckets[day_key]["conflicts"] = int(buckets[day_key]["conflicts"]) + 1

    evidence_out = [
        EvidenceOut(
            id=item.id,
            case_id=item.case_id,
            filename=item.filename,
            evidence_type=item.evidence_type,
            mime_type=item.mime_type,
            size_bytes=item.size_bytes,
            sha256_hash=item.sha256_hash,
            is_immutable=item.is_immutable,
            status=item.status,
            status_reason=item.status_reason,
            collected_by=item.collected_by,
            source_system=item.source_system,
            notes=item.notes,
            ingested_at=item.ingested_at,
            last_verified_at=item.last_verified_at,
            custody_count=len(item.custody_logs),
        )
        for item in evidence_items
    ]

    return OverviewOut(
        demo_case=build_case_summary(demo_case),
        stats=OverviewStats(
            total_evidence=len(evidence_items),
            anomalies_detected=anomaly_files,
            hash_verified_count=verified,
            missing_conflict_count=conflicts,
            custody_events=int(custody_count),
            timeline_events=len(timeline_events),
        ),
        integrity=IntegrityBreakdown(
            total=len(evidence_items),
            verified=verified,
            anomaly=anomaly_files,
            missing_conflict=conflicts,
        ),
        anomaly_chart=[AnomalyChartPoint(**row) for row in buckets.values()],
        evidence_integrity_list=evidence_out,
        recent_timeline=[TimelineEventOut.model_validate(ev) for ev in timeline_events],
    )
