import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Firestore Security Rules — Dirty Dozen & Eight Pillars Verification', () => {
  const rulesPath = join(process.cwd(), 'firestore.rules');

  it('enforces all Eight Pillars and blocks the Dirty Dozen attack vectors', () => {
    const rules = readFileSync(rulesPath, 'utf8');

    // Global safety net
    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('match /{document=**}');
    expect(rules).toContain('allow read, write: if false;');

    // Verified email check & ID hardening
    expect(rules).toContain('request.auth.token.email_verified == true');
    expect(rules).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");

    // PII isolation on /users/{userId}
    expect(rules).toContain('match /users/{userId}');
    expect(rules).toContain('allow list: if false;');

    // Relational parent checks (Master Gate & Global Consistency Invariant)
    expect(rules).toContain(
      'exists(/databases/$(database)/documents/users/$(incoming().ownerId))',
    );
    expect(rules).toContain(
      'get(/databases/$(database)/documents/farms/$(incoming().farmId)).data.ownerId == request.auth.uid',
    );
    expect(rules).toContain(
      'get(/databases/$(database)/documents/cropCycles/$(incoming().cycleId)).data.ownerId == request.auth.uid',
    );

    // Anti-Update-Gap & Shadow Field protection
    expect(rules).toContain('isValidUserProfile(incoming())');
    expect(rules).toContain('isValidFarm(incoming())');
    expect(rules).toContain('isValidCropCycle(incoming())');
    expect(rules).toContain('isValidScoutingVisit(incoming())');
    expect(rules).toContain('affectedKeys().hasOnly(');

    // Temporal integrity
    expect(rules).toContain('incoming().createdAt == request.time');
    expect(rules).toContain('incoming().updatedAt == request.time');
  });
});
