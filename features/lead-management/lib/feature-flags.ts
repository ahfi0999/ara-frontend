/** Presentation flag only. Model credentials and execution belong to FastAPI. */
export function isInboxAiAssistEnabled(): boolean {
  return ['true', '1'].includes(process.env.INBOX_AI_ASSIST_ENABLED?.trim().toLowerCase() || '');
}
