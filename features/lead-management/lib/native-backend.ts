import { getAccessToken } from '../../../lib/auth/server';
import { NextRequest, NextResponse } from 'next/server';
import { isAllowedMutation } from './beta-session';

/** Only verified native replacements go through this bridge. Other CRM routes keep their existing handler. */
export function isNativeLeadPath(path: string, method = 'GET'): boolean {
  if (method === 'GET' && /^\/(?:dashboard-alerts|lms-attendance)\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/health\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/agents\/(?:runs|recent|catalog|forecast\/latest|[^/]+\/runs|fiona\/sessions(?:\/[0-9a-fA-F-]{36})?)\/?$/.test(path)) return true;
  if (['PATCH', 'DELETE'].includes(method) && /^\/agents\/fiona\/sessions\/[0-9a-fA-F-]{36}\/?$/.test(path)) return true;
  if (method === 'PATCH' && /^\/agents\/[^/]+\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/agents\/(?:scoring\/(?:score-all|score\/[^/]+)|nba\/suggest\/[^/]+|outreach\/draft\/[^/]+|forecast\/run|fiona\/ask)\/?$/.test(path)) return true;
  if (['GET', 'POST'].includes(method) && /^\/webhooks\/exotel\/(?:status|inbound)\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/gmail\/send\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/(?:leads\/intake|website-chat\/(?:poll|send))\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/webhooks\/twilio\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/twilio\/(?:send|conversations\/[0-9a-fA-F-]{36}\/messages)\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/media\/(?:proxy|fetch)\/[0-9a-fA-F-]{36}\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/media\/upload-token\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/media\/upload-path\/?$/.test(path)) return true;
  if (/^\/media\/(?:folders|assets)(?:\/[0-9a-fA-F-]{36})?\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/exotel\/call\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/twilio\/(?:inbound-events|conversations(?:\/(?:counts|[0-9a-fA-F-]{36}))?)\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/twilio\/conversations\/[0-9a-fA-F-]{36}\/(?:read|notes|calls|assign|promote-to-lead|ai-draft)\/?$/.test(path)) return true;
  if (/^\/campaigns(?:\/(?:audience-fields|preview|triggers(?:\/(?:list|[0-9a-fA-F-]{36}))?|[0-9a-fA-F-]{36}(?:\/(?:schedule|pause|resume|cancel|recipients))?))?\/?$/.test(path)) return true;
  if (/^\/parties\/(?:duplicates(?:\/(?:scan|[0-9a-fA-F-]{36}\/dismiss))?|merge)\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/auth\/google\/status\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/auth\/(?:slack|google)\/disconnect\/?$/.test(path)) return true;
  if (/^\/templates(?:\/(?:sync|HX[0-9a-fA-F]{32}(?:\/submit)?))?\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/(?:leads|pipeline)\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/leads\/?$/.test(path)) return true;
  if (method === 'DELETE' && /^\/leads\/[^/]+\/purge\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/leads\/(?:[^/]+\/)?sync-interakt\/?$/.test(path)) return true;
  if (/^\/integrations\/interakt\/?$/.test(path)) return true;
  if (/^\/integrations\/slack\/(?:rules(?:\/[0-9a-fA-F-]{36}(?:\/test)?)?|deliveries|share-targets(?:\/(?:leads|learners|cases))?|workspace(?:\/test)?|directory(?:\/refresh)?|my-status|my-directory)\/?$/.test(path)) return true;
  if (/^\/share-slack\/(?:workspace-status|my-status|directory)\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/share\/slack\/preview\/(?:leads|learners|cases)\/[^/]+\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/share\/slack\/(?:leads|learners|cases)\/[^/]+\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/leads\/deleted\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/records\/[^/]+\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/batches\/sessions\/?$/.test(path)) return true;
  if (/^\/batches\/(?:board|summary|board-sessions|[0-9a-fA-F-]{36}\/(?:detail|sessions(?:\/materialize)?)|sessions\/[0-9a-fA-F-]{36}(?:\/attendance)?)\/?$/.test(path)) return true;
  if (/^\/tasks(?:\/[0-9a-fA-F-]{36})?\/?$/.test(path)) return true;
  if (/^\/learners(?:\/(?:summary|[0-9a-fA-F-]{36}(?:\/(?:fee|courses|batches)(?:\/[0-9a-fA-F-]{36})?)?))?\/?$/.test(path)) return true;
  if (/^\/enrollments(?:\/[^/]+(?:\/(?:fee|convert|verify-payment))?)?\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/leads\/[^/]+\/(?:enroll|convert)\/?$/.test(path)) return true;
  if (/^\/cases(?:\/[^/]+(?:\/(?:comments|close|reopen))?)?\/?$/.test(path)) return true;
  if (/^\/events(?:\/[0-9a-fA-F-]{36}(?:\/(?:invitees|respond))?)?\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/approvals\/[0-9a-fA-F-]{36}\/decide\/?$/.test(path)) return true;
  if (['PATCH', 'DELETE'].includes(method) && /^\/leads\/[^/]+\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/leads\/(?:bulk|bulk-delete|[^/]+\/restore)\/?$/.test(path)) return true;
  if (method === 'POST' && /^\/leads\/[^/]+\/(?:notes|comms)\/?$/.test(path)) return true;
  if (method === 'PATCH' && /^\/leads\/[^/]+\/notes\/[0-9a-fA-F-]{36}\/?$/.test(path)) return true;
  if (method === 'GET' && /^\/party\/[0-9a-fA-F-]{36}\/consent\/?$/.test(path)) return true;
  if (method === 'PUT' && /^\/party\/[0-9a-fA-F-]{36}\/consent\/[^/]+\/?$/.test(path)) return true;
  return /^\/(?:me(?:\/view-preferences)?|users|catalog|summary|activity|groups|(?:advisors|stacks|courses|programs|cohorts|views|leaves|message-templates)(?:\/[0-9a-fA-F-]{36})?)\/?$/.test(path);
}

