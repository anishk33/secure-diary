# Secure Diary — Developer Onboarding Guide

## 1. Overview

**Secure Diary** is a privacy-first, local-first personal digital diary web application. All diary content is **AES-GCM 256 encrypted in the browser** before being stored or synced; the server never sees plaintext. Data is persisted locally in browser **IndexedDB** (via Dexie.js) for offline access and optionally synchronized to a PostgreSQL-backed REST API (Node/Express). Binary attachments are stored as encrypted blobs in MinIO (S3-compatible). Authentication uses bcrypt-hashed passwords, JWT access/refresh tokens, and a split-key derivation scheme (Argon2id) so the encryption key never touches the server.

### Main Components

| Component | Location | Responsibility |
|---|---|---|
| **Frontend** | `frontend/` | React + Vite SPA. UI, local-first IndexedDB storage, client-side crypto, sync orchestration |
| **Backend** | `backend/` | Express REST API. Auth, encrypted-entry storage, attachment management, sync protocol, JWT |
| **Shared** | `shared/` | TypeScript types shared between frontend and backend |
| **Tests** | `tests/` | Playwright E2E tests + Jest unit/integration tests |
| **Docker** | `docker-compose.yml` | Orchestrates PostgreSQL, MinIO, backend, and frontend |

---

## 2. Architecture & Data Flow

```
Browser (Frontend - localhost:5173)
│
├── React UI (TipTap editor, Shadcn/UI, Tailwind)
├── cryptoService   → Argon2id key derivation, AES-GCM encrypt/decrypt
├── entryService    → CRUD on local IndexedDB + pushes to sync queue
├── syncService     → Background sync: reads IndexedDB, calls backend API
├── db.ts (Dexie)   → IndexedDB tables: entries, attachments, syncQueue, settings
└── authService     → axios to backend /api/auth, JWT stored in localStorage
        │
        │  HTTP/REST (Bearer JWT)
        ▼
Backend API (Express - localhost:3000)
├── POST /api/auth/signup|login|refresh        → JWT issuance
├── GET|POST|PUT|DELETE /api/entries/:id       → Encrypted blobs (no plaintext)
├── POST /api/attachments                      → Upload encrypted file to MinIO
├── GET /api/sync/changes                      → Incremental diff via SyncToken
└── DELETE /api/account                        → GDPR full deletion
        │
        ├── PostgreSQL (localhost:5432)  → users, entries, attachments, sync_tokens, tokens
        └── MinIO / S3 (localhost:9000)  → Encrypted binary attachment blobs
```

### Typical Request Flow (Creating a new diary entry)

1. User types in the TipTap editor (`frontend/src/components/entries/EntryEditor.tsx`).
2. On save, `entryService.ts` calls `cryptoService.ts → encryptWithKey()` using the in-memory `CryptoKey` derived at login.
3. The encrypted content + metadata are written to IndexedDB (`entries` table, `synced: false`).
4. `syncService.ts` processes the `syncQueue` in the background: POST to `/api/entries` with the encrypted blob.
5. Backend (`routes/entries.ts`) validates the JWT, writes the ciphertext to PostgreSQL; no decryption happens.
6. On success, `synced` is set to `true` in IndexedDB.

---

## 3. Key Code Locations

