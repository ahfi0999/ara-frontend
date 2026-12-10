/** @jest-environment node */
import { getAccessToken } from '../../../lib/auth/server';
import { isNativeLeadPath, nativeLeadRequest } from './native-backend';

jest.mock('../../../lib/auth/server', () => ({ getAccessToken: jest.fn() }));
jest.mock('next/server', () => ({
  NextResponse: class {
    headers = { set: jest.fn() };
    cookies = { getAll: () => [{ name: 'appSession', value: 'refreshed' }], set: jest.fn() };
    constructor(public body?: unknown, public init?: { status: number }) {}
    static json(body: unknown, init?: { status: number }) { return new this(body, init); }
  },
}));
// The requests below use this address; pin it so a developer's .env APP_BASE_URL cannot change the result.
process.env.APP_BASE_URL = 'http://localhost:3001';
const originalFetch = global.fetch;
beforeEach(() => { jest.clearAllMocks(); (getAccessToken as jest.Mock).mockResolvedValue({ accessToken: 'verified-session-token' }); });
afterEach(() => { global.fetch = originalFetch; });
const request = (method = 'GET', origin?: string) => ({ method, url: 'http://localhost:3001/admin/lead-management/api/users', headers: { get: () => origin || null } } as unknown as Request);

test('only explicitly migrated route families use the native bridge', () => {
  expect(isNativeLeadPath('/dashboard-alerts', 'GET')).toBe(true);
  expect(isNativeLeadPath('/lms-attendance', 'GET')).toBe(true);
  expect(isNativeLeadPath('/dashboard-alerts', 'POST')).toBe(false);
  expect(isNativeLeadPath('/lms-attendance', 'POST')).toBe(false);
  expect(isNativeLeadPath('/gmail/send', 'POST')).toBe(true);
  expect(isNativeLeadPath('/leads/intake', 'POST')).toBe(true);
  expect(isNativeLeadPath('/website-chat/poll', 'POST')).toBe(true);
  expect(isNativeLeadPath('/website-chat/send', 'GET')).toBe(false);
  expect(isNativeLeadPath('/me/view-preferences')).toBe(true);
  expect(isNativeLeadPath('/programs/12345678-1234-1234-1234-123456789012')).toBe(true);
  expect(isNativeLeadPath('/programs/12345678-1234-1234-1234-123456789012/delete-all')).toBe(false);
  expect(isNativeLeadPath('/agents')).toBe(false);
  expect(isNativeLeadPath('/agents/fiona/ask', 'POST')).toBe(true);
  expect(isNativeLeadPath('/agents/forecast/run', 'POST')).toBe(true);
  expect(isNativeLeadPath('/media/upload-token', 'POST')).toBe(true);
  expect(isNativeLeadPath('/media/assets', 'POST')).toBe(true);
  expect(isNativeLeadPath('/media/folders', 'GET')).toBe(true);
  expect(isNativeLeadPath('/media/proxy/12345678-1234-1234-1234-123456789012', 'GET')).toBe(true);
  expect(isNativeLeadPath('/exotel/call', 'POST')).toBe(true);
  expect(isNativeLeadPath('/exotel/call', 'GET')).toBe(false);
  expect(isNativeLeadPath('/twilio/conversations/counts', 'GET')).toBe(true);
  expect(isNativeLeadPath('/twilio/inbound-events', 'GET')).toBe(true);
  expect(isNativeLeadPath('/twilio/conversations/12345678-1234-1234-1234-123456789012/notes', 'POST')).toBe(true);
  expect(isNativeLeadPath('/twilio/conversations/12345678-1234-1234-1234-123456789012/promote-to-lead', 'POST')).toBe(true);
  expect(isNativeLeadPath('/twilio/conversations/12345678-1234-1234-1234-123456789012/messages', 'POST')).toBe(true);
  expect(isNativeLeadPath('/twilio/send', 'POST')).toBe(true);
  expect(isNativeLeadPath('/twilio/conversations/12345678-1234-1234-1234-123456789012/ai-draft', 'POST')).toBe(true);
  expect(isNativeLeadPath('/campaigns', 'GET')).toBe(true);
  expect(isNativeLeadPath('/campaigns/preview', 'POST')).toBe(true);
  expect(isNativeLeadPath('/campaigns/triggers/list', 'GET')).toBe(true);
  expect(isNativeLeadPath('/campaigns/12345678-1234-1234-1234-123456789012/schedule', 'POST')).toBe(true);
  expect(isNativeLeadPath('/campaigns/unknown', 'POST')).toBe(false);
  expect(isNativeLeadPath('/parties/merge', 'POST')).toBe(true);
  expect(isNativeLeadPath('/parties/duplicates/scan', 'POST')).toBe(true);
  expect(isNativeLeadPath('/parties/duplicates', 'GET')).toBe(true);
  expect(isNativeLeadPath('/parties/unknown', 'POST')).toBe(false);
  expect(isNativeLeadPath('/templates', 'GET')).toBe(true);
  expect(isNativeLeadPath('/templates/sync', 'POST')).toBe(true);
  expect(isNativeLeadPath('/templates/HX' + '1'.repeat(32) + '/submit', 'POST')).toBe(true);
  expect(isNativeLeadPath('/templates/unported/path', 'POST')).toBe(false);
  expect(isNativeLeadPath('/leads', 'GET')).toBe(true);
  expect(isNativeLeadPath('/pipeline/', 'GET')).toBe(true);
  expect(isNativeLeadPath('/leads', 'POST')).toBe(true);
  expect(isNativeLeadPath('/leads/123', 'PATCH')).toBe(true);
  expect(isNativeLeadPath('/leads/123', 'DELETE')).toBe(true);
  expect(isNativeLeadPath('/leads/deleted', 'GET')).toBe(true);
  expect(isNativeLeadPath('/leads/123/restore', 'POST')).toBe(true);
  expect(isNativeLeadPath('/leads/123/purge', 'DELETE')).toBe(true);
  expect(isNativeLeadPath('/leads/sync-interakt', 'POST')).toBe(true);
  expect(isNativeLeadPath('/leads/LEAD-1/sync-interakt', 'POST')).toBe(true);
  expect(isNativeLeadPath('/integrations/interakt', 'PUT')).toBe(true);
  expect(isNativeLeadPath('/integrations/slack/rules', 'GET')).toBe(true);
  expect(isNativeLeadPath('/integrations/slack/share-targets', 'POST')).toBe(true);
  expect(isNativeLeadPath('/share-slack/directory', 'GET')).toBe(true);
  expect(isNativeLeadPath('/share/slack/preview/leads/LEAD-1', 'GET')).toBe(true);
  expect(isNativeLeadPath('/share/slack/leads/LEAD-1', 'POST')).toBe(true);
  expect(isNativeLeadPath('/share/slack/leads/LEAD-1', 'GET')).toBe(false);
  expect(isNativeLeadPath('/leads/bulk', 'POST')).toBe(true);
  expect(isNativeLeadPath('/leads/bulk-delete', 'POST')).toBe(true);
  expect(isNativeLeadPath('/records/LEAD-001', 'GET')).toBe(true);
  expect(isNativeLeadPath('/batches/sessions', 'GET')).toBe(true);
  expect(isNativeLeadPath('/batches/board', 'GET')).toBe(true);
  expect(isNativeLeadPath('/batches/sessions/12345678-1234-1234-1234-123456789012/attendance', 'PUT')).toBe(true);
  expect(isNativeLeadPath('/batches/12345678-1234-1234-1234-123456789012/sessions/materialize', 'POST')).toBe(true);
  expect(isNativeLeadPath('/records/LEAD-001', 'POST')).toBe(false);
  expect(isNativeLeadPath('/tasks', 'POST')).toBe(true);
  expect(isNativeLeadPath('/cases', 'POST')).toBe(true);
  expect(isNativeLeadPath('/cases/CSE-1/close', 'POST')).toBe(true);
  expect(isNativeLeadPath('/cases/CSE-1/purge', 'DELETE')).toBe(false);
  expect(isNativeLeadPath('/events', 'POST')).toBe(true);
  expect(isNativeLeadPath('/events/12345678-1234-1234-1234-123456789012/respond', 'POST')).toBe(true);
  expect(isNativeLeadPath('/approvals/12345678-1234-1234-1234-123456789012/decide', 'POST')).toBe(true);
  expect(isNativeLeadPath('/tasks/12345678-1234-1234-1234-123456789012', 'PATCH')).toBe(true);
  expect(isNativeLeadPath('/leads/123/convert', 'POST')).toBe(true);
  expect(isNativeLeadPath('/leads/123/enroll', 'POST')).toBe(true);
  expect(isNativeLeadPath('/enrollments/ENR-1/fee', 'PATCH')).toBe(true);
  expect(isNativeLeadPath('/learners/12345678-1234-1234-1234-123456789012/fee', 'PATCH')).toBe(true);
  expect(isNativeLeadPath('/leads/LEAD-001/notes', 'POST')).toBe(true);
  expect(isNativeLeadPath('/leads/LEAD-001/comms', 'POST')).toBe(true);
  expect(isNativeLeadPath('/leads/LEAD-001/notes', 'DELETE')).toBe(false);
  expect(isNativeLeadPath('/leads/LEAD-001/notes/12345678-1234-1234-1234-123456789012', 'PATCH')).toBe(true);
  expect(isNativeLeadPath('/party/12345678-1234-1234-1234-123456789012/consent/email', 'PUT')).toBe(true);
  expect(isNativeLeadPath('/party/12345678-1234-1234-1234-123456789012/consent', 'GET')).toBe(true);
  expect(isNativeLeadPath('/webhooks/twilio')).toBe(false);
});

