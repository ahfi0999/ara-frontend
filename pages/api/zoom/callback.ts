import type { NextApiRequest, NextApiResponse } from 'next';
import { getAccessToken, withApiAuthRequired } from '../../../lib/auth/server';
import { backendWithToken } from '../../../lib/backend';
export default withApiAuthRequired(async (req: NextApiRequest, res: NextApiResponse) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).end(); }
  try {
    const { state, code } = req.query;
    if (typeof state !== 'string' || !/^[a-f0-9]{64}$/.test(state) || req.cookies.zoom_oauth_state !== state || typeof code !== 'string' || !code || code.length > 2000) throw new Error('Invalid authorization');
    const { accessToken } = await getAccessToken(req, res);
    if (!accessToken) throw new Error('Authentication required');
    await backendWithToken(accessToken, '/api/lms/zoom/callback', { state, code });
    res.setHeader('Set-Cookie', 'zoom_oauth_state=; Path=/api/zoom; HttpOnly; SameSite=Lax; Max-Age=0; Secure');
    return res.redirect(303, '/admin/zoom?connection=success');
  } catch { return res.redirect(303, '/admin/zoom?connection=failed'); }
});
