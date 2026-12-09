from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import cases, evidence, overview
from app.seed import seed_demo_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    settings.vault_path.mkdir(parents=True, exist_ok=True)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_demo_data(db, settings.vault_path)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="DIGITAL INTELLIGENCE API",
        version="0.1.0",
        description="AI-powered digital forensics platform backend (Phase 1: Overview & Evidence Vault).",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/health", tags=["system"])
    def health_check() -> dict[str, str]:
        return {"status": "ok", "service": "digital-intelligence-api"}

    app.include_router(overview.router, prefix="/api")
    app.include_router(cases.router, prefix="/api")
    app.include_router(evidence.router, prefix="/api")
    return app


app = create_app()
