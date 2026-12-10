import { readBetaServerSession } from './beta-session.server';
import { getSession } from '../../../lib/auth/server';
import { cookies } from 'next/headers';
import { getTokenPayload } from '../../../lib/auth-utils';
jest.mock('server-only', () => ({}), { virtual: true });
jest.mock('../../../lib/auth/server', () => ({ getSession: jest.fn() }));
jest.mock('next/headers', () => ({ cookies: jest.fn() }));
jest.mock('next/server', () => ({ NextRequest: class { constructor(public url: string, public init: any) {} }, NextResponse: class {} }));
jest.mock('../../../lib/auth-utils', () => ({ getTokenPayload: jest.fn() }));
const session = getSession as jest.Mock;
beforeEach(() => {
  jest.clearAllMocks();
  (cookies as jest.Mock).mockResolvedValue({ toString: () => 'test-cookie=value' });
  session.mockResolvedValue({ user: { sub: 'qa-user', email: 'qa@example.com' }, accessToken: 'test-token', accessTokenExpiresAt: Math.floor(Date.now()/1000)+3600 });
  (getTokenPayload as jest.Mock).mockReturnValue({ permissions: ['admin:dashboards'] });
});
test('awaits cookies and reads a session through the explicit request API', async () => {
  expect((await readBetaServerSession()).status).toBe(200);
  expect(session.mock.calls[0][0].init.headers.cookie).toBe('test-cookie=value');
  expect(session.mock.calls[0]).toHaveLength(2);
});
test('missing sessions fail closed', async () => {
  session.mockResolvedValue(null);
  expect(await readBetaServerSession()).toEqual({ status: 401 });
});
test('expired sessions require a route that can renew cookies', async () => {
  session.mockResolvedValue({ user: { sub: 'qa-user' }, accessToken: 'test-token', accessTokenExpiresAt: 1 });
  expect(await readBetaServerSession()).toEqual({ status: 401 });
});
test('learner permissions cannot access the leads layout', async () => {
  (getTokenPayload as jest.Mock).mockReturnValue({ permissions: ['read:my-training'] });
  expect(await readBetaServerSession()).toEqual({ status: 403 });
});
test('provider failures expose no session information', async () => {
  session.mockRejectedValue(new Error('provider error'));
  expect(await readBetaServerSession()).toEqual({ status: 503 });
});
