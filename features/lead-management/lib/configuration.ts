/** Database credentials belong exclusively to FastAPI. */
export function isWorkspaceConfigured(): boolean {
  const value = process.env.FASTAPI_INTERNAL_URL || 'http://127.0.0.1:8000';
  try { return ['http:', 'https:'].includes(new URL(value).protocol); }
  catch { return false; }
}
