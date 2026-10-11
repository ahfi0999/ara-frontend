import {
  handleAuth,
  handleCallback,
  handleLogin,
  handleProfile,
  AfterCallbackPageRoute,
} from '@auth0/nextjs-auth0';
import type { NextApiRequest, NextApiResponse } from 'next';
import { backendWithToken } from '../../../lib/backend';
import { getTokenPayload } from '../../../lib/auth-utils';
import { getPortalHome } from '../../../lib/auth0/access-policy';

const afterCallback: AfterCallbackPageRoute = async (_req, _res, session) => {
  if (
    session.accessToken &&
    getPortalHome(getTokenPayload(session.accessToken).permissions) === '/dashboard'
  ) {
    await backendWithToken<void>(session.accessToken, '/api/lms/trainee/identity', {
      name: session.user.name || session.user.email || 'Trainee',
      email: session.user.email || '',
    });
  }
  return session;
};

export default handleAuth({
  callback: handleCallback({ afterCallback }),
  // 'silent-login': handleLogin({ authorizationParams: { prompt: 'none' } }),
  'update-session': handleProfile({ refetch: true }),
  login: (req: NextApiRequest, res: NextApiResponse) => {
    const hint = typeof req.query.login_hint === 'string' ? req.query.login_hint.trim().slice(0, 254) : undefined;
    return handleLogin(req, res, {
      authorizationParams: {
        audience: process.env.NEXT_PUBLIC_AUTH0_API_APP_IDENTIFIER,
        scope: Array.from(new Set(`${process.env.AUTH0_SCOPE || 'openid profile email'} offline_access`.split(/\s+/))).join(' '),
        ...(hint ? { login_hint: hint } : {}),
      },
      returnTo: '/dashboard',
    });
  },
});
