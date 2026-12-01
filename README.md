# Ctrl_Agri

A responsive, mobile-first crop monitoring and crop maintenance web application (initially supporting **tomato**, **rice**, and **cotton**).

> **Current Phase:** Phase 1 — Architecture & Minimal App Shell. Feature modules (profiles, farms, crop cycles, DAS schedules, scouting, weather, and offline sync) will be added incrementally one phase at a time.

---

## Prerequisites

- **Node.js** `v20+` (verified on `v24.20.0`)
- **npm** `v10+` (verified on `v11.19.0`)

---

## Setup & Run Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (optional for Phase 1):**
   Copy `.env.example` to `.env.local` and fill in values as services are connected in later phases:
   ```bash
   cp .env.example .env.local
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env.local`)*

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Open in your browser:**
   Visit [http://localhost:3000](http://localhost:3000).

---

## Development Scripts

| Script | Command | Purpose |
|---|---|---|
| Dev server | `npm run dev` | Starts Next.js in development mode with hot reload |
| Production build | `npm run build` | Builds optimized production bundle |
| Production server | `npm run start` | Runs the built production app locally |
| Lint | `npm run lint` | Runs ESLint across the codebase |
| Typecheck | `npm run typecheck` | Runs TypeScript compiler (`tsc --noEmit`) |
| Tests | `npm run test` | Runs Vitest unit/schema tests once |
| Test watch | `npm run test:watch` | Runs Vitest in watch mode |

---

## Architecture & Documentation

- [Project Architecture Note](docs/architecture.md)
- [ADR 0001: Core Stack & Monolith-First Architecture](docs/adr/0001-core-stack.md)
- [Environment Variable Example](.env.example)
