# CourtEase Web Application

A React + Vite + TypeScript web client for **CourtEase**, sharing the existing backend and MySQL database used by the Android application.

---

## 1. Project Overview

CourtEase is a civil court case-management, e-filing, registry scrutiny, bench-review, and legal-research platform supporting three user roles:
- **Advocate (`lawyer`)**: Draft and file civil cases, upload pleadings/evidence, verify SHA-256 document integrity, join respondent cases via notice codes, collaborate in side-isolated team workspaces, run server-side case analysis, and search/save legal precedents.
- **Presiding Judge (`judge`)**: Review allocated cases, issue orders and judgments, close or recuse from cases, maintain private bench notes, inspect filed documents, and run case analysis and legal research.
- **Court Registry (`registry`)**: Approve/reject/suspend/reinstate user accounts, scrutinize and register filed cases (`OS` numbers), allocate cases to judges with workload balancing, issue 30-day appearance notices (`CE-XXXXX` codes), trigger overdue reminders, and inspect audit logs and statistical reports.

---

## 2. Technology Stack

- **Web Frontend (`web-app/`)**:
  - React 19, TypeScript, Vite 8
  - Tailwind CSS v4 (`@tailwindcss/vite`) with `Arimo` typography
  - React Router DOM v7 (`BrowserRouter`, lazy-loaded role routes)
  - Axios (centralized client with JWT Bearer interceptor, retry, and 401 expiry handling)
  - Lucide React icons
- **Existing Backend (`../backend/`)**:
  - Python **FastAPI** (`version 4.0`) + Uvicorn *(note: the existing backend in `backend/` is Python/FastAPI, not PHP)*
  - SQLAlchemy + PyMySQL connected to **MySQL** (`courtease` database)
  - PyJWT (`HS256`), `bcrypt`, `pypdfium2`, `pytesseract`, `fpdf2` (PDF generation)
- **Existing Mobile Client (`../app/`)**:
  - Kotlin + Jetpack Compose + Retrofit + Material 3

---

## 3. System Architecture

```text
+----------------------+        /api (Vite proxy in dev)       +------------------------+
|   React + Vite Web   |  ---------------------------------->  |   FastAPI Backend      |
|  (web-app/, :5173)   |                                       |   (backend/, :8000)    |
+----------------------+                                       +-----------+------------+
                                                                           |
+----------------------+        Direct HTTP / ngrok                        | SQLAlchemy + PyMySQL
|  Android Compose App |  ------------------------------------------------>+
|     (app/)           |                                                   v
+----------------------+                                       +------------------------+
                                                               |   MySQL Database       |
                                                               |   (courtease)          |
                                                               +------------------------+
```

---

## 4. Folder Structure

```text
web-app/
├── .env
├── .env.example
├── index.html
├── package.json
├── vite.config.ts
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── components/
    │   ├── Navbar.tsx
    │   ├── PageHeader.tsx
    │   ├── Sidebar.tsx
    │   ├── case/CaseProgress.tsx
    │   ├── dashboard/
    │   │   ├── DashHero.tsx
    │   │   └── UpcomingWidget.tsx
    │   └── ui/
    │       ├── Badge.tsx, Button.tsx, Card.tsx, Dialog.tsx,
    │       ├── EmptyState.tsx, Input.tsx, Skeleton.tsx,
    │       ├── Table.tsx, Toast.tsx, index.ts
    ├── hooks/
    │   ├── useDebounce.ts
    │   └── useWorkspaceSync.ts
    ├── layouts/
    │   ├── AppShell.tsx
    │   └── AuthLayout.tsx
    ├── pages/
    │   ├── auth/       (LoginPage, SignupPage, ForgotPasswordPage, StatusPage)
    │   ├── common/     (NotificationsPage, ProfilePage)
    │   ├── judge/      (JudgeDashboardPage, JudgeCasesPage, BenchCasePage)
    │   ├── lawyer/     (LawyerDashboardPage, CaseFormPage, JoinCasePage, LawyerCasePage, DocumentsPage, TeamPage, OutcomeInsightsPage)
    │   ├── registry/   (RegistryDashboardPage, AccountRequestsPage, DirectoryPage, FilingQueuePage, ScrutinyPage, AllocationPage, NoticesPage, AuditLogPage, ReportPage)
    │   └── shared/     (AnalysisPage)
    ├── routes/
    │   └── AppRoutes.tsx
    ├── services/
    │   ├── api.ts, authService.ts, casesService.ts, documentsService.ts,
    │   ├── teamService.ts, registryService.ts, judgeService.ts,
    │   ├── analysisService.ts, outcomeInsightsService.ts, notificationsService.ts, index.ts
    ├── store/
    │   └── AuthContext.tsx
    ├── types/
    │   ├── api.ts
    │   └── index.ts
    └── utils/
        ├── caseHelpers.ts
        ├── cn.ts
        └── constants.ts
```

---

## 5. Android and Web Feature Comparison

