/**
 * Our own sign-in. Server-side only.
 *
 * The session lives in one encrypted, httpOnly cookie (AES-256-GCM with AUTH_SESSION_SECRET):
 * the session token from FastAPI, the current short-lived access token and the user's profile.
 * Browsers can neither read nor change it. When the access token is about to expire,
 * getAccessToken() asks FastAPI for a new one with the session token and rewrites the cookie.
 *
 * Exports getSession, getAccessToken, withPageAuthRequired, withApiAuthRequired and
 * AccessTokenError, for both the pages router (req/res) and the app router
 * (NextRequest/NextResponse).
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  GetServerSideProps,
  GetServerSidePropsContext,
  GetServerSidePropsResult,
  NextApiHandler,
  NextApiRequest,
  NextApiResponse,
} from 'next';

export const SESSION_COOKIE = 'fs_session';
/** The cookie outlives idle sessions; FastAPI decides when a session has really ended. */
const COOKIE_MAX_AGE = 30 * 24 * 60 * 60;
/** Renew the access token this many seconds before it expires. */
const RENEW_EARLY = 60;

export interface User {
  sub: string;
  email: string;
  name: string;
  picture?: string | null;
  email_verified?: boolean;
  nickname?: string;
  [key: string]: unknown;
}

export interface Session {
  user: User;
  accessToken: string;
  /** Seconds since the epoch. */
  accessTokenExpiresAt: number;
  sessionToken: string;
}

export class AccessTokenError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'AccessTokenError';
    this.code = code;
  }
}

type AnyRequest = IncomingMessage | NextApiRequest | Request;
type CookieJar = { set: (name: string, value: string, options: Record<string, unknown>) => unknown };
type AnyResponse = ServerResponse | NextApiResponse | { cookies: CookieJar };

// ---- Cookie encryption --------------------------------------------------------------------------

function key(): Buffer {
  const secret = process.env.AUTH_SESSION_SECRET || '';
  if (secret.length < 32) throw new Error('AUTH_SESSION_SECRET must be set (at least 32 characters)');
  return createHash('sha256').update(secret).digest();
}

export function seal(session: Session): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(session), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

