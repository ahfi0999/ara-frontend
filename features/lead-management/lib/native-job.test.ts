/** @jest-environment node */
import { nativeJob } from './native-job';

const originalFetch = global.fetch;
const originalResponse = global.Response;
beforeEach(() => {
  jest.clearAllMocks();
  global.Response = { json: (value: unknown, init?: { status?: number }) => ({ ok: !init?.status || init.status < 400, status: init?.status || 200, json: async () => value }) } as unknown as typeof Response;
});
afterEach(() => { global.fetch = originalFetch; global.Response = originalResponse; });

test('preserves backend rejection of missing scheduler credentials', async () => {
  global.fetch = jest.fn().mockResolvedValue(Response.json({ detail: 'Unauthorized' }, { status: 401 }));
  const request = { method: 'GET', headers: { get: () => null } } as unknown as Request;
  const response = await nativeJob(request, 'dedup');
  expect(response.status).toBe(401);
  expect((global.fetch as jest.Mock).mock.calls[0][1].headers).toEqual({ Authorization: '' });
});

test('forwards only the received scheduler credential to the fixed backend job', async () => {
  global.fetch = jest.fn().mockResolvedValue(Response.json({ ok: true, accepted: true }));
  const request = { method: 'GET', headers: { get: (name: string) => name === 'authorization' ? 'Bearer fixture' : 'private-browser-cookie' } } as unknown as Request;
  const response = await nativeJob(request, 'gmail');
  expect(await response.json()).toEqual({ ok: true, accepted: true });
  const [url, options] = (global.fetch as jest.Mock).mock.calls[0];
  expect(url).toMatch(/\/api\/lead-management\/cron\/gmail$/);
  expect(options.headers).toEqual({ Authorization: 'Bearer fixture' });
  expect(options.redirect).toBe('error');
});
