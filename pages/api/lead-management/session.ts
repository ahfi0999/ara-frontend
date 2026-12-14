import type { NextApiRequest, NextApiResponse } from 'next';
import { getAccessToken, getSession } from '../../../lib/auth/server';
import { getTokenPayload } from '../../../lib/auth-utils';
import { hasAccess } from '../../../lib/access/access-policy';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store, private');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const session = await getSession(req, res);
    if (!session?.user?.sub) return res.status(401).json({ error: 'Sign in to Beta' });
    const { accessToken } = await getAccessToken(req, res);
    if (!accessToken) return res.status(401).json({ error: 'Beta session expired' });
    if (!hasAccess(getTokenPayload(accessToken).permissions || [], 'admin:dashboards')) {
      return res.status(403).json({ error: 'Lead Management requires Beta admin access' });
    }
    return res.status(200).json({
      user: {
        sub: session.user.sub,
        email: session.user.email || '',
        emailVerified: session.user.email_verified === true,
        name: session.user.name || session.user.nickname || '',
      },
      access: 'beta-admin',
    });
  } catch {
    return res.status(401).json({ error: 'Beta session expired' });
  }
}
