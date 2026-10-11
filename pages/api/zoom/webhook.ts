import type { NextApiRequest, NextApiResponse } from 'next';
export const config = { api: { bodyParser: false } };
/** Preserve signed bytes; FastAPI owns signature verification and persistence. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).end(); }
  try {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > 1024 * 1024) return res.status(413).end();
      chunks.push(bytes);
    }
    const timestamp = req.headers['x-zm-request-timestamp'];
    const signature = req.headers['x-zm-signature'];
    if (typeof timestamp !== 'string' || typeof signature !== 'string') return res.status(401).end();
    const response = await fetch(`${process.env.FASTAPI_INTERNAL_URL || 'http://127.0.0.1:8000'}/api/lms/zoom/webhook`, {
      method: 'POST', body: Buffer.concat(chunks), headers: { 'Content-Type': 'application/json', 'x-zm-request-timestamp': timestamp, 'x-zm-signature': signature },
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
    });
    if (response.status === 200) return res.json(await response.json());
    return res.status(response.status).end();
  } catch { return res.status(503).end(); }
}
