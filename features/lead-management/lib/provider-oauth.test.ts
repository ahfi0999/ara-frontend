/** @jest-environment node */
import { createHash } from 'node:crypto';
import { getAccessToken } from '../../../lib/auth/server';
import { matchesOAuthState, isProviderOAuthPath, providerOAuthRequest } from './provider-oauth';

jest.mock('../../../lib/auth/server', () => ({ getAccessToken: jest.fn() }));
jest.mock('next/server', () => ({ NextResponse: class {
  headers = { set: jest.fn() };
  cookies = { getAll: () => [], set: jest.fn() };
  constructor(public body?: unknown, public init?: { status: number }) {}
  static json(body: unknown, init?: { status: number }) { return new this(body, init); }
  static redirect(url: URL, status: number) { return new this({ location: url.toString() }, { status }); }
} }));
// The requests below use this address; pin it so a developer's .env APP_BASE_URL cannot change the result.
process.env.APP_BASE_URL = 'http://localhost:3001';
const originalFetch = global.fetch;
const cookie = (state: string) => createHash('sha256').update(state).digest('hex');
const request = (suffix: string, value?: string) => ({ method: 'GET', url: 'http://localhost:3001/admin/lead-management/api/auth/slack/' + suffix, headers: { get: (key: string) => key === 'cookie' && value ? 'fiona_connect_slack=' + value : null } } as unknown as Request);
beforeEach(() => { jest.clearAllMocks(); (getAccessToken as jest.Mock).mockResolvedValue({ accessToken: 'fixture' }); });
afterEach(() => { global.fetch = originalFetch; });

test('state cookie binds the callback and is bounded', () => {
  expect(matchesOAuthState('state', cookie('state'))).toBe(true);
  expect(matchesOAuthState('other', cookie('state'))).toBe(false);
  expect(matchesOAuthState('state', undefined)).toBe(false);
  expect(matchesOAuthState('state', 'bad')).toBe(false);
  expect(isProviderOAuthPath('/auth/slack/callback')).toBe(true);
  expect(isProviderOAuthPath('/auth/google/authorize-url')).toBe(true);
  expect(isProviderOAuthPath('/auth/other/callback')).toBe(false);
});
test('invalid callback never obtains a token or reaches FastAPI', async () => {
  global.fetch = jest.fn();
  const response: any = await providerOAuthRequest(request('callback?state=wrong&code=fixture', cookie('state')), '/auth/slack/callback');
  expect(response.init.status).toBe(400);
  expect(global.fetch).not.toHaveBeenCalled();
  expect(getAccessToken).not.toHaveBeenCalled();
  expect(response.cookies.set).toHaveBeenCalledWith('fiona_connect_slack', '', expect.objectContaining({ maxAge: 0 }));
});
test('authorization sets a short-lived HttpOnly cookie without exposing tokens', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ url: 'https://slack.com/oauth/v2/authorize?state=fixture-state' }) });
  const response: any = await providerOAuthRequest(request('authorize-url'), '/auth/slack/authorize-url');
  expect(response.cookies.set).toHaveBeenCalledWith('fiona_connect_slack', cookie('fixture-state'), expect.objectContaining({ httpOnly: true, sameSite: 'lax', maxAge: 600 }));
  expect(JSON.stringify(response.body)).not.toContain('Bearer');
});
test('callback uses a server-side POST, consumes cookie and redirects within Beta', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ redirectUrl: 'http://localhost:3001/admin/lead-management/settings?slackConnected=1' }) });
  const response: any = await providerOAuthRequest(request('callback?state=state&code=fixture-code', cookie('state')), '/auth/slack/callback');
  expect(response.init.status).toBe(302);
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/auth/slack/callback'), expect.objectContaining({ method: 'POST', body: JSON.stringify({ code: 'fixture-code', state: 'state' }) }));
  expect(response.cookies.set).toHaveBeenCalledWith('fiona_connect_slack', '', expect.objectContaining({ maxAge: 0 }));
});
test('provider errors are escaped and cross-origin redirects rejected', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 400, json: async () => ({ detail: '<script>bad</script>' }) });
  const response: any = await providerOAuthRequest(request('callback?state=state&code=fixture', cookie('state')), '/auth/slack/callback');
  expect(response.body).toContain('&lt;script&gt;');
  expect(response.body).not.toContain('<script>');
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ redirectUrl: 'https://evil.test/' }) });
  const redirect: any = await providerOAuthRequest(request('callback?state=state&code=fixture', cookie('state')), '/auth/slack/callback');
  expect(redirect.init.status).toBe(502);
});
