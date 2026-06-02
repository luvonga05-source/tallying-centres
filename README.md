# Likuyani MP Tallying System

Real-time election tallying system for the Likuyani constituency MP race.

## Tech Stack

- **Next.js 15** (App Router, TypeScript)
- **TailwindCSS 4**
- **PostgreSQL** + **Prisma 7** (with `@prisma/adapter-pg`)
- **jose** – JWT authentication
- **Tesseract.js** – OCR extraction from Form 35A

## Features

| Role | Features |
|------|----------|
| **Polling Agent** | Login via phone/password · Submit candidate vote totals · Upload Form 35A (PDF/JPG/PNG) |
| **Constituency Admin** | View all submissions · Approve / reject / edit results · View audit trail |
| **Public** | Live leaderboard · Ward-by-ward breakdown · Auto-refreshes every 30 s |

## Getting Started

### Prerequisites

- Node.js ≥ 18
- PostgreSQL database

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and set DATABASE_URL and JWT_SECRET
```

### 3. Set up the database

```bash
# Run migrations
npx prisma migrate dev --name init

# Generate Prisma client
npm run db:generate

# Seed with polling centers, candidates, and default admin/agents
npm run db:seed
```

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Default Credentials (seed)

| Role | Identifier | Password |
|------|-----------|----------|
| Admin | `admin@likuyani.go.ke` | `Admin@2024!` |
| Agent (LC001) | `0700000000` | `Agent@2024!` |

## Project Structure

```
src/
  app/
    page.tsx              # Public dashboard (live results)
    agent/
      login/              # Agent login
      dashboard/          # Vote submission & Form 35A upload
    admin/
      login/              # Admin login
      page.tsx            # Admin review dashboard
    api/
      auth/               # Login / logout / me
      results/            # Agent result submission
      upload/             # Form 35A file upload
      ocr/[formId]/       # Tesseract OCR trigger & status
      admin/results/      # Admin list/approve/reject/edit
      public/dashboard/   # Aggregated public stats
  lib/
    prisma.ts             # Prisma client singleton
    auth.ts               # JWT sign/verify helpers
    ocr.ts                # Tesseract.js OCR wrapper
    audit.ts              # Audit log helper
  middleware.ts           # Route protection
prisma/
  schema.prisma           # Database schema
  seed.ts                 # Seed script
uploads/                  # Uploaded Form 35A files (git-ignored)
```

## Security Notes

- Passwords hashed with bcrypt (cost 12)
- JWT stored in `httpOnly` cookie (8 h expiry)
- IP address recorded on every submission
- One submission per polling center enforced at DB level (`@unique`)
- File uploads validated for type (PDF/JPG/PNG) and size (≤ 10 MB)
- Audit log created for every state-changing operation