### Entry Points
| Purpose | Path |
|---|---|
| Frontend app bootstrap | [`frontend/src/main.tsx`](file:///home/akurian/workspace/secure-diary/frontend/src/main.tsx) |
| Frontend root component + routing | [`frontend/src/App.tsx`](file:///home/akurian/workspace/secure-diary/frontend/src/App.tsx) |
| Backend HTTP server | [`backend/src/index.ts`](file:///home/akurian/workspace/secure-diary/backend/src/index.ts) |

### Core Business Logic & Crypto
| Purpose | Path |
|---|---|
| Key derivation (Argon2id) + AES-GCM encrypt/decrypt | [`frontend/src/services/cryptoService.ts`](file:///home/akurian/workspace/secure-diary/frontend/src/services/cryptoService.ts) |
| Diary entry CRUD (local + sync) | [`frontend/src/services/entryService.ts`](file:///home/akurian/workspace/secure-diary/frontend/src/services/entryService.ts) |
| Incremental sync orchestration | [`frontend/src/services/syncService.ts`](file:///home/akurian/workspace/secure-diary/frontend/src/services/syncService.ts) |
| Attachment encrypt + upload | [`frontend/src/services/attachmentService.ts`](file:///home/akurian/workspace/secure-diary/frontend/src/services/attachmentService.ts) |
| Image compression + processing | [`frontend/src/services/imageService.ts`](file:///home/akurian/workspace/secure-diary/frontend/src/services/imageService.ts) |
| Offline detection | [`frontend/src/services/offlineService.ts`](file:///home/akurian/workspace/secure-diary/frontend/src/services/offlineService.ts) |
| Export (encrypted archive) | [`frontend/src/services/exportService.ts`](file:///home/akurian/workspace/secure-diary/frontend/src/services/exportService.ts) |
| Import | [`frontend/src/services/importService.ts`](file:///home/akurian/workspace/secure-diary/frontend/src/services/importService.ts) |

### API Routes / Controllers (Backend)
| Route file | Endpoints |
|---|---|
| [`backend/src/routes/auth.ts`](file:///home/akurian/workspace/secure-diary/backend/src/routes/auth.ts) | `POST /signup`, `/login`, `/refresh`, `/request-password-reset`, `/reset-password`, `/passwordless/*` |
| [`backend/src/routes/entries.ts`](file:///home/akurian/workspace/secure-diary/backend/src/routes/entries.ts) | `GET|POST /entries`, `GET|PUT|DELETE /entries/:id` |
| [`backend/src/routes/attachments.ts`](file:///home/akurian/workspace/secure-diary/backend/src/routes/attachments.ts) | `POST /attachments`, `GET /attachments/:id`, `DELETE /attachments/:id` |
| [`backend/src/routes/sync.ts`](file:///home/akurian/workspace/secure-diary/backend/src/routes/sync.ts) | `GET /sync/changes`, `POST /sync/ack` |
| [`backend/src/routes/account.ts`](file:///home/akurian/workspace/secure-diary/backend/src/routes/account.ts) | `DELETE /account` |

### Data Layer
| Purpose | Path |
|---|---|
| IndexedDB schema (Dexie) | [`frontend/src/services/db.ts`](file:///home/akurian/workspace/secure-diary/frontend/src/services/db.ts) |
| PostgreSQL connection pool | [`backend/src/utils/db.ts`](file:///home/akurian/workspace/secure-diary/backend/src/utils/db.ts) |
| DB migrations runner | `backend/src/migrations/run.ts` (`npm run migrate`) |
| Migration 001 – users, tokens | [`backend/migrations/001_create_users.ts`](file:///home/akurian/workspace/secure-diary/backend/migrations/001_create_users.ts) |
| Migration 002 – entries, attachments, sync_tokens | `backend/migrations/002_create_entries.ts` |
| Migration 003 – soft-delete for entries | `backend/migrations/003_soft_delete_entries.ts` |
| Domain models | `backend/src/models/` — `User.ts`, `Entry.ts`, `Attachment.ts`, `SyncToken.ts`, `PasswordResetToken.ts`, `PasswordlessToken.ts` |

### Backend Services
| Purpose | Path |
|---|---|
| JWT sign/verify | [`backend/src/services/jwt.ts`](file:///home/akurian/workspace/secure-diary/backend/src/services/jwt.ts) |
| S3/MinIO blob storage | [`backend/src/services/storageService.ts`](file:///home/akurian/workspace/secure-diary/backend/src/services/storageService.ts) |
| Email (password reset, passwordless) | [`backend/src/services/email.ts`](file:///home/akurian/workspace/secure-diary/backend/src/services/email.ts) |

### Middleware
| Purpose | Path |
|---|---|
| JWT auth guard (`authenticateToken`) | [`backend/src/middleware/auth.ts`](file:///home/akurian/workspace/secure-diary/backend/src/middleware/auth.ts) |
| Rate limiting (auth: 5/15min, api: 100/15min) | [`backend/src/middleware/rateLimit.ts`](file:///home/akurian/workspace/secure-diary/backend/src/middleware/rateLimit.ts) |
| Security headers (CSP, HSTS, etc.) | [`backend/src/middleware/security.ts`](file:///home/akurian/workspace/secure-diary/backend/src/middleware/security.ts) |

### Tests
| Type | Location | How to run |
|---|---|---|
| E2E (Playwright, Chromium) | `tests/e2e/auth.spec.ts` | `npm run test:e2e --workspace=tests` |
| Integration | `tests/integration/` | `npm run test --workspace=tests` |
| Unit | `tests/unit/` | `npm run test:unit --workspace=tests` |

### Configuration / Environment Variables
| File | Purpose |
|---|---|
| [`backend/.env`](file:///home/akurian/workspace/secure-diary/backend/.env) | Backend runtime config (DB, S3, JWT, CORS) |
| `frontend/.env` (or `VITE_*` vars) | `VITE_API_URL` — API base URL |

**Required backend env vars:**

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Express listen port |
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_NAME` | `secure_diary` | DB name |
| `DB_USER` | `postgres` | DB user |
| `DB_PASSWORD` | `postgres` | DB password |
| `JWT_SECRET` | *(none)* | Access token signing secret — **change in prod** |
| `JWT_REFRESH_SECRET` | *(none)* | Refresh token signing secret — **change in prod** |
| `AWS_ACCESS_KEY_ID` | `minioadmin` | S3/MinIO key |
| `AWS_SECRET_ACCESS_KEY` | `minioadmin` | S3/MinIO secret |
| `S3_ENDPOINT` | `http://localhost:9000` | MinIO endpoint |
| `S3_BUCKET_NAME` | `secure-diary-attachments` | S3 bucket for attachments |
| `S3_FORCE_PATH_STYLE` | `true` | Required for MinIO |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin |

**Required frontend env var:**

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | `/api` | Backend base URL (set to `http://localhost:3000` for local dev) |

---

## 4. Dependencies & Tools

### Runtime Dependencies (key ones)

| Package | Where | Why |
|---|---|---|
| `express` | Backend | HTTP server framework |
| `pg` | Backend | PostgreSQL client |
| `jsonwebtoken` | Backend | JWT access/refresh tokens |
| `bcrypt` | Backend | Password hashing (cost factor 12) |
| `helmet` + `express-rate-limit` | Backend | Security headers + rate limiting |
| `multer` + `aws-sdk` | Backend | Attachment upload to S3/MinIO |
| `express-validator` | Backend | Input validation and sanitization |
| `react` + `react-router-dom` | Frontend | UI framework + routing |
| `vite` | Frontend | Dev server + build tool |
| `dexie` | Frontend | IndexedDB wrapper for local storage |
| `argon2-browser` / `hash-wasm` | Frontend | Client-side Argon2id key derivation |
| `@tiptap/react` | Frontend | Rich text editor |
| `zustand` | Frontend | Lightweight state management |
| `axios` | Frontend | HTTP client (interceptors for token refresh) |
| `zod` | Frontend | Schema validation for forms |
| `zxcvbn` | Frontend | Password strength estimation |
| `tailwindcss` + `shadcn-ui` | Frontend | Styling system |

### Required External Services

| Service | Local address | Purpose |
|---|---|---|
| PostgreSQL 15 | `localhost:5432` | User accounts, entries metadata, tokens |
| MinIO | `localhost:9000` (API), `9001` (console) | Encrypted attachment blobs (S3-compatible) |

### Recommended Local Tooling
- **Node.js ≥ 18** (pinned in `package.json` `engines`)
- **npm ≥ 9** (workspace support)
- **Docker + Docker Compose** (for PostgreSQL + MinIO)
- **Playwright** (auto-installs browsers via `npx playwright install`)
- IDE: VS Code with ESLint + Prettier extensions

---

## 5. Quick Start (Local Development)

> **Working directory:** `^/home/akurian/workspace/secure-diary` (monorepo root) unless noted.

```bash
# 1. Clone
git clone <repo-url>
cd secure-diary

# 2. Install all workspace dependencies
npm install

# 3. Start PostgreSQL + MinIO (Docker)
docker compose up -d db minio

# 4. Configure backend environment (already has a .env with local defaults)
#    Review / edit backend/.env — JWT_SECRET and JWT_REFRESH_SECRET
#    are currently placeholder values; change for any real use.
cat backend/.env

# 5. Run DB migrations
npm run migrate --workspace=backend

# 6. Start dev servers (frontend :5173, backend :3000 — runs concurrently)
npm run dev

# 7. Open app
open http://localhost:5173
```

> **Docker-only (full stack):** `docker compose up --build` — brings up all four services.

### Running Tests

```bash
# Install Playwright browsers (first time only)
npx playwright install --workspace=tests

# E2E tests (requires both dev servers running or Playwright will start them)
npm run test:e2e --workspace=tests

# Unit tests
npm run test:unit --workspace=tests

# All tests
npm run test --workspace=tests
```

---

## 6. Common Tasks & Debugging

### Create a User & Write an Entry (Manual Smoke Test)
1. Navigate to `http://localhost:5173`.
2. Click **Sign Up**, enter an email + password ≥12 chars, select **Cloud** account type.
3. After signup, write a diary entry in the TipTap editor and click **Save**.
4. Open DevTools → Application → IndexedDB → SecureDiaryDB → `entries` to see the encrypted blob.
5. Check backend logs for `POST /api/entries 201`.

### Inspect Backend Logs / Enable Debug
```bash
# Tailing backend dev server output
npm run dev --workspace=backend

# PostgreSQL query log
docker compose logs -f db

# MinIO access log
docker compose logs -f minio
```

### Run a Single E2E Test
```bash
cd tests
npx playwright test e2e/auth.spec.ts --headed --project=chromium
```

### Add a New API Route
1. Create `backend/src/routes/<feature>.ts` following the pattern in `entries.ts`.
2. Import and mount in [`backend/src/index.ts`](file:///home/akurian/workspace/secure-diary/backend/src/index.ts): `app.use('/api/<feature>', featureRoutes)`.
3. Add a corresponding DB model in `backend/src/models/<Feature>.ts`.
4. Write a migration in `backend/migrations/00N_<feature>.ts` and re-run `npm run migrate --workspace=backend`.
5. Add request types to `shared/src/types/`.

### Troubleshoot Common Errors

| Error | Likely cause | Fix |
|---|---|---|
| `ECONNREFUSED localhost:5432` | PostgreSQL not running | `docker compose up -d db` |
| `JWT_SECRET is not defined` | Missing env var | Check `backend/.env`; set `JWT_SECRET` |
| `Decryption failed` in browser | Wrong password / stale key in memory | Sign out and sign back in |
| `S3_ENDPOINT` upload fails | MinIO not running or bucket missing | `docker compose up -d minio`, create bucket `secure-diary-attachments` via console at `localhost:9001` |
| Port 5173 already in use | Another Vite server running | `lsof -ti:5173 | xargs kill` |
| Playwright timeout on auth tests | Dev servers not ready | Increase `timeout` in `playwright.config.ts` or ensure servers are already running |

---

## 7. Code Quality & Contribution Guidelines

### Linting & Formatting
```bash
# Lint all workspaces
npm run lint

# Type-check all workspaces
npm run type-check

# Format (Prettier config at root)
npx prettier --write .
```

Config files:
- ESLint: [`.eslintrc.json`](file:///home/akurian/workspace/secure-diary/.eslintrc.json) (root), `backend/eslint.config.js`, `frontend/eslint.config.js`
- Prettier: [`.prettierrc`](file:///home/akurian/workspace/secure-diary/.prettierrc)

### CI
- Config lives in [`.github/`](file:///home/akurian/workspace/secure-diary/.github/).
- Review the workflow YAML there for exact CI steps (lint → type-check → test).
- `playwright.config.ts` sets `forbidOnly: !!process.env.CI` (prevents `.only` tests in CI) and `retries: 2`.

### Branching & PRs
No explicit branching strategy is documented in the repo. Follow a standard **feature-branch → PR → main** flow. Ensure `npm run lint` and `npm run type-check` pass before opening a PR.

---

## 8. Security & Secrets

| Secret | Location | Notes |
|---|---|---|
| `JWT_SECRET` | `backend/.env` | Change for anything beyond local dev. Never commit a real value. |
| `JWT_REFRESH_SECRET` | `backend/.env` | Same as above. |
| `DB_PASSWORD` | `backend/.env` | Use a strong random value in staging/prod. |
| `AWS_SECRET_ACCESS_KEY` | `backend/.env` | MinIO root secret; change in production. |

> [!CAUTION]
> Never commit real secrets to git. The current `backend/.env` is committed with **placeholder values only** — appropriate for local dev. In production, inject secrets via environment variables or a secrets manager.

**Key security properties to know:**
- The **encryption key never leaves the browser** — it is derived fresh each session via Argon2id and stored only as a non-extractable `CryptoKey` in memory.
- Emails are stored server-side as **SHA-256 hashes only** — the plaintext email is never persisted.
- All content in PostgreSQL is an **encrypted blob** — compromising the DB does not expose diary content.
- Account lockout: 5 failed login attempts → 30-minute lock ([`docs/security.md`](file:///home/akurian/workspace/secure-diary/docs/security.md)).
- Rate limits: auth endpoints 5 req/15min; general API 100 req/15min.

---

## 9. Learning Aids — Suggested First Tasks

### Task 1: Trace a Full Entry Save Cycle
**Goal:** Understand how data flows from editor → encryption → IndexedDB → backend.

1. Set breakpoints in [`cryptoService.ts → encryptWithKey()`](file:///home/akurian/workspace/secure-diary/frontend/src/services/cryptoService.ts) and [`entryService.ts`](file:///home/akurian/workspace/secure-diary/frontend/src/services/entryService.ts).
2. Create an entry in the UI and step through the encryption and save path.
3. Confirm the entry is visible (as an encrypted blob) in DevTools → IndexedDB and in the backend's PostgreSQL:
```bash
docker exec -it <postgres-container> psql -U postgres -d secure_diary -c "SELECT id, size, created_at FROM entries LIMIT 5;"
```
**Acceptance criteria:** You can explain what `encryptedContent`, `encryptedMetadata`, `iv`, and `salt` are and where each is stored.

---

### Task 2: Add a New Backend Field to Entries
**Goal:** Practice end-to-end changes: migration → model → route → frontend service.

Add a `word_count` integer field to the `entries` table (stored as-is, not encrypted, as an example of metadata).
1. Create `backend/migrations/004_add_word_count.ts` (UP: `ALTER TABLE entries ADD COLUMN word_count INTEGER DEFAULT 0`, DOWN: drop column).
2. Update [`EntryModel`](file:///home/akurian/workspace/secure-diary/backend/src/models/Entry.ts) to read/write `word_count`.
3. Expose it in the `GET /api/entries` response in [`routes/entries.ts`](file:///home/akurian/workspace/secure-diary/backend/src/routes/entries.ts).
4. Run `npm run migrate --workspace=backend` and verify with a curl:
```bash
curl -H "Authorization: Bearer <token>" http://localhost:3000/api/entries
```
**Acceptance criteria:** `word_count` appears in the API response without breaking existing tests.

---

### Task 3: Write a New E2E Test
**Goal:** Get comfortable with the Playwright test setup.

Add a test in `tests/e2e/auth.spec.ts` (or a new file) that verifies a user can create and retrieve a diary entry after login.
```bash
cd tests
npx playwright test --headed --project=chromium
```
**Acceptance criteria:** New test passes consistently, covering the signup → write entry → verify entry visible flow.
