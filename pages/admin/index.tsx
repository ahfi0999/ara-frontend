import { GetServerSidePropsContext } from 'next';
import { withPageAuthRequired } from '../../lib/page-auth';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import AdminLayout from '../../layouts/admin-layout';
import DashboardOverview from '../../components/admin/DashboardOverview';
import CrmDashboard from '../../components/admin/CrmDashboard';
import type { DashboardOverview as Overview } from '../../types/backend';
import styles from '../../components/admin/DashboardOverview.module.css';

type AdminPageProps = { overview: Overview };

export default function AdminPage({ overview }: AdminPageProps) {
  return (
    <AdminLayout dashboard>
      <main className={styles.dashboard} aria-label="Learning dashboard">
        <DashboardOverview data={overview} />
        <CrmDashboard />
        <p className={styles.snapshot}>
          Learning metrics snapshot:{' '}
          {overview.asOf && Number.isFinite(Date.parse(overview.asOf))
            ? `${new Intl.DateTimeFormat('en-GB', {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'UTC',
              }).format(new Date(overview.asOf))} UTC`
            : 'Unavailable'}
          . CRM refreshes independently.
        </p>
      </main>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    const { overview } = await backendForPage<AdminPageProps>(context, '/api/lms/admin/dashboard');
    return { props: { overview } };
  },
});