| Feature | Android App | React Web App | Notes |
| :--- | :---: | :---: | :--- |
| Sign in, Sign up, Forgot password, Status gate | ✅ | ✅ | Shared JWT & email+phone reset |
| Profile edit, Password change, Account delete | ✅ | ✅ | Identical APIs |
| Notifications list, Mark read, Deep links | ✅ | ✅ | Live unread badge in web navbar |
| Push notification preferences (`/push/settings`) | ✅ | ✅ | Graceful fallback if FCM disabled |
| FCM Device Registration (`/devices/register`) | ✅ | ➖ | Android-native FCM only |
| Lawyer Dashboard, Case Form, Join with Code | ✅ | ✅ | Web DataTable + multi-column layout |
| Document Upload (≤15 MB), File, Delete, Integrity | ✅ | ✅ | Authenticated Blob viewer/download |
| Team Invites, Chat, Notes, Tasks | ✅ | ✅ | Side-isolated per `claimant`/`respondent` |
| Registry Accounts, Directory, Queue, Scrutiny | ✅ | ✅ | Courtroom assignment modal for judges |
| Registry Allocation, Notices, Audit, Report | ✅ | ✅ | Includes pipeline & workload charts |
| Judge Dashboard, All Cases, Bench Case View | ✅ | ✅ | Review, Orders/Judgment, Close, Recuse, Notes |
| Case Analysis (7 tabs) & PDF Reports | ✅ | ✅ | Documents, Timeline, Issues, Verify, Report, Papers, History |
| Case Outcome Insights (Predictive Legal Intelligence) | ✅ | ✅ | Lawyer-only; deterministic score, evidence gaps, Kanoon.dev precedents & PDF |

---

## 6. API Integration Documentation

All HTTP requests go through `src/services/api.ts` using modular services in `src/services/`:
- **Auth & Users** (`authService.ts`): `GET /health`, `POST /auth/signup`, `POST /auth/login`, `POST /auth/reset-password`, `POST /auth/delete-account`, `GET|PUT /users/me`, `POST /users/me/password`, `GET /sync/users`, `GET|PUT /push/settings`
- **Cases** (`casesService.ts`): `GET /sync/cases`, `POST /cases`, `PUT /cases/{id}`, `DELETE /cases/{id}`, `POST /cases/{id}/file`, `GET /cases/by-code/{code}`, `POST /cases/join`, `POST /cases/join-file`
- **Documents** (`documentsService.ts`): `POST /cases/{id}/docs`, `POST /cases/{id}/upload`, `DELETE /docs/{id}`, `POST /docs/{id}/file`, `GET /docs/{id}/content`, `GET /docs/{id}/integrity`
- **Team** (`teamService.ts`): `GET /sync/team`, `POST /cases/{id}/invites`, `POST /invites/{id}/respond`, `POST /cases/{id}/messages`, `POST /cases/{id}/notes`, `POST /cases/{id}/tasks`, `POST /tasks/{id}/toggle`
- **Registry** (`registryService.ts`): `POST /registry/accounts/{id}/approve|reject|suspend|reinstate`, `GET /registry/audit`, `GET /registry/report`, `POST /registry/run-reminders`, `POST /registry/reset-cases`, `POST /registry/cases/{id}/register|allocate|notice|reissue`
- **Judge** (`judgeService.ts`): `POST /judge/cases/{id}/review|orders|close|recuse|notes`, `DELETE /judge/notes/{id}`
- **Analysis & Papers** (`analysisService.ts`): `GET|POST /cases/{id}/reading`, `GET /docs/{id}/pages`, `GET /cases/{id}/timeline|issues|flags|summary|history|papers|report|notice.pdf`, `POST /cases/{id}/analysis/seen`, `GET /orders/{id}/pdf`
- **Outcome Insights (Lawyer-only)** (`outcomeInsightsService.ts`): `POST /api/cases/{id}/outcome-analysis`, `GET /api/outcome-analysis/{id}/status`, `GET /api/outcome-analysis/{id}`, `PATCH /api/outcome-analysis/{id}/notes`, `GET /api/cases/{id}/outcome-analysis`, `GET /api/cases/{id}/outcome-analysis/latest`, `GET /api/outcome-analysis/{id}/pdf`
- **Alerts & Deadlines** (`notificationsService.ts`): `GET /notifications`, `POST /notifications/read-all`, `POST /notifications/{id}/read`, `GET /upcoming`

---

## 7. Database Integration Overview

The web application introduces **no separate database**. It reads and writes through the existing FastAPI backend to the MySQL `courtease` schema (`users`, `notifications`, `audit_log`, `cases`, `case_counsel`, `documents`, `orders`, `private_notes`, `case_invites`, `team_messages`, `team_notes`, `team_tasks`, `doc_fingerprints`, `doc_reads`, `doc_pages`, `case_events`, `analysis_seen`, `reminders_sent`, `device_tokens`, `push_prefs`, plus the Case Outcome Insights tables `evidence_requirement_templates`, `precedent_judgments`, `case_analyses`, `analysis_requirement_results`, `analysis_contradictions`, `analysis_precedents`, `analysis_success_patterns`, `analysis_recommendations`).

---

## 8. AI, Predictive Legal Intelligence & Scoring Architecture

