import type { NextApiRequest, NextApiResponse } from 'next';
import {
  apiOrigin,
  authApi,
  endSession,
  getAccessToken,
  getSession,
  safeReturnTo,
  startSession,
  visitorHeaders,
  type User,
} from '../../../lib/auth/server';
import { backendWithToken } from '../../../lib/backend';
import { getTokenPayload } from '../../../lib/auth-utils';
import { getPortalHome } from '../../../lib/access/access-policy';

/**
 * Sign-in routes:
 *   GET  /api/auth/login            renew a live session and go back, or open the sign-in page
 *   POST /api/auth/login            { email, password, returnTo }
 *   GET|POST /api/auth/logout
 *   GET  /api/auth/me               the signed-in profile (204 when signed out)
 *   GET  /api/auth/update-session   the same, after renewing the session
 *   POST /api/auth/password/forgot | password/link-info | password/set | password/change
 *   POST /api/auth/email/verify
 *
 * 2-step login (FastAPI app/two_step.py). When the password is right but a code comes next, the
 * login and password/set answers are { twoStep: 'code' | 'setup', challenge } instead of a session:
 *   POST /api/auth/login/two-step          { challenge, code, returnTo }   finish signing in
 *   POST /api/auth/login/two-step/setup    { challenge }                   QR code for the required setup
 *   POST /api/auth/login/two-step/enable   { challenge, code, returnTo }   finish the setup and sign in
 *   GET  /api/auth/two-step                the signed-in account's 2-step status
 *   POST /api/auth/two-step/setup | enable | backup-codes | disable
 */
const SIGN_IN_STEPS = ['login/two-step', 'login/two-step/enable'];
const ACCOUNT_STEPS = ['two-step/setup', 'two-step/enable', 'two-step/backup-codes', 'two-step/disable'];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store, private');
  const route = ([] as string[]).concat(req.query.auth || []).join('/');
  try {
    if (route === 'login') await (req.method === 'POST' ? login(req, res) : resume(req, res));
    else if (SIGN_IN_STEPS.includes(route)) await signInStep(req, res, route);
    else if (route === 'login/two-step/setup') await relay(req, res, route);
    else if (route === 'two-step' || ACCOUNT_STEPS.includes(route)) await accountStep(req, res, route);
    else if (route === 'logout') {
      await endSession(req, res);
      if (req.method === 'POST') res.status(204).end();
      else res.redirect(302, '/');
    } else if (route === 'me' || route === 'update-session') await profile(req, res, route === 'update-session');
    else if (['password/forgot', 'password/link-info', 'email/verify'].includes(route)) await relay(req, res, route);
    else if (route === 'password/set') await setPassword(req, res);
    else if (route === 'password/change') await changePassword(req, res);
    else res.status(404).json({ error: 'Not found' });
  } catch {
    if (!res.headersSent) res.status(503).json({ error: 'The sign-in service is not reachable. Try again shortly.' });
  }
}

const homeFor = (accessToken: string) => getPortalHome(getTokenPayload(accessToken).permissions);

/** Browser form posts from this site only: JSON from our own pages (a cross-site form cannot send JSON). */
function acceptedPost(req: NextApiRequest, res: NextApiResponse): boolean {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return false;
  }
  let sameSite = req.headers['sec-fetch-site'] !== 'cross-site' && Boolean(req.headers['content-type']?.includes('application/json'));
  try {
    if (req.headers.origin) sameSite &&= new URL(req.headers.origin).host === req.headers.host;
  } catch {
    sameSite = false;
  }
  if (!sameSite) res.status(403).json({ error: 'Invalid request origin' });
  return sameSite;
}

function errorText(status: number, data: { detail?: unknown }): string {
  if (typeof data?.detail === 'string') return data.detail;
  if (status === 422) return 'Check the details you entered and try again.';
  if (status === 429) return 'Too many attempts. Try again in a few minutes.';
  return 'The sign-in service is not reachable. Try again shortly.';
}

/** First thing after any sign-in: trainees get their LMS profile row. */
async function afterSignIn(accessToken: string, user: User) {
  if (homeFor(accessToken) !== '/dashboard') return;
  try {
    await backendWithToken<void>(accessToken, '/api/lms/trainee/identity', {
      name: user.name || user.email || 'Trainee',
      email: user.email || '',
    });
  } catch {
    console.error('Trainee profile sync after sign-in failed');
  }
}

async function login(req: NextApiRequest, res: NextApiResponse) {
  if (!acceptedPost(req, res)) return;
  const { email, password, returnTo } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ error: 'Enter your email and password.' });
  }
  const response = await authApi('login', { email: email.trim(), password }, visitorHeaders(req));
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return res.status(response.status >= 500 ? 503 : response.status).json({ error: errorText(response.status, data) });
  if (data.twoStep) return res.status(200).json({ twoStep: data.twoStep, challenge: data.challenge });
  const session = startSession(req, res, data);
  await afterSignIn(session.accessToken, session.user);
  return res.status(200).json({ ok: true, redirectTo: safeReturnTo(returnTo) || homeFor(session.accessToken) });
}