test('website server credentials are forwarded only on the exact public routes', async () => {
  const req = { ...request('POST'), headers: { get: (name: string) => name === 'x-intake-key' ? 'fixture-key' : name === 'x-chat-token' ? 'fixture-chat' : null } } as unknown as Request;
  global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ ok: true, messages: [] }) });
  const response: any = await nativeLeadRequest(req, '/website-chat/poll');
  expect(response.body).toEqual({ ok: true, messages: [] });
  expect(getAccessToken).not.toHaveBeenCalled();
  const [, options] = (global.fetch as jest.Mock).mock.calls[0];
  expect(options.headers['X-Intake-Key']).toBe('fixture-key');
  expect(options.headers['X-Chat-Token']).toBe('fixture-chat');
  expect(options.headers.Authorization).toBeUndefined();
});
test('cross-origin mutations are rejected before reading a session or forwarding', async () => {
  global.fetch = jest.fn();
  const response: any = await nativeLeadRequest(request('POST', 'https://untrusted.example'), '/users');
  expect(response.init.status).toBe(403);
  expect(getAccessToken).not.toHaveBeenCalled();
  expect(global.fetch).not.toHaveBeenCalled();
});
test('forwards the session token server-side and propagates refreshed cookies', async () => {
  const payload = { users: [] };
  const upstream = jest.fn(async () => ({ ok: true, status: 200, json: async () => payload } as Response));
  global.fetch = upstream;
  const response: any = await nativeLeadRequest(request(), '/users');
  expect(upstream).toHaveBeenCalledWith(expect.stringContaining('/api/lead-management/users'), expect.objectContaining({ headers: { Authorization: 'Bearer verified-session-token', 'Content-Type': 'application/json' } }));
  expect(response.body).toEqual(payload);
  expect(response.cookies.set).toHaveBeenCalledWith({ name: 'appSession', value: 'refreshed' });
});
test('backend denial remains a denial in the CRM error envelope', async () => {
  global.fetch = jest.fn(async () => ({ ok: false, status: 403, json: async () => ({ detail: 'CRM account is inactive' }) } as Response));
  const response: any = await nativeLeadRequest(request(), '/users');
  expect(response.init.status).toBe(403);
  expect(response.body).toEqual({ error: 'CRM account is inactive' });
});

