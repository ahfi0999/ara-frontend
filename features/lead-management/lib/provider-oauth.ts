import { createHash, timingSafeEqual } from 'node:crypto';
import { getAccessToken } from '../../../lib/auth/server';
import { NextRequest, NextResponse } from 'next/server';
import { betaOrigin } from './beta-session';

const cookiePath = '/admin/lead-management/api/auth';
const digest = (value: string) => createHash('sha256').update(value).digest('hex');

export function matchesOAuthState(state: string, cookie: string | undefined): boolean {
  if (!state || state.length > 8192 || !cookie || !/^[0-9a-f]{64}$/.test(cookie)) return false;
  return timingSafeEqual(Buffer.from(digest(state), 'hex'), Buffer.from(cookie, 'hex'));
}

export function isProviderOAuthPath(path: string): boolean {
  return /^\/auth\/(?:slack|google)\/(?:authorize-url|callback)\/?$/.test(path);
}

/** Browser OAuth boundary only. Provider exchange and persistence live in FastAPI. */
export async function providerOAuthRequest(request: Request, path: string): Promise<Response> {
  if (request.method !== 'GET') return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
  const provider = path.split('/')[2];
  const callback = path.replace(/\/$/, '').endsWith('/callback');
  const cookieName = `fiona_connect_${provider}`;
  const url = new URL(request.url);
  const state = url.searchParams.get('state') || '';
  const cookie = request.headers.get('cookie')?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  const sessionResponse = new NextResponse();
  const finish = (response: NextResponse) => {
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
    sessionResponse.cookies.getAll().forEach(value => response.cookies.set(value));
    if (callback) response.cookies.set(cookieName, '', { path: cookiePath, httpOnly: true, sameSite: 'lax', secure: betaOrigin().startsWith('https:'), maxAge: 0 });
    return response;
  };
  const failure = (message: string, status: number) => {
    if (!callback) return finish(NextResponse.json({ error: message }, { status }));
    const escaped = message.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
    return finish(new NextResponse(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Account connection | ARA Solutions</title></head><body style="font:14px system-ui;color:#17324d;background:#f4faff;padding:8vh 8vw"><main style="max-width:520px;margin:auto;background:white;padding:32px;border:1px solid #d7eaf4;border-radius:16px"><h1 style="font-size:22px">Account connection unsuccessful</h1><p>${escaped}</p><a style="color:#008fc7" href="/admin/lead-management/settings">Return to Lead Management</a></main></body></html>`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  };
  if (callback && !matchesOAuthState(state, cookie)) return failure('This connection expired or was started in another browser. Please start again.', 400);
  if (callback && url.searchParams.has('error')) return failure('Account access was declined. You can start again when ready.', 400);
  const code = url.searchParams.get('code') || '';
  if (callback && (!code || code.length > 8192)) return failure('The provider did not return a valid authorization code.', 400);
  let accessToken: string | undefined;
  try { ({ accessToken } = await getAccessToken(request as NextRequest, sessionResponse)); }
  catch { return failure('Sign in to Beta and start the connection again.', 401); }
  if (!accessToken) return failure('Sign in to Beta and start the connection again.', 401);
  try {
    const upstream = await fetch(`${process.env.FASTAPI_INTERNAL_URL || 'http://127.0.0.1:8000'}/api/lead-management/auth/${provider}/${callback ? 'callback' : 'authorize-url' + url.search}`, {
      method: callback ? 'POST' : 'GET', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: callback ? JSON.stringify({ code, state }) : undefined, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(30000),
    });
    const payload = await upstream.json();
    if (!upstream.ok) return failure(typeof payload.detail === 'string' ? payload.detail : 'The account could not be connected.', upstream.status);
    if (callback) {
      const target = new URL(payload.redirectUrl);
      if (target.origin !== betaOrigin() || !(target.pathname === '/admin/lead-management' || target.pathname.startsWith('/admin/lead-management/'))) return failure('Invalid connection return address.', 502);
      return finish(NextResponse.redirect(target, 302));
    }
    const authorization = new URL(payload.url);
    const expectedOrigin = provider === 'slack' ? 'https://slack.com' : 'https://accounts.google.com';
    const outboundState = authorization.searchParams.get('state');
    if (authorization.origin !== expectedOrigin || !outboundState) return failure('Invalid provider authorization response.', 502);
    const response = finish(NextResponse.json({ url: authorization.toString() }));
    response.cookies.set(cookieName, digest(outboundState), { path: cookiePath, httpOnly: true, sameSite: 'lax', secure: betaOrigin().startsWith('https:'), maxAge: 600 });
    return response;
  } catch { return failure('Account connection is temporarily unavailable. Please try again.', 503); }
}
