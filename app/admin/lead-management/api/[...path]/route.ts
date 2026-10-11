import { isNativeLeadPath, nativeLeadRequest } from '@crm/lib/native-backend';
import { isProviderOAuthPath, providerOAuthRequest } from '@crm/lib/provider-oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Next owns browser sessions and OAuth cookies. FastAPI owns CRM business logic.
async function handler(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/^\/admin\/lead-management\/api(?=\/|$)/, '') || '/';
  if (isProviderOAuthPath(path)) return providerOAuthRequest(request, path);
  if (path.replace(/\/$/, '') === '/leads/intake') {
    const origin = request.headers.get('origin') || '';
    const allowed = (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map(value => value.trim());
    const response = request.method === 'OPTIONS' ? new Response(null, { status: 204 })
      : request.method === 'POST' ? await nativeLeadRequest(request, path)
      : Response.json({ error: 'Method not allowed' }, { status: 405 });
    response.headers.set('Vary', 'Origin');
    if (allowed.includes(origin)) response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Access-Control-Allow-Methods', 'POST,OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Intake-Key');
    response.headers.set('Access-Control-Max-Age', '86400');
    return response;
  }
  if (isNativeLeadPath(path, request.method)) return nativeLeadRequest(request, path);
  return Response.json({ error: 'Route not found' }, { status: 404 });
}

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE, handler as OPTIONS, handler as HEAD };
