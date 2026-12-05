import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { WorkspaceRole } from '@/lib/navigation';
import { hashPassword, verifyPassword } from './session';

export interface StoredUserAccount {
  id: string;
  name: string;
  contactType: 'email' | 'phone';
  contactMethod: 'email' | 'phone';
  contactValue: string;
  passwordHash: string;
  role: WorkspaceRole;
  village: string;
  district: string;
  state: string;
  preferredLanguage: string;
  createdAt: string;
  updatedAt: string;
  passwordChangedAt: string;
  lastLoginAt?: string;
}

export interface StoredPasswordResetToken {
  id: string;
  userId: string;
  contactValue: string;
  tokenHash: string; // SHA-256 hash of raw token — raw token is NEVER stored
  expiresAtMs: number;
  usedAt?: string;
  createdAt: string;
}

interface AccountStoreData {
  users: StoredUserAccount[];
  resetTokens: StoredPasswordResetToken[];
}

const STORE_FILE_PATH = path.join('/tmp', 'ctrl_agri_auth_store_v1.json');

const inMemoryStore: AccountStoreData = {
  users: [],
  resetTokens: [],
};

let storeLoadedFromDisk = false;

function loadStore(): AccountStoreData {
  if (!storeLoadedFromDisk) {
    storeLoadedFromDisk = true;
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ STORE_FILE_PATH)) {
        const raw = fs.readFileSync(
          /*turbopackIgnore: true*/ STORE_FILE_PATH,
          'utf8',
        );
        const parsed = JSON.parse(raw) as Partial<AccountStoreData>;
        if (Array.isArray(parsed.users)) {
          inMemoryStore.users = parsed.users.map((u) => ({
            ...u,
            contactMethod: u.contactMethod || u.contactType || 'phone',
          }));
        }
        if (Array.isArray(parsed.resetTokens)) {
          inMemoryStore.resetTokens = parsed.resetTokens;
        }
      }
    } catch {
      // Ignore file read errors and keep in-memory store
    }
  }
  return inMemoryStore;
}

function persistStore(): void {
  try {
    fs.writeFileSync(
      /*turbopackIgnore: true*/ STORE_FILE_PATH,
      JSON.stringify(inMemoryStore, null, 2),
      { mode: 0o600 },
    );
  } catch {
    // Ephemeral environments without /tmp write access still keep inMemoryStore
  }
}

export function normalizeContactIdentifier(raw: string): {
  normalized: string;
  contactType: 'email' | 'phone';
} {
  const trimmed = (raw || '').trim();
  if (trimmed.includes('@')) {
    return {
      normalized: trimmed.toLowerCase(),
      contactType: 'email',
    };
  }
  const digits = trimmed.replace(/[\s()-]/g, '');
  return {
    normalized: digits,
    contactType: 'phone',
  };
}

export function normalizeContact(raw: string): string {
  return normalizeContactIdentifier(raw).normalized;
}

const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty123',
  'qwertyuiop',
  'admin123',
  'farmer123',
  'welcome123',
  'ctrlagri123',
  'iloveyou',
  'letmein123',
]);

export interface PasswordValidationResult {
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too Short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  checks: {
    minLength: boolean;
    hasLetter: boolean;
    hasNumber: boolean;
    hasUpperOrSymbol: boolean;
    notCommon: boolean;
  };
  error?: string;
  message: string;
}

