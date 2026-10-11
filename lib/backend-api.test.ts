/** @jest-environment node */
import { Readable } from 'node:stream';
import type { NextApiRequest, NextApiResponse } from 'next';
import { backendApi } from './backend-api';

jest.mock('@auth0/nextjs-auth0', () => ({
  withApiAuthRequired: (handler: unknown) => handler,
  getAccessToken: async () => ({ accessToken: 'fixture-token' }),
}));

const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });

function response() {
  const value = { setHeader: jest.fn(), status: jest.fn(), json: jest.fn(), send: jest.fn(), end: jest.fn() };
  value.status.mockReturnValue(value);
  return value;
}

function upstream(body: string, status: number, headers: Record<string, string>): Response {
  return { ok: status < 400, status, headers: { get: (name: string) => headers[name] || null },
    json: async () => JSON.parse(body), arrayBuffer: async () => Buffer.from(body) } as unknown as Response;
}

test('multipart forwarding preserves boundary and file bytes', async () => {
  const boundary = 'fixture-boundary';
  const payload = `--${boundary}\r\nContent-Disposition: form-data; name="picture"; filename="test.png"\r\nContent-Type: image/png\r\n\r\nfixture-bytes\r\n--${boundary}--\r\n`;
  const request = Object.assign(Readable.from([Buffer.from(payload)]), {
    method: 'POST', headers: { host: 'localhost:3001', origin: 'http://localhost:3001', 'content-type': `multipart/form-data; boundary=${boundary}` },
  });
  let forwarded = '';
  global.fetch = jest.fn(async (_url, init) => {
    expect(init?.headers).toEqual({ Authorization: 'Bearer fixture-token', 'Content-Type': `multipart/form-data; boundary=${boundary}` });
    for await (const chunk of init?.body as unknown as Readable) forwarded += chunk.toString();
    return upstream(JSON.stringify({ id: 1 }), 201, { 'content-type': 'application/json' });
  }) as typeof fetch;
  const res = response();
  await backendApi('/api/lms/training-programs', ['POST'], { multipart: true })(request as unknown as NextApiRequest, res as unknown as NextApiResponse);
  expect(forwarded).toBe(payload);
  expect(res.status).toHaveBeenCalledWith(201);
});

test('CSV responses retain download headers and bytes', async () => {
  global.fetch = jest.fn(async () => upstream('id,name\r\n1,Fixture\r\n', 200, {
    'content-type': 'text/csv', 'content-disposition': 'attachment; filename="fixture.csv"',
  })) as typeof fetch;
  const res = response();
  await backendApi('/api/lms/training-programs/1/export-enrolled-users', ['GET'])(
    { method: 'GET', headers: {} } as NextApiRequest, res as unknown as NextApiResponse);
  expect(res.setHeader).toHaveBeenCalledWith('Content-Disposition', 'attachment; filename="fixture.csv"');
  expect(res.send).toHaveBeenCalledWith(Buffer.from('id,name\r\n1,Fixture\r\n'));
});

test.each(['https://other.example', 'not-a-valid-origin'])('rejects unsafe origin %s before forwarding', async origin => {
  const forward = jest.fn();
  global.fetch = forward;
  const res = response();
  await backendApi('/api/lms/settings', ['PUT'])(
    { method: 'PUT', headers: { host: 'localhost:3001', origin }, body: {} } as NextApiRequest,
    res as unknown as NextApiResponse);
  expect(res.status).toHaveBeenCalledWith(403);
  expect(forward).not.toHaveBeenCalled();
});
