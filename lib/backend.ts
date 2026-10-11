import { getAccessToken } from '@auth0/nextjs-auth0';
import type { GetServerSidePropsContext } from 'next';

/** Server-only: access tokens never enter page props or browser storage. */
export async function backendForPage<T>(context: GetServerSidePropsContext, path: string): Promise<T> {
  const { accessToken } = await getAccessToken(context.req, context.res);
  if (!accessToken) throw new Error('Authentication required');
  return backendWithToken<T>(accessToken, path);
}

export async function backendWithToken<T>(accessToken: string, path: string, body?: unknown): Promise<T> {
  const origin = process.env.FASTAPI_INTERNAL_URL || 'http://127.0.0.1:8000';
  if (!path.startsWith('/api/') || path.includes('://')) throw new Error('Invalid backend path');
  const response = await fetch(`${origin}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store', signal: AbortSignal.timeout(15000), redirect: 'error',
  });
  if (!response.ok) throw new Error(`Backend request failed (${response.status})`);
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
