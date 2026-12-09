# DIGITAL INTELLIGENCE — Digital Forensics Platform (Phase 1)

AI-powered digital forensics platform for investigators, styled in a high-contrast white-and-black forensic lab theme.

## Phase 1 Scope
- **Layout & Forensic Lab Theme**: `#F7F7F5` canvas, `#FFFFFF` cards, `#0A0A0A` text & sidebar, `#E4E4E0` hairline borders, `4px` corners, `IBM Plex Sans` + `IBM Plex Mono`, strict semantic status colors with text labels (`Hash verified`, `Anomaly`, `Missing/conflicting`).
- **Overview**: Stat cards, active cases table, anomaly/event activity chart, SHA-256 integrity status, and recent timeline—all scoped strictly to the shared **`DI-2026-019` (Demo data)** case.
- **Evidence Vault**: Create new cases, upload forensic artifacts (`.log`, `.txt`, `.eml`, `.msg`, `.mbox`, `.pcap`, `.pcapng`, `.csv`, `.json`, `.xml`, `.pdf`), compute client-side SHA-256 via Web Crypto API before upload, enforce server-side SHA-256 verification, store originals read-only (`vault_storage/`), re-verify stored originals on demand, and track append-only Chain of Custody logs.

## Setup & Run

### 1. Database & Backend (FastAPI + PostgreSQL)
1. Configure `backend/.env` (see `backend/.env.example`) with your PostgreSQL `DATABASE_URL` (or run `docker compose up -d` for local Postgres):
   ```env
   DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/digital_intelligence
   ```
2. Install dependencies and start FastAPI:
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
3. Run backend tests (uses isolated temporary SQLite & temp vault storage):
   ```powershell
   cd backend
   pytest
   ```

### 2. Frontend (React + TypeScript + Tailwind CSS)
```powershell
cd frontend
npm install
npm run build
npm run dev
```
The Vite dev server runs on `http://localhost:5173` and proxies `/api/*` requests to `http://127.0.0.1:8000`.
