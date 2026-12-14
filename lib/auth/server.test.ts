/** @jest-environment node */
import {
  getAccessToken,
  getSession,
  safeReturnTo,
  seal,
  unseal,
  visitorHeaders,
  withApiAuthRequired,
  withPageAuthRequired,
  type Session,
} from './server';

process.env.AUTH_SESSION_SECRET = 'test-secret-test-secret-test-secret-123';

const user = { sub: 'local|1', email: 'learner@example.com', name: 'Learner', picture: null, email_verified: true };
const now = () => Math.floor(Date.now() / 1000);
const session = (changes: Partial<Session> = {}): Session => ({
  user, accessToken: 'access-1', accessTokenExpiresAt: now() + 600, sessionToken: 'session-token-session-token', ...changes,
});

function nodeReq(value?: Session) {
  return { headers: { cookie: value ? `other=1; fs_session=${encodeURIComponent(seal(value))}` : 'other=1' } } as any;
}
function nodeRes() {
  const headers: Record<string, any> = {};
  return {
    headers,
    headersSent: false,
    getHeader: (name: string) => headers[name.toLowerCase()],
    setHeader: (name: string, value: any) => { headers[name.toLowerCase()] = value; },
  } as any;
}
const cookieOf = (res: any) => ([] as string[]).concat(res.headers['set-cookie'] || []).find(c => c.startsWith('fs_session='));

afterEach(() => jest.restoreAllMocks());

test('the session cookie round-trips and cannot be read or changed by the browser', () => {
  const value = seal(session());
  expect(value).not.toContain('learner@example.com');
  expect(unseal(value)?.user.sub).toBe('local|1');
  const tampered = value.slice(0, -4) + (value.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  expect(unseal(tampered)).toBeNull();
  expect(unseal('not-a-cookie')).toBeNull();
});

test('getSession reads the cookie; no cookie means signed out', async () => {
  expect((await getSession(nodeReq(session())))?.user.email).toBe('learner@example.com');
  expect(await getSession(nodeReq())).toBeNull();
});

test('a fresh access token is used as is', async () => {
  const fetchMock = (global.fetch = jest.fn());
  expect(await getAccessToken(nodeReq(session()), nodeRes())).toEqual({ accessToken: 'access-1' });
  expect(fetchMock).not.toHaveBeenCalled();
});

test('an expiring access token is renewed and the cookie rewritten', async () => {
  const fetchMock = (global.fetch = jest.fn()).mockResolvedValue({
    ok: true, status: 200, json: async () => ({ accessToken: 'access-2', expiresIn: 900, user: { ...user, name: 'Renamed' } }),
  } as any);
  const req = nodeReq(session({ accessTokenExpiresAt: now() + 10 }));
  const res = nodeRes();
  expect(await getAccessToken(req, res)).toEqual({ accessToken: 'access-2' });
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/api\/auth\/refresh$/),
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ sessionToken: 'session-token-session-token' }) }));
  const cookie = cookieOf(res)!;
  expect(cookie).toMatch(/HttpOnly/);
  expect(cookie).toMatch(/SameSite=Lax/);
  const saved = unseal(decodeURIComponent(cookie.split(';')[0].slice('fs_session='.length)));
  expect(saved?.accessToken).toBe('access-2');
  expect(saved?.user.name).toBe('Renamed');
  // Later helpers in the same request see the renewed session without another call.
  expect(await getAccessToken(req, res)).toEqual({ accessToken: 'access-2' });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('an ended session clears the cookie and reports ERR_EXPIRED_ACCESS_TOKEN', async () => {
  (global.fetch = jest.fn()).mockResolvedValue({ ok: false, status: 401, json: async () => ({}) } as any);
  const req = nodeReq(session({ accessTokenExpiresAt: now() - 5 }));
  const res = nodeRes();
  await expect(getAccessToken(req, res)).rejects.toMatchObject({ code: 'ERR_EXPIRED_ACCESS_TOKEN' });
  expect(cookieOf(res)).toMatch(/Max-Age=0/);
  expect(await getSession(req)).toBeNull();
});

test('no session at all reports ERR_MISSING_SESSION', async () => {
  await expect(getAccessToken(nodeReq(), nodeRes())).rejects.toMatchObject({ code: 'ERR_MISSING_SESSION' });
});

test('return addresses stay on this site', () => {
  expect(safeReturnTo('/my-training?tab=2')).toBe('/my-training?tab=2');
  expect(safeReturnTo('https://evil.example')).toBeNull();
  expect(safeReturnTo('//evil.example')).toBeNull();
  expect(safeReturnTo('/\\evil.example')).toBeNull();
  expect(safeReturnTo(undefined)).toBeNull();
});

test('protected pages send signed-out visitors to sign in and come back', async () => {
  const page = withPageAuthRequired({ getServerSideProps: async () => ({ props: { secret: 1 } }) });
  expect(await page({ req: nodeReq(), res: nodeRes(), resolvedUrl: '/my-training' } as any)).toEqual({
    redirect: { destination: '/?returnTo=%2Fmy-training', permanent: false },
  });
});

test('protected pages receive their props plus the signed-in user', async () => {
  const page = withPageAuthRequired({ getServerSideProps: async () => ({ props: { secret: 1 } }) });
  expect(await page({ req: nodeReq(session()), res: nodeRes(), resolvedUrl: '/' } as any)).toEqual({
    props: { secret: 1, user },
  });
});

test('API routes answer 401 without a session', async () => {
  const handler = jest.fn();
  const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  await withApiAuthRequired(handler)(nodeReq(), res);
  expect(res.status).toHaveBeenCalledWith(401);
  expect(handler).not.toHaveBeenCalled();
  await withApiAuthRequired(handler)(nodeReq(session()), res);
  expect(handler).toHaveBeenCalled();
});

test('sign-in limits get the address AWS saw, not one the browser made up', () => {
  const req = {
    headers: { 'x-forwarded-for': '203.0.113.77, 198.51.100.7', 'user-agent': 'Browser' },
    socket: { remoteAddress: '127.0.0.1' },
  } as any;
  delete process.env.VISITOR_FORWARD_KEY;
  expect(visitorHeaders(req)).toEqual({
    'X-Visitor-IP': '198.51.100.7',
    'X-Visitor-Agent': 'Browser',
  });
  process.env.VISITOR_FORWARD_KEY = 'shared-key';
  expect(visitorHeaders(req)['X-Visitor-Key']).toBe('shared-key');
  delete process.env.VISITOR_FORWARD_KEY;
  expect(
    visitorHeaders({ headers: {}, socket: { remoteAddress: '127.0.0.1' } } as any)['X-Visitor-IP']
  ).toBe('127.0.0.1');
});

test('on Lambda the address comes from the request context, which the browser cannot set', () => {
  const sent = (context: unknown) =>
    visitorHeaders({
      headers: {
        'x-forwarded-for': '203.0.113.77',
        'x-amzn-request-context': JSON.stringify(context),
      },
    } as any)['X-Visitor-IP'];
  // Off Lambda nothing replaces the header, so it is not trusted.
  expect(sent({ http: { sourceIp: '198.51.100.8' } })).toBe('203.0.113.77');
  process.env.AWS_LAMBDA_FUNCTION_NAME = 'fiona-frontend-test';
  try {
    expect(sent({ http: { sourceIp: '198.51.100.8' } })).toBe('198.51.100.8');
    expect(sent({ identity: { sourceIp: '198.51.100.9' } })).toBe('198.51.100.9');
    expect(sent({})).toBe('203.0.113.77');
  } finally {
    delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  }
});