The **Case Outcome Insights** engine (`backend/services/outcome_insights/`) combines deterministic legal-document processing with configurable LLM factor assessment:
- **OCR & Text Extraction** (`reader.py`, `services/extraction/text_extractor.py`): `pypdfium2` + `pytesseract`
- **Timeline, Issues & Verification Flags** (`timeline.py`, `issues.py`, `flags.py`, `summary.py`): Rule/regex-based extraction and cross-side discrepancy detection
- **Legal Research** (`services/legal_sources/kanoon.py`): Queries `https://api.kanoon.dev` (cached in `precedent_judgments`; never fabricates judgments)
- **Deterministic Scoring (`scoring.py`)**: The LLM never outputs a final score or win percentage. It only assesses individual template requirements and extracts precedent deciding factors with source/paragraph references (`enforce_source_grounding()` downgrades ungrounded `SATISFIED` items). Final `overall_score`, `band` (`STRONG`/`MODERATE`/`WEAK`/`INSUFFICIENT_DATA`), `confidence`, and `readiness` are computed deterministically in Python from 4 weighted sub-scores (`evidence_coverage`, `precedent_alignment`, `consistency`, `procedural_readiness`).
- **Backend Environment Variables** (`backend/.env`):
  - `AI_API_KEY` (or `GEMINI_API_KEY` / `OPENAI_API_KEY`), `AI_PROVIDER` (`gemini` / `openai` / `openai_compatible`), `AI_MODEL`, `AI_BASE_URL` (required; missing key returns `503 Service not configured`)
  - `KANOON_API_TOKEN` (optional Bearer token for Kanoon.dev), `KANOON_API_BASE`
  - `SCORING_WEIGHT_EVIDENCE` (`0.40`), `SCORING_WEIGHT_PRECEDENT` (`0.25`), `SCORING_WEIGHT_CONSISTENCY` (`0.20`), `SCORING_WEIGHT_PROCEDURAL` (`0.15`), `OUTCOME_MIN_PRECEDENTS` (`3`), `OUTCOME_MAX_PRECEDENTS` (`10`)

All of these are integrated in `AnalysisPage.tsx` and `OutcomeInsightsPage.tsx`.

---

## 9. Installation & Execution Instructions

1. **Start the existing backend** (from `../backend/`):
   ```powershell
   .\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
   ```
2. **Install & run the web app** (from `web-app/`):
   ```powershell
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.

---

## 10. Environment Variable Configuration

Configured in `web-app/.env` (see `web-app/.env.example`):

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `/api` | Axios base URL |
| `VITE_BACKEND_TARGET` | `http://127.0.0.1:8000` | Vite dev proxy target for `/api` |

---

## 11. Production Deployment Instructions

1. Build the static bundle:
   ```powershell
   npm run build
   ```
   Output is generated in `web-app/dist/`.
2. Serve `dist/` behind a reverse proxy (e.g., Nginx/Caddy) that routes `/api/*` to the FastAPI server (`http://127.0.0.1:8000/*`) and falls back non-file routes to `index.html` for React Router.
   *(If hosting `dist/` on a separate origin without a reverse proxy, `CORSMiddleware` must be enabled in `backend/main.py`.)*

---

## 12. Testing & Verification Report

- **Production Build (`npm run build`)**: Passed (`tsc -b && vite build`), code-split into route chunks with zero TypeScript or bundler errors.
- **Linter (`npm run lint`)**: `0` errors (`14` non-blocking React Compiler / Fast Refresh warnings).
- **Live Backend Integration (via Vite proxy & direct `:8000`)**:
  - Verified `POST /auth/login` for `lawyer1@courtease.in`, `judge1@courtease.in`, and `registry@courtease.in`, plus `401` on invalid/unauthenticated requests.
  - Verified Web → Backend → Android-endpoint sync: created temporary draft case (`POST /api/cases`), uploaded `01_plaint_typed.pdf` (`POST /api/cases/{id}/upload`), verified SHA-256 integrity (`verified`) and analysis summary, and confirmed presence via `GET :8000/sync/cases`.
  - Verified Android-endpoint → Backend → Web sync: updated draft via `PUT :8000/cases/{id}` and confirmed update via `GET /api/sync/cases`, then cleaned up temporary records.
  - Verified `/notifications`, `/upcoming`, `/registry/report`, `/registry/audit`, `/cases/{id}/reading|timeline|issues|flags`, `/precedents`, and `/law/search`.

---

## 13. Known Limitations

- **CORS in Production**: `CORSMiddleware` is disabled in the existing backend; production deployments on a different origin require either a reverse proxy or enabling CORS on the backend.
- **FCM Push Registration**: Browser clients do not register native Android FCM tokens (`/devices/register`), and `/push/settings` returns `404` if Firebase push is inactive on the backend (handled gracefully in `ProfilePage.tsx`).
- **UI Automation**: Verification covered TypeScript/Vite builds, linter checks, and live HTTP/MySQL integration; automated headless browser UI tests (Playwright/Cypress) and physical Android device UI runs were not executed in this session.