test('preserves bulk assignment outcomes and prerequisite error codes', async () => {
  const payload = { ok: false, added: 0, skipped: 1, outcomes: [{ courseId: 'fixture', ok: false, error: 'course inactive' }] };
  global.fetch = jest.fn(async () => ({ ok: false, status: 409, json: async () => payload } as Response));
  const response: any = await nativeLeadRequest(request(), '/learners/fixture/courses');
  expect(response.body).toMatchObject(payload);
  global.fetch = jest.fn(async () => ({ ok: false, status: 409, json: async () => ({ detail: 'Assign the course first', code: 'course_not_assigned' }) } as Response));
  const missing: any = await nativeLeadRequest(request(), '/learners/fixture/batches');
  expect(missing.body).toEqual({ error: 'Assign the course first', code: 'course_not_assigned' });
});

test('allows bounded fee receipts while rejecting oversized ordinary mutations', async () => {
  const content = Buffer.from(JSON.stringify({ paymentProofs: ['data:image/png;base64,' + 'A'.repeat(1100000)] }));
  function upload() {
    let read = false;
    const cancel = jest.fn();
    return { req: { ...request('PATCH', 'http://localhost:3001'), body: { getReader: () => ({ read: async () => read ? { done: true } : (read = true, { done: false, value: content }), cancel }) } } as unknown as Request, cancel };
  }
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) } as Response));
  const fee = upload();
  const allowed: any = await nativeLeadRequest(fee.req, '/learners/12345678-1234-1234-1234-123456789012/fee');
  expect(allowed.init.status).toBe(200);
  const ordinary = upload();
  const blocked: any = await nativeLeadRequest(ordinary.req, '/leads/LEAD-1');
  expect(blocked.init.status).toBe(413);
  expect(ordinary.cancel).toHaveBeenCalled();
  expect(global.fetch).toHaveBeenCalledTimes(1);
});