export function unseal(value: string | undefined): Session | null {
  if (!value) return null;
  try {
    const raw = Buffer.from(value, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
    const session = JSON.parse(text) as Session;
    return session?.user?.sub && session.sessionToken && session.accessToken ? session : null;
  } catch {
    return null; // tampered, from another secret, or an old format: treat as signed out
  }
}

// ---- Reading and writing the cookie -------------------------------------------------------------

function cookieHeader(req: AnyRequest): string {
  if (typeof Request !== 'undefined' && req instanceof Request) return req.headers.get('cookie') || '';
  const header = (req as IncomingMessage).headers?.cookie;
  return Array.isArray(header) ? header.join('; ') : header || '';
}

function readCookie(req: AnyRequest, name = SESSION_COOKIE): string | undefined {
  for (const part of cookieHeader(req).split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

function secureCookies(): boolean {
  return (process.env.APP_BASE_URL || '').startsWith('https://') || process.env.NODE_ENV === 'production';
}

function serialize(name: string, value: string, maxAge: number): string {
  return [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
    ...(maxAge === 0 ? ['Expires=Thu, 01 Jan 1970 00:00:00 GMT'] : []),
    ...(secureCookies() ? ['Secure'] : []),
  ].join('; ');
}

function writeCookie(res: AnyResponse | undefined, session: Session | null) {
  if (!res) return;
  const value = session ? seal(session) : '';
  const maxAge = session ? COOKIE_MAX_AGE : 0;
  if ('cookies' in res && res.cookies && typeof (res.cookies as CookieJar).set === 'function') {
    (res.cookies as CookieJar).set(SESSION_COOKIE, value, {
      httpOnly: true, sameSite: 'lax', secure: secureCookies(), path: '/', maxAge,
    });
    return;
  }
  const node = res as ServerResponse;
  if (node.headersSent) return;
  const existing = node.getHeader('Set-Cookie');
  const others = (Array.isArray(existing) ? existing : existing ? [String(existing)] : [])
    .filter(cookie => !cookie.startsWith(SESSION_COOKIE + '='));
  node.setHeader('Set-Cookie', [...others, serialize(SESSION_COOKIE, value, maxAge)]);
}

/** A session renewed earlier in the same request (several helpers may ask for a token). */
const renewed = new WeakMap<object, Session | null>();

function current(req: AnyRequest): Session | null {
  return renewed.has(req) ? renewed.get(req) ?? null : unseal(readCookie(req));
}

// ---- FastAPI calls ------------------------------------------------------------------------------

export function apiOrigin(): string {
  return (process.env.FASTAPI_INTERNAL_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
}

/**
 * The address AWS saw the request come from. On Lambda the web adapter puts the event's request
 * context in this header on every request, replacing any copy the browser sent.
 */
function awsSourceIp(context: string): string {
  if (!process.env.AWS_LAMBDA_FUNCTION_NAME || !context) return '';
  try {
    const parsed = JSON.parse(context);
    return String(parsed?.http?.sourceIp || parsed?.identity?.sourceIp || '');
  } catch {
    return '';
  }
}

/**
 * The visitor's address and browser, passed on so sign-in limits count per person, not per server.
 * The browser can put anything in X-Forwarded-For, and the function URL passes it on unchanged, so
 * on Lambda the address comes from the request context. Elsewhere the last X-Forwarded-For entry
 * (added by the nearest proxy). The shared key tells the API the address is ours.
 */
export function visitorHeaders(req: AnyRequest): Record<string, string> {
  const header = (name: string) =>
    typeof Request !== 'undefined' && req instanceof Request
      ? req.headers.get(name) || ''
      : String((req as IncomingMessage).headers?.[name] || '');
  const forwarded =
    header('x-forwarded-for')
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .pop() || '';
  const socket = (req as IncomingMessage).socket?.remoteAddress || '';
  const address = awsSourceIp(header('x-amzn-request-context')) || forwarded || socket;
  const headers: Record<string, string> = {
    'X-Visitor-IP': address.slice(0, 64),
    'X-Visitor-Agent': header('user-agent').slice(0, 300),
  };
  if (process.env.VISITOR_FORWARD_KEY) headers['X-Visitor-Key'] = process.env.VISITOR_FORWARD_KEY;
  return headers;
}

export async function authApi(path: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(`${apiOrigin()}/api/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  });
}

interface IssuedTokens {
  accessToken: string;
  sessionToken?: string;
  expiresIn: number;
  user: User;
}

/** Save a session FastAPI just issued (sign-in, set password). */
export function startSession(req: AnyRequest, res: AnyResponse, tokens: IssuedTokens & { sessionToken: string }): Session {
  const session: Session = {
    user: tokens.user,
    accessToken: tokens.accessToken,
    accessTokenExpiresAt: Math.floor(Date.now() / 1000) + tokens.expiresIn,
    sessionToken: tokens.sessionToken,
  };
  writeCookie(res, session);
  renewed.set(req, session);
  return session;
}

/** Forget the session in this browser (FastAPI is told separately, see endSession). */
export function clearSession(req: AnyRequest, res: AnyResponse) {
  writeCookie(res, null);
  renewed.set(req, null);
}

export async function endSession(req: AnyRequest, res: AnyResponse) {
  const session = current(req);
  clearSession(req, res);
  if (session) {
    try {
      await authApi('logout', { sessionToken: session.sessionToken });
    } catch {
      /* the cookie is gone either way; the server-side session expires on its own */
    }
  }
}

async function renew(req: AnyRequest, res: AnyResponse | undefined, session: Session): Promise<Session> {
  let response: Response;
  try {
    response = await authApi('refresh', { sessionToken: session.sessionToken });
  } catch {
    throw new AccessTokenError('ERR_REFRESH_UNAVAILABLE', 'The sign-in service is not reachable.');
  }
  if (response.status === 401) {
    writeCookie(res, null);
    renewed.set(req, null);
    throw new AccessTokenError('ERR_EXPIRED_ACCESS_TOKEN', 'Your session has ended. Sign in again.');
  }
  if (!response.ok) throw new AccessTokenError('ERR_REFRESH_UNAVAILABLE', 'The sign-in service is not reachable.');
  const data = (await response.json()) as IssuedTokens;
  const next: Session = {
    ...session,
    user: data.user,
    accessToken: data.accessToken,
    accessTokenExpiresAt: Math.floor(Date.now() / 1000) + data.expiresIn,
  };
  writeCookie(res, next);
  renewed.set(req, next);
  return next;
}

// ---- Session API ----------------------------------------------------------------

export async function getSession(req: AnyRequest, _res?: AnyResponse): Promise<Session | null> {
  return current(req);
}

export async function getAccessToken(
  req: AnyRequest,
  res?: AnyResponse,
  options: { refresh?: boolean } = {}
): Promise<{ accessToken: string }> {
  let session = current(req);
  if (!session) throw new AccessTokenError('ERR_MISSING_SESSION', 'The user does not have a valid session.');
  if (options.refresh || session.accessTokenExpiresAt - RENEW_EARLY <= Date.now() / 1000) {
    session = await renew(req, res, session);
  }
  return { accessToken: session.accessToken };
}

export function withApiAuthRequired(handler: NextApiHandler): NextApiHandler {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    if (!(await getSession(req, res))) {
      return res.status(401).json({
        error: 'not_authenticated',
        description: 'The user does not have an active session or is not authenticated',
      });
    }
    return handler(req, res);
  };
}

/** Same-site path only, so a crafted link cannot send people to another website after sign-in. */
export function safeReturnTo(value: unknown): string | null {
  const path = typeof value === 'string' ? value.trim() : '';
  return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\') && path.length < 2000 ? path : null;
}

export function withPageAuthRequired<P extends Record<string, any> = Record<string, any>>(
  options: { getServerSideProps?: GetServerSideProps<P>; returnTo?: string } = {}
): GetServerSideProps<P & { user: User }> {
  return async (context: GetServerSidePropsContext) => {
    const session = await getSession(context.req, context.res);
    if (!session) {
      const returnTo = safeReturnTo(options.returnTo) || safeReturnTo(context.resolvedUrl) || '/';
      return { redirect: { destination: `/?returnTo=${encodeURIComponent(returnTo)}`, permanent: false } };
    }
    const result: GetServerSidePropsResult<P> = options.getServerSideProps
      ? await options.getServerSideProps(context)
      : { props: {} as P };
    if ('props' in result) {
      const props = await result.props;
      // Pages also receive the signed-in user (from the latest session).
      const user = (current(context.req) || session).user;
      return { ...result, props: { ...props, user } as P & { user: User } };
    }
    return result;
  };
}