/** The code after the password (or the required setup): this is where the session starts. */
async function signInStep(req: NextApiRequest, res: NextApiResponse, path: string) {
  if (!acceptedPost(req, res)) return;
  const { challenge, code, returnTo } = req.body || {};
  if (typeof challenge !== 'string' || typeof code !== 'string') {
    return res.status(400).json({ error: 'Enter the code from your authenticator app.' });
  }
  const response = await authApi(path, { challenge, code }, visitorHeaders(req));
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return res.status(response.status >= 500 ? 503 : response.status).json({ error: errorText(response.status, data) });
  const session = startSession(req, res, data);
  await afterSignIn(session.accessToken, session.user);
  return res.status(200).json({
    ok: true,
    redirectTo: safeReturnTo(returnTo) || homeFor(session.accessToken),
    backupCodes: Array.isArray(data.backupCodes) ? data.backupCodes : undefined,
    backupCodesLeft: typeof data.backupCodesLeft === 'number' ? data.backupCodesLeft : undefined,
  });
}

/** 2-step login settings of the signed-in account. */
async function accountStep(req: NextApiRequest, res: NextApiResponse, path: string) {
  if (path !== 'two-step' && !acceptedPost(req, res)) return;
  let accessToken: string;
  try {
    ({ accessToken } = await getAccessToken(req, res));
  } catch {
    return res.status(401).json({ error: 'Sign in again to change your 2-step login.' });
  }
  const headers = { Authorization: `Bearer ${accessToken}` };
  const response =
    path === 'two-step'
      ? await fetch(`${apiOrigin()}/api/auth/two-step`, { headers, cache: 'no-store', signal: AbortSignal.timeout(20000) })
      : await authApi(path, req.body || {}, headers);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return res.status(response.status >= 500 ? 503 : response.status).json({ error: errorText(response.status, data) });
  return res.status(200).json(data);
}

/** Links and pages send people here when their access token ran out: renew quietly if the session is alive. */
async function resume(req: NextApiRequest, res: NextApiResponse) {
  const returnTo = safeReturnTo(req.query.returnTo);
  if (await getSession(req, res)) {
    try {
      const { accessToken } = await getAccessToken(req, res, { refresh: true });
      return res.redirect(302, returnTo || homeFor(accessToken));
    } catch {
      /* the session has ended: sign in again */
    }
  }
  const query = new URLSearchParams();
  if (returnTo) query.set('returnTo', returnTo);
  if (typeof req.query.login_hint === 'string') query.set('email', req.query.login_hint.slice(0, 254));
  const search = query.toString();
  return res.redirect(302, '/' + (search ? `?${search}` : ''));
}

async function profile(req: NextApiRequest, res: NextApiResponse, renew: boolean) {
  if (!(await getSession(req, res))) return res.status(204).end();
  if (renew) {
    try {
      await getAccessToken(req, res, { refresh: true });
    } catch {
      return res.status(204).end();
    }
  }
  const session = await getSession(req, res);
  return session ? res.status(200).json(session.user) : res.status(204).end();
}

async function relay(req: NextApiRequest, res: NextApiResponse, path: string) {
  if (!acceptedPost(req, res)) return;
  const response = await authApi(path, req.body || {}, visitorHeaders(req));
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return res.status(response.status >= 500 ? 503 : response.status).json({ error: errorText(response.status, data) });
  return res.status(response.status).json(data);
}

async function setPassword(req: NextApiRequest, res: NextApiResponse) {
  if (!acceptedPost(req, res)) return;
  const response = await authApi('password/set', req.body || {}, visitorHeaders(req));
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return res.status(response.status >= 500 ? 503 : response.status).json({ error: errorText(response.status, data) });
  // The password is saved either way; with 2-step login on (or required) the code comes next.
  if (data.twoStep) return res.status(200).json({ twoStep: data.twoStep, challenge: data.challenge });
  const session = startSession(req, res, data);
  await afterSignIn(session.accessToken, session.user);
  return res.status(200).json({ ok: true, redirectTo: homeFor(session.accessToken) });
}

async function changePassword(req: NextApiRequest, res: NextApiResponse) {
  if (!acceptedPost(req, res)) return;
  let accessToken: string;
  try {
    ({ accessToken } = await getAccessToken(req, res));
  } catch {
    return res.status(401).json({ error: 'Sign in again to change your password.' });
  }
  const response = await authApi('password/change', req.body || {}, { Authorization: `Bearer ${accessToken}` });
  if (response.status === 204) return res.status(204).end();
  const data = await response.json().catch(() => ({}));
  return res.status(response.status >= 500 ? 503 : response.status).json({ error: errorText(response.status, data) });
}
