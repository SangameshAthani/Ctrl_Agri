# Ctrl_Agri Backend, Database, Auth & Storage Setup Guide

## 1. Environment Variables
1. Copy `.env.example` to `.env.local` (never commit `.env.local`):
   ```bash
   cp .env.example .env.local
   ```
2. Generate a strong `AUTH_SECRET` (at least 32 characters):
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
   Paste the output into `AUTH_SECRET=` in `.env.local`.

## 2. PostgreSQL Database & Migrations
1. Create a PostgreSQL database named `ctrl_agri`:
   ```sql
   CREATE DATABASE ctrl_agri;
   ```
2. Set `DATABASE_URL` in `.env.local`:
   ```text
   DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/ctrl_agri
   ```
3. Run the Drizzle SQL migration (`drizzle/0000_melodic_whizzer.sql`):
   ```bash
   npm run db:migrate
   ```
4. *(Development only)* Optionally seed sample data using `npx tsx src/db/seed.ts` (never run in production; the script refuses to run when `NODE_ENV=production`).

## 3. Authentication & Authorization Model
- **Session Cookies:** `POST /api/auth/login` verifies `scrypt` password hashes and sets an `HttpOnly`, `SameSite=Lax` signed cookie (`ctrl_agri_session`).
- **Role Separation:** `users.role` is `'farmer' | 'expert' | 'admin'`.
  - Farmer routes (`/api/farms`, `/api/storage/presign`) require authentication and scope queries to `session.userId`.
  - Cross-user access returns `403 Forbidden`.
  - Support routes (`/api/support/review-queue`) require `expert` or `admin` role (`403` for farmers).

## 4. Private Image Storage (S3-Compatible)
1. Create a **private** bucket (e.g., AWS S3, Cloudflare R2, MinIO, or GCS S3-interop) with public access disabled.
2. Set `STORAGE_ENDPOINT`, `STORAGE_REGION`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY_ID`, and `STORAGE_SECRET_ACCESS_KEY` in `.env.local`.
3. `POST /api/storage/presign` issues short-lived (5-minute) signed PUT URLs scoped to `farmers/<farmerId>/visits/<visitId>/slot-<n>.<ext>`. Secret keys never leave the server.
