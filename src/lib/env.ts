/**
 * Server-only environment configuration helper.
 * Never import this file from Client Components ('use client').
 */
export function getServerServiceStatus() {
  return {
    database: process.env.DATABASE_URL ? 'configured' : 'stubbed',
    objectStorage:
      process.env.STORAGE_BUCKET && process.env.STORAGE_ACCESS_KEY_ID
        ? 'configured'
        : 'stubbed',
    weatherApi: 'configured',
    aiAnalysis:
      process.env.GEMINI_API_KEY || process.env.AI_SERVICE_API_KEY
        ? 'configured'
        : 'demo-fallback',
  } as const;
}
