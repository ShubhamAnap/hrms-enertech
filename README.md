# Enertech HR OS

Private HR & Recruitment Operating System for **Enertech** (`enertechups.com`).

## Core Capabilities
- **Vacancy & Channel Dispatch**: Create openings with attached JD files (stored in PostgreSQL) and auto-notify external agencies (e.g. Braninmine) + internal teams via Gmail.
- **Website & Gmail Intake**: Sync candidate applications and PDF/DOCX resumes sent via `sales@enertechups.com` and extract contact details automatically.
- **Structured `EUPL/HR/FR/01` Intro Form & Office Evaluation**: Built-in tokenized form link (`/form/[token]`), CSV importer (`EUPL/HR/FR/01`), Google Form webhook receiver, printable A4 dossier, and HR Round 1–4 evaluation grid.
- **Department Question Papers & Aptitude Tests**: Create department-wise tests (`MCQ` + descriptive `TEXT`), bulk-import questions from CSV/paste, clone papers, generate printable exam papers, or connect Google Forms.
- **Pipeline, Interviews & Offer Letters**: Track stages from Applied → Screening → Aptitude Test → Interview → Offer → Hired with printable Enertech Offer/Joining Letters.
- **100% UI/UX Configurability**: Configure Google OAuth2 (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`), channel emails, branding, templates, and HR team users directly inside **Settings & Channels**.

## Coolify + PostgreSQL Production Setup
- **Build Pack**: `Dockerfile` (`DATABASE_PROVIDER=postgresql` default)
- **Port**: `3000`
- **Healthcheck**: `GET /api/health`
- **Required Env Vars**:
  - `DATABASE_URL` (`postgresql://...`)
  - `JWT_SECRET`
  - `ALLOW_SIGNUP=false`
  - `SEED_DEMO_DATA=false`
  - `NEXT_PUBLIC_APP_URL` (`https://hr.enertechups.com`)

## Local Development
```bash
npm install
npx prisma db push
npm run dev
```
