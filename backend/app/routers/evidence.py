from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import ChainOfCustody, EvidenceItem, ForensicCase
from app.schemas import CustodyOut, EvidenceDetailOut, EvidenceOut, VerifyResultOut
from app.services.vault import (
    compute_sha256_bytes,
    detect_evidence_type,
    verify_stored_file,
    write_immutable_original,
)

router = APIRouter(tags=["evidence"])

MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB limit for Phase 1 evidence uploads


def _to_evidence_out(item: EvidenceItem) -> EvidenceOut:
    return EvidenceOut(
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


def _next_evidence_id(db: Session, case_id: str) -> str:
    parts = case_id.split("-")
    case_code = parts[-1] if len(parts) >= 3 else case_id[-3:]
    existing = [
        row[0]
        for row in db.query(EvidenceItem.id).filter(EvidenceItem.case_id == case_id).all()
    ]
    max_seq = 0
    prefix = f"EV-{case_code}-"
    for eid in existing:
        if eid.startswith(prefix):
            tail = eid[len(prefix) :]
            if tail.isdigit():
                max_seq = max(max_seq, int(tail))
    return f"{prefix}{max_seq + 1:02d}"


@router.get("/cases/{case_id}/evidence", response_model=list[EvidenceOut])
def list_case_evidence(case_id: str, db: Session = Depends(get_db)) -> list[EvidenceOut]:
    case = db.get(ForensicCase, case_id)
    if case is None:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found.")

    items = (
        db.query(EvidenceItem)
        .filter(EvidenceItem.case_id == case_id)
        .order_by(EvidenceItem.ingested_at.desc(), EvidenceItem.id.asc())
        .all()
    )
    return [_to_evidence_out(item) for item in items]


@router.post(
    "/cases/{case_id}/evidence",
    response_model=EvidenceDetailOut,
    status_code=status.HTTP_201_CREATED,
)
async def upload_evidence(
    case_id: str,
    file: UploadFile = File(...),
    client_sha256: str = Form(...),
    collected_by: str = Form(...),
    source_system: str = Form("Investigator Upload"),
    notes: str = Form(""),
    db: Session = Depends(get_db),
) -> EvidenceDetailOut:
    """
    Ingest a forensic artifact into the immutable vault:
    1. Validate case existence and supported extension.
    2. Compute server-side SHA-256 and reject if it does not match client_sha256.
    3. Write original bytes to read-only vault storage (never modified).
    4. Record append-only INGESTED + HASH_VERIFIED chain-of-custody entries.
    """
    case = db.get(ForensicCase, case_id)
    if case is None:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found.")

    filename = file.filename or "artifact"
    try:
        evidence_type = detect_evidence_type(filename)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    normalized_client_hash = client_sha256.strip().lower()
    if len(normalized_client_hash) != 64 or any(
        c not in "0123456789abcdef" for c in normalized_client_hash
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid client_sha256 digest: expected 64-character hex string.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded evidence file is empty.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds {MAX_UPLOAD_BYTES // (1024 * 1024)} MB maximum upload limit.",
        )

    server_sha256 = compute_sha256_bytes(raw_bytes)
    if server_sha256 != normalized_client_hash:
        raise HTTPException(
            status_code=400,
            detail=(
                "SHA-256 verification failed on ingest — upload rejected. "
                f"Client sent {normalized_client_hash[:16]}..., "
                f"server computed {server_sha256[:16]}...."
            ),
        )

    settings = get_settings()
    evidence_id = _next_evidence_id(db, case_id)
    now = datetime.now(timezone.utc)

    rel_path = write_immutable_original(
        vault_root=settings.vault_path,
        case_id=case_id,
        evidence_id=evidence_id,
        filename=filename,
        data=raw_bytes,
    )

    actor = collected_by.strip() or "Investigator"
    src = source_system.strip() or "Investigator Upload"

    ev = EvidenceItem(
        id=evidence_id,
        case_id=case_id,
        filename=filename,
        evidence_type=evidence_type,
        mime_type=file.content_type or "application/octet-stream",
        size_bytes=len(raw_bytes),
        sha256_hash=server_sha256,
        storage_path=rel_path,
        is_immutable=True,
        status="verified",
        status_reason="Client & server SHA-256 digests matched on ingest; sealed read-only.",
        collected_by=actor,
        source_system=src,
        notes=notes.strip(),
        ingested_at=now,
        last_verified_at=now,
    )
    db.add(ev)
    db.flush()

    db.add(
        ChainOfCustody(
            evidence_id=ev.id,
            action="INGESTED",
            actor=actor,
            sha256_snapshot=server_sha256,
            details=f"Acquired from {src}; stored immutably at {rel_path}.",
            timestamp=now,
        )
    )
    db.add(
        ChainOfCustody(
            evidence_id=ev.id,
            action="HASH_VERIFIED",
            actor="Forensic Integrity Engine",
            sha256_snapshot=server_sha256,
            details="Client pre-upload SHA-256 matched server-computed digest.",
            timestamp=now,
        )
    )
    db.commit()
    db.refresh(ev)

    return EvidenceDetailOut(
        **_to_evidence_out(ev).model_dump(),
        custody_logs=[CustodyOut.model_validate(c) for c in ev.custody_logs],
    )


@router.get("/evidence/{evidence_id}", response_model=EvidenceDetailOut)
def get_evidence_detail(
    evidence_id: str, db: Session = Depends(get_db)
) -> EvidenceDetailOut:
    ev = db.get(EvidenceItem, evidence_id)
    if ev is None:
        raise HTTPException(status_code=404, detail=f"Evidence '{evidence_id}' not found.")

    return EvidenceDetailOut(
        **_to_evidence_out(ev).model_dump(),
        custody_logs=[CustodyOut.model_validate(c) for c in ev.custody_logs],
    )


@router.post("/evidence/{evidence_id}/verify", response_model=VerifyResultOut)
def verify_evidence_integrity(
    evidence_id: str,
    actor: str = "Investigator",
    db: Session = Depends(get_db),
) -> VerifyResultOut:
    """
    Re-compute SHA-256 directly from the read-only original file in vault storage,
    update verification timestamp (and flag if missing or tampered), and append a custody log.
    """
    ev = db.get(EvidenceItem, evidence_id)
    if ev is None:
        raise HTTPException(status_code=404, detail=f"Evidence '{evidence_id}' not found.")

    settings = get_settings()
    matches, computed_sha256, readonly, message = verify_stored_file(
        vault_root=settings.vault_path,
        storage_rel_path=ev.storage_path,
        expected_sha256=ev.sha256_hash,
    )
    now = datetime.now(timezone.utc)

    if computed_sha256 is None:
        new_status = "missing_conflict"
        action = "CONFLICT_RECORDED"
    elif not matches:
        new_status = "anomaly"
        action = "FLAGGED_ANOMALY"
    else:
        # Preserve explicit forensic anomaly/conflict flags on demo items if hash itself still matches,
        # while confirming cryptographic integrity of the preserved original bytes.
        new_status = ev.status if ev.status in ("anomaly", "missing_conflict") else "verified"
        action = "INTEGRITY_CHECK"

    ev.last_verified_at = now
    ev.is_immutable = readonly
    if computed_sha256 is None or not matches:
        ev.status = new_status
        ev.status_reason = message

    custody_entry = ChainOfCustody(
        evidence_id=ev.id,
        action=action,
        actor=actor.strip() or "Investigator",
        sha256_snapshot=computed_sha256 or "MISSING_FROM_VAULT",
        details=message,
        timestamp=now,
    )
    db.add(custody_entry)
    db.commit()
    db.refresh(custody_entry)

    return VerifyResultOut(
        evidence_id=ev.id,
        status=new_status,  # type: ignore[arg-type]
        expected_sha256=ev.sha256_hash,
        computed_sha256=computed_sha256,
        matches=matches,
        is_immutable=readonly,
        checked_at=now,
        message=message,
        custody_entry=CustodyOut.model_validate(custody_entry),
    )
