
/** Compatibility forwarding only. FastAPI authenticates and executes scheduled jobs. */
export async function nativeJob(request: Request, job: 'dedup' | 'campaigns' | 'gmail'): Promise<Response> {
  try {
    const upstream = await fetch(`${process.env.FASTAPI_INTERNAL_URL || 'http://127.0.0.1:8000'}/api/lead-management/cron/${job}`, {
      method: request.method, headers: { Authorization: request.headers.get('authorization') || '' },
      redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(55000),
    });
    const data = await upstream.json();
    return Response.json(upstream.ok ? data : { ok: false, error: typeof data.detail === 'string' ? data.detail : 'Scheduled job failed' }, { status: upstream.status, headers: { 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ ok: false, error: 'Scheduled job is unavailable' }, { status: 503 }); }
}