export async function nativeLeadRequest(request: Request, path: string): Promise<Response> {
  const publicWebhook = (request.method === 'POST' && /^\/webhooks\/twilio\/?$/.test(path)) ||
    (['GET', 'POST'].includes(request.method) && /^\/webhooks\/exotel\/(?:status|inbound)\/?$/.test(path));
  const publicWebsite = request.method === 'POST' && /^\/(?:leads\/intake|website-chat\/(?:poll|send))\/?$/.test(path);
  if (!publicWebhook && !publicWebsite && !isAllowedMutation(request.method, request.headers.get('origin') || undefined)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 });
  }
  const sessionResponse = new NextResponse();
  let accessToken: string | undefined;
  const publicMedia = request.method === 'GET' && (/^\/media\/fetch\/[0-9a-fA-F-]{36}\/?$/.test(path) || /^\/health\/?$/.test(path));
  try { if (!publicMedia && !publicWebhook && !publicWebsite) {
    ({ accessToken } = await getAccessToken(request as NextRequest, sessionResponse));
  }
  } catch { return NextResponse.json({ error: 'Sign in to Beta' }, { status: 401 }); }
  if (!publicMedia && !publicWebhook && !publicWebsite && !accessToken) return NextResponse.json({ error: 'Sign in to Beta' }, { status: 401 });
  try {
    let body: string | undefined;
    if (!['GET', 'HEAD'].includes(request.method)) {
      const reader = request.body?.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      const bodyLimit = request.method === 'PATCH' && /^\/(?:learners\/[0-9a-fA-F-]{36}|enrollments\/[^/]+)\/fee\/?$/.test(path) ? 28_000_000 : 1024 * 1024;
      if (reader) {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.length;
          if (size > bodyLimit) { await reader.cancel(); return NextResponse.json({ error: 'Request too large' }, { status: 413 }); }
          chunks.push(chunk.value);
        }
      }
      body = Buffer.concat(chunks).toString('utf8');
    }
    const query = new URL(request.url).search;
    const upstream = await fetch(`${process.env.FASTAPI_INTERNAL_URL || 'http://127.0.0.1:8000'}/api/lead-management${path.replace(/\/$/, '')}${query}`, {
      method: request.method, headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        'Content-Type': publicWebhook ? request.headers.get('content-type') || 'application/x-www-form-urlencoded' : 'application/json',
        ...(publicWebhook ? { 'X-Twilio-Signature': request.headers.get('x-twilio-signature') || '' } : {}),
        ...(publicWebsite ? { 'X-Intake-Key': request.headers.get('x-intake-key') || '', 'X-Chat-Token': request.headers.get('x-chat-token') || '' } : {}),
      },
      body, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(path.replace(/\/$/, '') === '/leads/sync-interakt' || path.replace(/\/$/, '') === '/agents/scoring/score-all' ? 1_020_000 : /^\/gmail\/send\/?$/.test(path) ? 270000 : path.startsWith('/agents/') ? 120000 : path.endsWith('/ai-draft') ? 55000 : 30000),
    });
    if (upstream.ok && (publicWebhook || (request.method === 'GET' && /^\/media\/(?:proxy|fetch)\//.test(path)))) {
      const response = new NextResponse(upstream.body, { status: upstream.status });
      ['Content-Type', 'Content-Disposition', 'Cache-Control', 'X-Content-Type-Options', 'Referrer-Policy'].forEach(name => {
        const value = upstream.headers.get(name);
        if (value) response.headers.set(name, value);
      });
      sessionResponse.cookies.getAll().forEach(cookie => response.cookies.set(cookie));
      return response;
    }
    const payload = upstream.status === 204 ? undefined : await upstream.json();
    const response = upstream.status === 204 ? new NextResponse(null, { status: 204 }) : NextResponse.json(
      upstream.ok ? payload : {
        ...(payload.ok === false && Array.isArray(payload.outcomes) ? payload : {}),
        error: typeof payload.detail === 'string' ? payload.detail : typeof payload.error === 'string' ? payload.error : 'Request could not be completed',
        ...(typeof payload.code === 'string' ? { code: payload.code } : {}),
      }, { status: upstream.status });
    response.headers.set('Cache-Control', 'no-store');
    sessionResponse.cookies.getAll().forEach(cookie => response.cookies.set(cookie));
    return response;
  } catch { return NextResponse.json({ error: 'Lead Management is temporarily unavailable' }, { status: 503 }); }
}
