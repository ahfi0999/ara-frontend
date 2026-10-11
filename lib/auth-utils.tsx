import { getAccessToken, getSession } from '@auth0/nextjs-auth0';
import logger from './logger';
import { GetServerSidePropsContext, NextApiRequest, NextApiResponse } from 'next';
import { Permission } from '../types/auth0';
import { normalizePermissions } from './auth0/terminology';
import { getPortalHome, hasAccess } from './auth0/access-policy';

export class PageAccessDenied extends Error {
  constructor() { super('Insufficient permissions'); this.name = 'PageAccessDenied'; }
}

/**
 *
 * Returns the session object if the user is logged in, otherwise throws an error.
 */
export const getSessionOrThrow = async (
  req: NextApiRequest | GetServerSidePropsContext['req'],
  res: NextApiResponse | GetServerSidePropsContext['res']
) => {
  let session;
  try {
    session = await getSession(req, res);
    if (!session) {
      throw new Error('No session found');
    }
  } catch (error) {
    logger.error(error);
    throw new Error('No session found');
  }

  return session;
};

/**
 * Deocde the JWT token and return payload
 * @param token
 * @returns payload
 */
export const getTokenPayload = (token: string) => {
  const base64Url = token.split('.')[1];
  const payload = JSON.parse(Buffer.from(base64Url, 'base64url').toString('utf8'));
  return { ...payload, permissions: normalizePermissions(payload.permissions) };
};

export async function getPagePermissions(context: GetServerSidePropsContext) {
  const { accessToken } = await getAccessToken(context.req, context.res);
  return accessToken ? (getTokenPayload(accessToken).permissions as string[]) : [];
}

export async function getHomeForPage(context: GetServerSidePropsContext) {
  return getPortalHome(await getPagePermissions(context));
}

export const checkAuthorizationForPage = async (
  context: GetServerSidePropsContext,
  permissions: Permission | ReadonlyArray<Permission>
) => {
  const accessTokenData = await getAccessToken(context.req, context.res);
  if (!accessTokenData.accessToken) {
    throw new Error('No access token found');
  }
  let payload = getTokenPayload(accessTokenData.accessToken);

  const requiredPermissions: Permission[] = Array.isArray(permissions)
    ? permissions
    : [permissions];

  let userHasRequiredPermissions = requiredPermissions.every((permission) =>
    hasAccess(payload.permissions || [], permission)
  );

  if (!userHasRequiredPermissions) {
    // Roles may have changed since sign-in. Refresh once, never infer or grant access.
    const session = await getSession(context.req, context.res);
    if (session?.refreshToken) {
      try {
        const fresh = await getAccessToken(context.req, context.res, { refresh: true });
        if (fresh.accessToken) {
          payload = getTokenPayload(fresh.accessToken);
          userHasRequiredPermissions = requiredPermissions.every(permission => hasAccess(payload.permissions || [], permission));
        }
      } catch { /* An expired refresh session still cannot access this page. */ }
    }
    if (!userHasRequiredPermissions) throw new PageAccessDenied();
  }

  return userHasRequiredPermissions;
};

/**
 * Does this user hold the permission? Unlike checkAuthorizationForPage this
 * answers rather than throws, so a page can route on the answer.
 */
export const hasPermission = async (context: GetServerSidePropsContext, permission: Permission) => {
  try {
    const accessTokenData = await getAccessToken(context.req, context.res);
    if (!accessTokenData.accessToken) return false;
    const payload = getTokenPayload(accessTokenData.accessToken);
    return hasAccess(payload.permissions || [], permission);
  } catch {
    return false;
  }
};
