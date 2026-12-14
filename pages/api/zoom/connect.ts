import type { NextApiRequest, NextApiResponse } from 'next';
import { getAccessToken, withApiAuthRequired } from '../../../lib/auth/server';
import { backendWithToken } from '../../../lib/backend';
export default withApiAuthRequired(async (req: NextApiRequest, res: NextApiResponse) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).end(); }
  try {
    if (req.headers['sec-fetch-site'] === 'cross-site' || (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)) return res.status(403).end();
  } catch { return res.status(403).end(); }
  try {
    const { accessToken } = await getAccessToken(req, res);
    if (!accessToken) return res.status(401).end();
    const result = await backendWithToken<{ state: string; url: string }>(accessToken, '/api/lms/zoom/connect', {});
    if (!/^[a-f0-9]{64}$/.test(result.state)) throw new Error('Invalid state');
    res.setHeader('Set-Cookie', `zoom_oauth_state=${result.state}; Path=/api/zoom; HttpOnly; SameSite=Lax; Max-Age=600; Secure`);
    return res.json({ url: result.url });
  } catch { return res.status(503).json({ message: 'Zoom connection is not configured or unavailable. Check the server configuration.' }); }
});
