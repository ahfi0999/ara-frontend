import type { NextApiRequest, NextApiResponse } from 'next';
/** External content client sends a Bearer token; FastAPI verifies its signature and scope. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ message: 'Method not allowed' }); }
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) return res.status(401).json({ message: 'Authentication required' });
  try {
    const response = await fetch(`${process.env.FASTAPI_INTERNAL_URL || 'http://127.0.0.1:8000'}/api/lms/users/accessible-content`, {
      headers: { Authorization: authorization }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
    });
    const body = await response.json();
    return res.status(response.status).json(response.ok ? body : { message: typeof body.detail === 'string' ? body.detail : 'Request failed' });
  } catch { return res.status(503).json({ message: 'Service temporarily unavailable' }); }
}
