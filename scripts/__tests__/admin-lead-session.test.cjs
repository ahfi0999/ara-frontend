/** @jest-environment node */
jest.mock('server-only', () => ({}), { virtual: true });
jest.mock('@auth0/nextjs-auth0', () => ({ getSession: jest.fn(), getAccessToken: jest.fn() }));
jest.mock('../../lib/logger', () => ({ __esModule: true, default: { error: jest.fn() } }));
const { getSession, getAccessToken } = require('@auth0/nextjs-auth0');
const {
  readBetaServerSession,
} = require('../../features/lead-management/lib/beta-session.server.ts');
const token = (permissions) =>
  `header.${Buffer.from(JSON.stringify({ permissions })).toString('base64url')}.signature`;
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn(() => {
    throw new Error('Login must not fetch a loopback URL');
  });
  getSession.mockResolvedValue({
    user: { sub: 'auth0|admin', email: 'admin@example.test', email_verified: true, name: 'Admin' },
  });
  getAccessToken.mockResolvedValue({ accessToken: token(['admin:dashboards']) });
});
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled();
});

test('valid admin is checked directly through Auth0 with no self-HTTP request', async () => {
  expect(await readBetaServerSession()).toEqual({
    status: 200,
    session: {
      access: 'beta-admin',
      user: { sub: 'auth0|admin', email: 'admin@example.test', emailVerified: true, name: 'Admin' },
    },
  });
  expect(getSession).toHaveBeenCalledWith();
  expect(getAccessToken).toHaveBeenCalledWith();
});
test('absent encrypted session requires login before reading tokens', async () => {
  getSession.mockResolvedValue(null);
  expect(await readBetaServerSession()).toEqual({ status: 401 });
  expect(getAccessToken).not.toHaveBeenCalled();
});
test('a signed-in trainee cannot open Lead Management', async () => {
  getAccessToken.mockResolvedValue({ accessToken: token(['read:my-training']) });
  expect(await readBetaServerSession()).toEqual({ status: 403 });
});
test.each([
  'ERR_EXPIRED_ACCESS_TOKEN',
  'ERR_MISSING_SESSION',
  'ERR_MISSING_ACCESS_TOKEN',
  'ERR_MISSING_REFRESH_TOKEN',
])('%s requires login', async (code) => {
  getAccessToken.mockRejectedValue({ code });
  expect(await readBetaServerSession()).toEqual({ status: 401 });
});
test('provider failure is not mislabeled as missing admin permissions', async () => {
  getAccessToken.mockRejectedValue(new Error('provider unavailable'));
  expect(await readBetaServerSession()).toEqual({ status: 503 });
});
test('malformed and missing access tokens fail closed', async () => {
  getAccessToken.mockResolvedValue({ accessToken: 'malformed' });
  expect(await readBetaServerSession()).toEqual({ status: 401 });
  getAccessToken.mockResolvedValue({});
  expect(await readBetaServerSession()).toEqual({ status: 401 });
});