test('signed media delegates signature checks to FastAPI and streams bytes without a browser session', async () => {
  const media = new Uint8Array([1, 2, 3]);
  global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, body: media, headers: { get: (name: string) => name === 'Content-Type' ? 'application/pdf' : name === 'Cache-Control' ? 'private, no-store' : null } });
  const response = await nativeLeadRequest(request(), '/media/fetch/12345678-1234-1234-1234-123456789012');
  expect(getAccessToken).not.toHaveBeenCalled();
  const [, options] = (global.fetch as jest.Mock).mock.calls[0];
  expect(options.headers.Authorization).toBeUndefined();
  expect((response as unknown as { body: unknown }).body).toBe(media);
});


test('Twilio webhooks preserve raw forms and signatures without using browser credentials', async () => {
  const encoded = 'Body=Hello%2Bworld&MessageSid=SMfixture';
  let consumed = false;
  const webhookRequest = {
    method: 'POST', url: 'http://localhost:3001/admin/lead-management/api/webhooks/twilio',
    headers: { get: (key: string) => key === 'content-type' ? 'application/x-www-form-urlencoded' : key === 'x-twilio-signature' ? 'signed-fixture' : null },
    body: { getReader: () => ({ read: async () => consumed ? { done: true } : (consumed = true, { done: false, value: Buffer.from(encoded) }) }) },
  } as unknown as Request;
  global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, body: '', headers: { get: () => 'text/plain' } });
  await nativeLeadRequest(webhookRequest, '/webhooks/twilio');
  expect(getAccessToken).not.toHaveBeenCalled();
  const [, options] = (global.fetch as jest.Mock).mock.calls[0];
  expect(options.body).toBe(encoded);
  expect(options.headers['X-Twilio-Signature']).toBe('signed-fixture');
  expect(options.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
  expect(options.headers.Authorization).toBeUndefined();
});
