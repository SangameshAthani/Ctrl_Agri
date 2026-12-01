const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'secret',
  'token',
  'apikey',
  'authorization',
  'cookie',
  'accesskey',
  'secretaccesskey',
]);

function redactValue(key: string, value: unknown): unknown {
  if (SENSITIVE_KEYS.has(key.toLowerCase())) {
    return '[REDACTED]';
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return redactObject(value as Record<string, unknown>);
  }
  return value;
}

export function redactObject(
  input: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input)) {
    out[key] = redactValue(key, val);
  }
  return out;
}

export function logApiRequest(params: {
  method: string;
  path: string;
  status: number;
  userId?: string | null;
  durationMs?: number;
  meta?: Record<string, unknown>;
}) {
  const payload = {
    level: params.status >= 500 ? 'error' : 'info',
    timestamp: new Date().toISOString(),
    method: params.method,
    path: params.path,
    status: params.status,
    userId: params.userId ?? 'anonymous',
    durationMs: params.durationMs,
    ...(params.meta ? { meta: redactObject(params.meta) } : {}),
  };
  console.info(JSON.stringify(payload));
}

export function logApiError(params: {
  method: string;
  path: string;
  error: unknown;
  userId?: string | null;
}) {
  const message =
    params.error instanceof Error ? params.error.message : 'Unknown error';
  console.error(
    JSON.stringify({
      level: 'error',
      timestamp: new Date().toISOString(),
      method: params.method,
      path: params.path,
      userId: params.userId ?? 'anonymous',
      message,
    }),
  );
}
