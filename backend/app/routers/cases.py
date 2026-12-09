from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ForensicCase
from app.routers.overview import build_case_summary
from app.schemas import CaseCreate, CaseOut

router = APIRouter(prefix="/cases", tags=["cases"])


def _next_case_id(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    existing_ids = [row[0] for row in db.query(ForensicCase.id).all()]
    max_seq = 19
    prefix = f"DI-{year}-"
    for cid in existing_ids:
        if cid.startswith(prefix):
            tail = cid[len(prefix) :]
            if tail.isdigit():
                max_seq = max(max_seq, int(tail))
    return f"{prefix}{max_seq + 1:03d}"


@router.get("", response_model=list[CaseOut])
def list_cases(db: Session = Depends(get_db)) -> list[CaseOut]:
    cases = (
        db.query(ForensicCase)
        .order_by(ForensicCase.is_demo.desc(), ForensicCase.created_at.desc())
        .all()
    )
    return [build_case_summary(c) for c in cases]


@router.post("", response_model=CaseOut, status_code=status.HTTP_201_CREATED)
def create_case(payload: CaseCreate, db: Session = Depends(get_db)) -> CaseOut:
    new_case = ForensicCase(
        id=_next_case_id(db),
        title=payload.title.strip(),
        description=payload.description.strip(),
        lead_investigator=payload.lead_investigator.strip(),
        status="active",
        is_demo=False,
        created_at=datetime.now(timezone.utc),
    )
    db.add(new_case)
    db.commit()
    db.refresh(new_case)
    return build_case_summary(new_case)


@router.get("/{case_id}", response_model=CaseOut)
def get_case(case_id: str, db: Session = Depends(get_db)) -> CaseOut:
    case = db.get(ForensicCase, case_id)
    if case is None:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found.")
    return build_case_summary(case)
