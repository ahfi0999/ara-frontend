import 'server-only';
import { getAccessToken, getSession } from '@auth0/nextjs-auth0';
import { getTokenPayload } from '../../../lib/auth-utils';
import { hasAccess } from '../../../lib/auth0/access-policy';
import type { BetaSession } from './beta-session';

/** Read the encrypted Auth0 session in this request, without fetching our own API.
 * A cold dev compilation of /api/lead-management/session used to exceed the
 * loopback request's 10-second timeout even for correctly signed-in admins.
 */
export async function readBetaServerSession(): Promise<{
  session?: BetaSession;
  status: number;
}> {
  try {
    const session = await getSession();
    if (!session?.user?.sub) return { status: 401 };
    const { accessToken } = await getAccessToken();
    if (!accessToken) return { status: 401 };
    let permissions: string[];
    try {
      permissions = getTokenPayload(accessToken).permissions || [];
    } catch {
      return { status: 401 };
    }
    if (!hasAccess(permissions, 'admin:dashboards')) return { status: 403 };
    return {
      status: 200,
      session: {
        user: {
          sub: session.user.sub,
          email: session.user.email || '',
          emailVerified: session.user.email_verified === true,
          name: session.user.name || session.user.nickname || '',
        },
        access: 'beta-admin',
      },
    };
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    if (
      [
        'ERR_MISSING_SESSION',
        'ERR_MISSING_ACCESS_TOKEN',
        'ERR_MISSING_REFRESH_TOKEN',
        'ERR_EXPIRED_ACCESS_TOKEN',
      ].includes(String(code))
    )
      return { status: 401 };
    if (code === 'ERR_INSUFFICIENT_SCOPE') return { status: 403 };
    // Fail closed for provider/configuration errors without exposing tokens or cookies.
    return { status: 503 };
  }
}
