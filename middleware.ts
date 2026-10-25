import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/$/, '');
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
  matcher: [
    '/admin/lead-management/:path*',
    '/api/lead-management/:path*',
  ],
};
