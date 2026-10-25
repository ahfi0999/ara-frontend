import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/$/, '');
  // The Leads screen uses these authenticated reads/edits and follow-up tasks.
  // Other CRM modules remain unavailable.
  const leadApi = path.replace(/^\/admin\/lead-management\/api/, '');
  if (
    (request.method === 'GET' && leadApi === '/leads') ||
    (['GET', 'POST'].includes(request.method) && leadApi === '/tasks') ||
    (request.method === 'PATCH' && /^\/tasks\/[0-9a-fA-F-]{36}$/.test(leadApi))
  ) {
    return NextResponse.next();
  }
  if (
    path === '/admin/lead-management/leads' ||
    [
      '/api/lead-management/session',
      '/admin/lead-management/api/lms-attendance',
      '/admin/lead-management/api/dashboard-alerts',
      '/admin/lead-management/api/leads/intake',
      '/admin/lead-management/api/webhooks/twilio',
      '/admin/lead-management/api/cron/gmail',
      '/admin/lead-management/api/integrations/interakt',
      '/admin/lead-management/api/auth/google/authorize-url',
      '/admin/lead-management/api/auth/google/callback',
      '/admin/lead-management/api/auth/google/status',
      '/admin/lead-management/api/auth/google/disconnect',
    ].includes(path)
  )
    return NextResponse.next();
  if (path.includes('/api/') || path.startsWith('/api/')) {
    return NextResponse.json(
      { error: 'This CRM module is not available. Use Leads.' },
      { status: 403 }
    );
  }
  return NextResponse.redirect(new URL('/admin/lead-management/leads', request.url));
}

export const config = {
  matcher: ['/admin/lead-management/:path*', '/api/lead-management/:path*'],
};