export function validatePasswordStrength(
  password: string,
): PasswordValidationResult {
  const minLength = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasUpperOrSymbol =
    (/[a-z]/.test(password) && /[A-Z]/.test(password)) ||
    /[^a-zA-Z0-9]/.test(password);
  const notCommon = !COMMON_WEAK_PASSWORDS.has(password.trim().toLowerCase());

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (password.length >= 1) score = 1;
  if (minLength && hasLetter && notCommon) score = 2;
  if (minLength && hasLetter && hasNumber && notCommon) score = 3;
  if (
    minLength &&
    hasLetter &&
    hasNumber &&
    hasUpperOrSymbol &&
    notCommon &&
    password.length >= 10
  ) {
    score = 4;
  }

  const labels: Record<0 | 1 | 2 | 3 | 4, PasswordValidationResult['label']> = {
    0: 'Too Short',
    1: 'Weak',
    2: 'Fair',
    3: 'Good',
    4: 'Strong',
  };

  if (!minLength) {
    const msg = 'Password must be at least 8 characters long.';
    return {
      valid: false,
      score,
      label: labels[score],
      checks: { minLength, hasLetter, hasNumber, hasUpperOrSymbol, notCommon },
      error: msg,
      message: msg,
    };
  }
  if (!notCommon) {
    const msg =
      'This password is too common. Please choose a more unique password.';
    return {
      valid: false,
      score: 1,
      label: 'Weak',
      checks: { minLength, hasLetter, hasNumber, hasUpperOrSymbol, notCommon },
      error: msg,
      message: msg,
    };
  }
  if (!hasLetter || !hasNumber) {
    const msg = 'Password must include at least one letter and one number.';
    return {
      valid: false,
      score,
      label: labels[score],
      checks: { minLength, hasLetter, hasNumber, hasUpperOrSymbol, notCommon },
      error: msg,
      message: msg,
    };
  }

  return {
    valid: true,
    score,
    label: labels[score],
    checks: { minLength, hasLetter, hasNumber, hasUpperOrSymbol, notCommon },
    message: 'Password meets security requirements.',
  };
}

export function hashResetToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function findAccountByContact(
  contactInput: string,
): StoredUserAccount | null {
  const store = loadStore();
  const { normalized } = normalizeContactIdentifier(contactInput);
  return (
    store.users.find((u) => u.contactValue.toLowerCase() === normalized) ?? null
  );
}

export function findAccountById(userId: string): StoredUserAccount | null {
  const store = loadStore();
  return store.users.find((u) => u.id === userId) ?? null;
}

export function findAccountByIdOrContact(
  userId?: string,
  contactInput?: string,
): StoredUserAccount | null {
  if (userId) {
    const byId = findAccountById(userId);
    if (byId) return byId;
  }
  if (contactInput) {
    return findAccountByContact(contactInput);
  }
  return null;
}

export function inferAccountRole(
  normalizedContact: string,
  explicitRole?: WorkspaceRole,
): WorkspaceRole {
  if (explicitRole) return explicitRole;
  const lower = normalizedContact.toLowerCase();
  if (lower === 'sangmeshathani6@gmail.com' || lower.startsWith('admin@')) {
    return 'admin';
  }
  if (lower.startsWith('expert@') || lower.startsWith('agronomist@')) {
    return 'expert';
  }
  return 'farmer';
}

export function registerAccountInStore(input: {
  id?: string;
  name: string;
  contactMethod?: 'email' | 'phone';
  contactValue: string;
  password: string;
  village?: string;
  district?: string;
  state?: string;
  preferredLanguage?: string;
  role?: WorkspaceRole;
}):
  | { ok: true; account: StoredUserAccount }
  | { ok: false; error: string; status: number } {
  const store = loadStore();
  const { normalized, contactType } = normalizeContactIdentifier(
    input.contactValue,
  );

  if (!normalized || normalized.length < 3) {
    return {
      ok: false,
      error: 'Please enter a valid email address or 10-digit phone number.',
      status: 400,
    };
  }

  const existing = store.users.find(
    (u) => u.contactValue.toLowerCase() === normalized,
  );
  if (existing) {
    return {
      ok: false,
      error:
        'An account with this email or phone number already exists. Please sign in instead.',
      status: 409,
    };
  }

  const strength = validatePasswordStrength(input.password);
  if (!strength.valid) {
    return {
      ok: false,
      error:
        strength.error ??
        'Password must be at least 8 characters and include letters and numbers.',
      status: 400,
    };
  }

  const nowIso = new Date().toISOString();
  const role = inferAccountRole(normalized, input.role);
  const resolvedContactMethod = input.contactMethod || contactType;
  const account: StoredUserAccount = {
    id: input.id || `usr_${randomBytes(10).toString('hex')}`,
    name: input.name.trim(),
    contactType: resolvedContactMethod,
    contactMethod: resolvedContactMethod,
    contactValue: normalized,
    passwordHash: hashPassword(input.password),
    role,
    village: (input.village ?? 'Field Village').trim() || 'Field Village',
    district: (input.district ?? 'Karnataka').trim() || 'Karnataka',
    state: (input.state ?? 'Karnataka').trim() || 'Karnataka',
    preferredLanguage: input.preferredLanguage ?? 'en',
    createdAt: nowIso,
    updatedAt: nowIso,
    passwordChangedAt: nowIso,
    lastLoginAt: nowIso,
  };

  store.users.push(account);
  persistStore();

  return { ok: true, account };
}

