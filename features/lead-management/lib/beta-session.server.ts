import 'server-only';
import { getSession } from '../../../lib/auth/server';
import { getTokenPayload } from '../../../lib/auth-utils';
import { hasAccess } from '../../../lib/access/access-policy';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { betaOrigin, type BetaSession } from './beta-session';

/** Read the encrypted sign-in session in this request, without fetching our own API.
 * A cold dev compilation of /api/lead-management/session used to exceed the
 * loopback request's 10-second timeout even for correctly signed-in admins.
 */
export async function readBetaServerSession(): Promise<{
  session?: BetaSession;
  status: number;
}> {
  try {
    // Server Components have no request object. Build one from the awaited
    // cookie store (Next 15) so getSession can read the session cookie.
    const cookieStore = await cookies();
    const request = new NextRequest(betaOrigin(), {
      headers: { cookie: cookieStore.toString() },
    });
    const session = await getSession(request, new NextResponse());
    if (!session?.user?.sub) return { status: 401 };
    // Server Components cannot persist refreshed session cookies. Expired
    // sessions go through the existing login route, where cookies can be set.
    const accessToken = session.accessToken;
    if (!accessToken || !session.accessTokenExpiresAt ||
        session.accessTokenExpiresAt * 1000 <= Date.now()) return { status: 401 };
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
