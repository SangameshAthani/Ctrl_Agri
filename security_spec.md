# Ctrl_Agri — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants & Master Source of Truth

1. **Global Default Deny:** All paths not explicitly matched in `firestore.rules` deny all reads and writes.
2. **Verified Identity Invariant:** Every write operation (`create`, `update`, `delete`) requires an authenticated user with `request.auth.token.email_verified == true`.
3. **PII Isolation Invariant (`/users/{userId}`):**
   - `userId` must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars) and equal `request.auth.uid`.
   - `allow list` is forbidden on `/users` to prevent PII scraping.
   - `allow get` is restricted to `request.auth.uid == userId || isAdmin()`.
4. **Relational Ownership Invariant (`/farms/{farmId}`, `/cropCycles/{cycleId}`, `/scoutingVisits/{visitId}`):**
   - Every `Farm` can only be created if `/users/$(incoming().ownerId)` exists and `incoming().ownerId == request.auth.uid`.
   - Every `CropCycle` can only be created if `/farms/$(incoming().farmId)` exists and its `.data.ownerId == request.auth.uid`.
   - Every `ScoutingVisit` can only be created if `/cropCycles/$(incoming().cycleId)` exists and its `.data.ownerId == request.auth.uid`.
5. **Immortal & Temporal Integrity:**
   - `ownerId`, `farmId`, `cycleId`, and `createdAt` are immutable on `update`.
   - `createdAt == request.time` on `create`; `updatedAt == request.time` on `create` and `update`.

---

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Payload 1 (Identity Spoofing on `/users/{userId}`):** `ownerId` set to `'victim-uid-999'` while signed in as `'attacker-uid-111'`. -> `PERMISSION_DENIED`
2. **Payload 2 (Unverified Email Write):** Authenticated user with `email_verified: false` attempting to create `/users/user-1`. -> `PERMISSION_DENIED`
3. **Payload 3 (Shadow / Ghost Field Injection on `/farms/{farmId}`):** Valid farm fields plus `"isAdmin": true`. -> `PERMISSION_DENIED`
4. **Payload 4 (Orphaned CropCycle Create):** Creating `/cropCycles/cycle-1` referencing non-existent or foreign `farmId: "foreign-farm-99"`. -> `PERMISSION_DENIED`
5. **Payload 5 (Orphaned ScoutingVisit Create):** Creating `/scoutingVisits/visit-1` referencing non-existent or foreign `cycleId: "foreign-cycle-99"`. -> `PERMISSION_DENIED`
6. **Payload 6 (PII Blanket Read / List on `/users`):** Authenticated user attempting `get(/users/other-user)` or `list(/users)`. -> `PERMISSION_DENIED`
7. **Payload 7 (Value Poisoning on `Farm.area`):** Updating `area` to `-50` or `99999999` or string `"large"`. -> `PERMISSION_DENIED`
8. **Payload 8 (Denial of Wallet Oversized String on `ScoutingVisit.visitNotes`):** 5,000-character string exceeding `maxLength: 500`. -> `PERMISSION_DENIED`
9. **Payload 9 (ID Poisoning Attack):** Creating `/farms/bad$id!with/slashes` or 200-char ID. -> `PERMISSION_DENIED`
10. **Payload 10 (Immortal Field Mutation on `CropCycle`):** Updating `ownerId` or `createdAt` or `farmId` during an update. -> `PERMISSION_DENIED`
11. **Payload 11 (Forged Client Timestamp):** Creating a document with a past or future `createdAt` != `request.time`. -> `PERMISSION_DENIED`
12. **Payload 12 (Self-Assigned Admin Escalation):** Writing directly to `/admins/attacker-uid`. -> `PERMISSION_DENIED`