export function authenticateAccountInStore(
  contactInput: string,
  passwordInput: string,
):
  | { ok: true; account: StoredUserAccount }
  | { ok: false; error: string; status: number } {
  const account = findAccountByContact(contactInput);
  if (!account) {
    verifyPassword(
      passwordInput,
      '00000000000000000000000000000000:00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
    );
    return {
      ok: false,
      error: 'Incorrect email or password. Please try again.',
      status: 401,
    };
  }

  if (!verifyPassword(passwordInput, account.passwordHash)) {
    return {
      ok: false,
      error: 'Incorrect email or password. Please try again.',
      status: 401,
    };
  }

  account.lastLoginAt = new Date().toISOString();
  persistStore();
  return { ok: true, account };
}

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes

export function createPasswordResetToken(contactInput: string): {
  accountFound: boolean;
  rawToken?: string;
  expiresAtIso?: string;
  accountName?: string;
  account?: StoredUserAccount;
} {
  const store = loadStore();
  const account = findAccountByContact(contactInput);
  if (!account) {
    return { accountFound: false };
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  for (const t of store.resetTokens) {
    if (t.userId === account.id && !t.usedAt) {
      t.usedAt = nowIso;
    }
  }

  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const expiresAtMs = nowMs + RESET_TOKEN_TTL_MS;

  store.resetTokens.push({
    id: `rst_${randomBytes(8).toString('hex')}`,
    userId: account.id,
    contactValue: account.contactValue,
    tokenHash,
    expiresAtMs,
    createdAt: nowIso,
  });

  persistStore();

  return {
    accountFound: true,
    rawToken,
    expiresAtIso: new Date(expiresAtMs).toISOString(),
    accountName: account.name,
    account,
  };
}

export function verifyResetTokenStatus(rawToken: string): {
  valid: boolean;
  reason?: 'invalid' | 'expired' | 'used';
  maskedContact?: string;
} {
  if (!rawToken || rawToken.trim().length < 32) {
    return { valid: false, reason: 'invalid' };
  }
  const store = loadStore();
  const candidateHash = hashResetToken(rawToken.trim());
  const candidateBuf = Buffer.from(candidateHash, 'hex');

  const record = store.resetTokens.find((t) => {
    const storedBuf = Buffer.from(t.tokenHash, 'hex');
    return (
      storedBuf.length === candidateBuf.length &&
      timingSafeEqual(storedBuf, candidateBuf)
    );
  });

  if (!record) {
    return { valid: false, reason: 'invalid' };
  }
  if (record.usedAt) {
    return { valid: false, reason: 'used' };
  }
  if (Date.now() > record.expiresAtMs) {
    return { valid: false, reason: 'expired' };
  }

  const c = record.contactValue;
  const maskedContact = c.includes('@')
    ? `${c.slice(0, 2)}***@${c.split('@')[1]}`
    : `${c.slice(0, 2)}******${c.slice(-2)}`;

  return { valid: true, maskedContact };
}

export function consumePasswordResetToken(
  rawToken: string,
  newPassword: string,
):
  | { ok: true; account: StoredUserAccount }
  | {
      ok: false;
      reason: 'invalid' | 'expired' | 'used' | 'weak_password';
      error: string;
      status: number;
    } {
  if (!rawToken || rawToken.trim().length < 32) {
    return {
      ok: false,
      reason: 'invalid',
      error: 'Invalid or malformed password reset link.',
      status: 400,
    };
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    return {
      ok: false,
      reason: 'weak_password',
      error:
        strength.error ??
        'Password must be at least 8 characters and include letters and numbers.',
      status: 400,
    };
  }

  const store = loadStore();
  const candidateHash = hashResetToken(rawToken.trim());
  const candidateBuf = Buffer.from(candidateHash, 'hex');

  const record = store.resetTokens.find((t) => {
    const storedBuf = Buffer.from(t.tokenHash, 'hex');
    return (
      storedBuf.length === candidateBuf.length &&
      timingSafeEqual(storedBuf, candidateBuf)
    );
  });

  if (!record) {
    return {
      ok: false,
      reason: 'invalid',
      error: 'This password reset link is invalid. Please request a new link.',
      status: 400,
    };
  }
  if (record.usedAt) {
    return {
      ok: false,
      reason: 'used',
      error:
        'This password reset link has already been used. Please request a new link if needed.',
      status: 400,
    };
  }
  if (Date.now() > record.expiresAtMs) {
    return {
      ok: false,
      reason: 'expired',
      error:
        'This password reset link has expired (15-minute limit). Please request a new link.',
      status: 400,
    };
  }

  const account = store.users.find((u) => u.id === record.userId);
  if (!account) {
    return {
      ok: false,
      reason: 'invalid',
      error: 'Account associated with this reset token was not found.',
      status: 404,
    };
  }

  const nowIso = new Date().toISOString();
  record.usedAt = nowIso;
  for (const t of store.resetTokens) {
    if (t.userId === account.id && !t.usedAt) {
      t.usedAt = nowIso;
    }
  }

  account.passwordHash = hashPassword(newPassword);
  account.passwordChangedAt = nowIso;
  account.updatedAt = nowIso;
  persistStore();

  return { ok: true, account };
}

export function changeAccountPassword(input: {
  userId?: string;
  contactValue?: string;
  currentPassword: string;
  newPassword: string;
}):
  | { ok: true; account: StoredUserAccount }
  | { ok: false; error: string; status: number } {
  const account = findAccountByIdOrContact(input.userId, input.contactValue);
  if (!account) {
    return {
      ok: false,
      error: 'Account not found.',
      status: 404,
    };
  }

  if (!verifyPassword(input.currentPassword, account.passwordHash)) {
    return {
      ok: false,
      error: 'Your current password is incorrect.',
      status: 401,
    };
  }

  if (input.currentPassword === input.newPassword) {
    return {
      ok: false,
      error: 'New password must be different from your current password.',
      status: 400,
    };
  }

  const strength = validatePasswordStrength(input.newPassword);
  if (!strength.valid) {
    return {
      ok: false,
      error:
        strength.error ??
        'New password must be at least 8 characters and include letters and numbers.',
      status: 400,
    };
  }

  const nowIso = new Date().toISOString();
  account.passwordHash = hashPassword(input.newPassword);
  account.passwordChangedAt = nowIso;
  account.updatedAt = nowIso;
  persistStore();

  return { ok: true, account };
}

export function updateAccountProfileInStore(
  userId: string,
  updates: Partial<
    Pick<
      StoredUserAccount,
      | 'name'
      | 'contactType'
      | 'contactValue'
      | 'village'
      | 'district'
      | 'state'
      | 'preferredLanguage'
    >
  >,
): StoredUserAccount | null {
  const store = loadStore();
  const account = store.users.find((u) => u.id === userId);
  if (!account) return null;

  if (updates.name) account.name = updates.name.trim();
  if (updates.contactValue) {
    const { normalized, contactType } = normalizeContactIdentifier(
      updates.contactValue,
    );
    account.contactValue = normalized;
    account.contactType = updates.contactType ?? contactType;
    account.contactMethod = account.contactType;
  }
  if (updates.village) account.village = updates.village.trim();
  if (updates.district) account.district = updates.district.trim();
  if (updates.state) account.state = updates.state.trim();
  if (updates.preferredLanguage) {
    account.preferredLanguage = updates.preferredLanguage;
  }
  account.updatedAt = new Date().toISOString();
  persistStore();
  return account;
}

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();

export function checkAuthRateLimit(
  bucketKey: string,
  maxAttempts: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number; retryAfterSec: number } {
  const now = Date.now();
  const existing = rateBuckets.get(bucketKey) ?? { timestamps: [] };
  const active = existing.timestamps.filter((t) => now - t < windowMs);

  if (active.length >= maxAttempts) {
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowMs - (now - oldest)) / 1000),
    );
    rateBuckets.set(bucketKey, { timestamps: active });
    return {
      allowed: false,
      retryAfterSeconds,
      retryAfterSec: retryAfterSeconds,
    };
  }

  active.push(now);
  rateBuckets.set(bucketKey, { timestamps: active });
  return { allowed: true, retryAfterSeconds: 0, retryAfterSec: 0 };
}

export function resetAuthRateLimit(bucketKey: string): void {
  rateBuckets.delete(bucketKey);
}

export function clearAllAuthRateLimits(): void {
  rateBuckets.clear();
}

export function resetAuthRateLimitForTests(): void {
  rateBuckets.clear();
}

export function clearAccountStoreForTests(): void {
  const store = loadStore();
  store.users = [];
  store.resetTokens = [];
  rateBuckets.clear();
  persistStore();
}
