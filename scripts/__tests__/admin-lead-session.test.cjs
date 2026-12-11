/** @jest-environment node */
jest.mock('server-only', () => ({}), { virtual: true });
jest.mock('../../lib/auth/server', () => ({ getSession: jest.fn() }));
jest.mock('next/headers', () => ({ cookies: jest.fn() }));
jest.mock('next/server', () => ({
  NextRequest: class {
    constructor(url, init) {
      this.url = url;
      this.init = init;
    }
  },
  NextResponse: class {},
}));
jest.mock('../../lib/logger', () => ({ __esModule: true, default: { error: jest.fn() } }));
const { getSession } = require('../../lib/auth/server');
const { cookies } = require('next/headers');
const {
  readBetaServerSession,
} = require('../../features/lead-management/lib/beta-session.server.ts');
const token = (permissions) =>
  `header.${Buffer.from(JSON.stringify({ permissions })).toString('base64url')}.signature`;
const inAnHour = () => Math.floor(Date.now() / 1000) + 3600;
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn(() => {
    throw new Error('Login must not fetch a loopback URL');
  });
  cookies.mockResolvedValue({ toString: () => 'lms_session=sealed' });
  getSession.mockResolvedValue({
    user: { sub: 'local|admin', email: 'admin@example.test', email_verified: true, name: 'Admin' },
    accessToken: token(['admin:dashboards']),
    accessTokenExpiresAt: inAnHour(),
  });
});
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled();
});

test('valid admin is read from the encrypted session cookie with no self-HTTP request', async () => {
  expect(await readBetaServerSession()).toEqual({
    status: 200,
    session: {
      access: 'beta-admin',
      user: { sub: 'local|admin', email: 'admin@example.test', emailVerified: true, name: 'Admin' },
    },
  });
  expect(getSession).toHaveBeenCalledTimes(1);
  expect(getSession.mock.calls[0][0].init.headers.cookie).toBe('lms_session=sealed');
});
test('absent session requires login', async () => {
  getSession.mockResolvedValue(null);
  expect(await readBetaServerSession()).toEqual({ status: 401 });
});
test('an expired access token requires a route that can renew the cookie', async () => {
  getSession.mockResolvedValue({
    user: { sub: 'local|admin' },
    accessToken: token(['admin:dashboards']),
    accessTokenExpiresAt: 1,
  });
  expect(await readBetaServerSession()).toEqual({ status: 401 });
});
test('a signed-in trainee cannot open Lead Management', async () => {
  getSession.mockResolvedValue({
    user: { sub: 'local|trainee' },
    accessToken: token(['read:my-training']),
    accessTokenExpiresAt: inAnHour(),
  });
  expect(await readBetaServerSession()).toEqual({ status: 403 });
});
test.each(['ERR_EXPIRED_ACCESS_TOKEN', 'ERR_MISSING_SESSION', 'ERR_MISSING_ACCESS_TOKEN'])(
  '%s requires login',
  async (code) => {
    getSession.mockRejectedValue({ code });
    expect(await readBetaServerSession()).toEqual({ status: 401 });
  }
);
test('a sign-in service failure is not mislabeled as missing admin permissions', async () => {
  getSession.mockRejectedValue(new Error('sign-in service unavailable'));
  expect(await readBetaServerSession()).toEqual({ status: 503 });
});
test('malformed and missing access tokens fail closed', async () => {
  getSession.mockResolvedValue({ user: { sub: 'local|admin' }, accessToken: 'malformed', accessTokenExpiresAt: inAnHour() });
  expect(await readBetaServerSession()).toEqual({ status: 401 });
  getSession.mockResolvedValue({ user: { sub: 'local|admin' }, accessTokenExpiresAt: inAnHour() });
  expect(await readBetaServerSession()).toEqual({ status: 401 });
});
