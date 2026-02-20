# Secure Digital Diary

A privacy-first, local-first personal digital diary with end-to-end encryption and cloud sync support.

## Key Features
- **End-to-End Encryption**: Data is encrypted in the browser using AES-GCM 256. The server never sees your encryption key or plaintext content.
- **Local-First**: All data is stored locally in IndexedDB using Dexie.js for instant access and offline support.
- **Incremental Sync**: Automatic background synchronization with a secure backend.
- **Secure Authentication**: Key derivation using Argon2id and secure JWT-based auth flow.
- **Rich Text Editor**: Beautiful writing experience with TipTap.
- **Encrypted Attachments**: Securely upload and sync images.
- **Multi-Device Support**: Synchronize your diary across all your devices securely.

## Getting Started

### Prerequisites
- Node.js 18+
- Docker & Docker Compose (optional, for containerized run)
- PostgreSQL (if running locally)
- MinIO/S3 (if running locally)

### Quick Start with Docker
```bash
docker-compose up --build
```
Access the app at `http://localhost:5173`.

### Local Development

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Environment Setup**:
   Copy `.env.example` to `.env` in both `frontend` and `backend` directories and configure your secrets.

3. **Start Development Servers**:
   ```bash
   # From root
   npm run dev
   ```

## Security Architecture
This application uses a split-key derivation strategy:
1. **Encryption Key**: 256-bit key used for AES-GCM encryption of entries and attachments. It never leaves the client.
2. **Auth Key**: Derived alongside the encryption key, used for server-side authentication.

Both keys are derived from the user's password and a unique salt using **Argon2id**.

## Tech Stack
- **Frontend**: React, Vite, TypeScript, Tailwind CSS, Shadcn/UI, Dexie.js.
- **Backend**: Node.js, Express, PostgreSQL.
- **Storage**: MinIO/S3 for encrypted binary blobs.

## Documentation
- [Developer Onboarding Guide](docs/onboarding.md) — architecture, key code locations, quick-start, debugging, and first tasks
- [Security Documentation](docs/security.md) — encryption model, auth security, rate limits, GDPR

## License
MIT
