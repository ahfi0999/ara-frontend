import { getAccessToken, withApiAuthRequired } from '@auth0/nextjs-auth0';
import type { NextApiRequest, NextApiResponse } from 'next';

/** Session boundary only. Validation, permissions and database operations live in FastAPI. */
export function backendApi(path: string | ((req: NextApiRequest) => string), methods: string[], options: { multipart?: boolean; timeoutMs?: number; redirectResponse?: boolean; mapResponse?: (data: unknown) => unknown } = {}) {
  return withApiAuthRequired(async (req: NextApiRequest, res: NextApiResponse) => {
    if (!req.method || !methods.includes(req.method)) {
      res.setHeader('Allow', methods.join(', '));
      return res.status(405).json({ message: 'Method not allowed' });
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      const origin = req.headers.origin;
      let invalidOrigin = req.headers['sec-fetch-site'] === 'cross-site';
      try { invalidOrigin ||= Boolean(origin && new URL(origin).host !== req.headers.host); }
      catch { invalidOrigin = true; }
      if (invalidOrigin) {
        return res.status(403).json({ message: 'Invalid request origin' });
      }
    }
    const { accessToken } = await getAccessToken(req, res);
    if (!accessToken) return res.status(401).json({ message: 'Authentication required' });
    const target = typeof path === 'function' ? path(req) : path;
    if ((!target.startsWith('/api/lms/') && !target.startsWith('/api/lead-management/')) || target.includes('://')) throw new Error('Invalid backend path');
    try {
      const hasBody = !['GET', 'HEAD', 'DELETE'].includes(req.method);
      const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
      if (hasBody) headers['Content-Type'] = options.multipart
        ? req.headers['content-type'] || 'application/octet-stream' : 'application/json';
      const init: RequestInit & { duplex?: 'half' } = {
        method: req.method,
        headers,
        // Forward the original multipart stream and boundary. FastAPI owns uploads.
        body: !hasBody ? undefined : options.multipart ? req as unknown as BodyInit : JSON.stringify(req.body),
        cache: 'no-store', redirect: options.redirectResponse ? 'manual' : 'error', signal: AbortSignal.timeout(options.timeoutMs || (options.multipart ? 120000 : 20000)),
        ...(options.multipart && hasBody ? { duplex: 'half' as const } : {}),
      };
      const response = await fetch(`${process.env.FASTAPI_INTERNAL_URL || 'http://127.0.0.1:8000'}${target}`, init);
      res.setHeader('Cache-Control', 'no-store');
      for (const name of ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'Retry-After']) {
        const value = response.headers.get(name);
        if (value) res.setHeader(name, value);
      }
      if (options.redirectResponse && response.status === 302) {
        const location = response.headers.get('location');
        if (!location?.startsWith('https://')) throw new Error('Invalid file redirect');
        return res.redirect(302, location);
      }
      if (response.status === 204) return res.status(204).end();
      if (response.ok && !response.headers.get('content-type')?.includes('application/json')) {
        res.setHeader('Content-Type', response.headers.get('content-type') || 'text/plain');
        const disposition = response.headers.get('content-disposition');
        if (disposition) res.setHeader('Content-Disposition', disposition);
        return res.status(response.status).send(Buffer.from(await response.arrayBuffer()));
      }
      const data = await response.json();
      if (!response.ok) return res.status(response.status).json({
        message: typeof data.detail === 'string' ? data.detail : 'Request could not be completed',
      });
      return res.status(response.status).json(options.mapResponse ? options.mapResponse(data) : data);
    } catch {
      return res.status(503).json({ message: 'Service temporarily unavailable. Please try again.' });
    }
  });
}
