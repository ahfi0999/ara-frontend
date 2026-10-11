import { redirect } from 'next/navigation';
import { readBetaServerSession } from '@crm/lib/beta-session.server';
import { isWorkspaceConfigured } from '@crm/lib/configuration';

export const dynamic = 'force-dynamic';
export default async function LeadManagementLayout({ children }: { children: React.ReactNode }) {
  const result = await readBetaServerSession();
  if (result.status === 401) redirect('/api/auth/login?returnTo=/admin/lead-management');
  if (result.status !== 200)
    return (
      <main className="p-8">
        {result.status === 403
          ? 'Your Beta account does not have access to Lead Management.'
          : 'Beta sign-in is temporarily unavailable. Please refresh.'}
      </main>
    );
  if (!isWorkspaceConfigured())
    return <main className="p-8">Lead Management database configuration is required.</main>;
  return children;
}
