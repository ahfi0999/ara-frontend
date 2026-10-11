import { GetServerSidePropsContext } from 'next';
import { withPageAuthRequired } from '../../lib/page-auth';
import AdminLayout from '../../layouts/admin-layout';
import TraineeList from '../../components/admin/TraineeList';
import { USER_STATUSES } from '../../components/admin/UserStatusFilter';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import type { TraineeDirectoryEntry } from '../../types/backend';
import { backendForPage } from '../../lib/backend';

type Props = { trainees: TraineeDirectoryEntry[]; initialSearch: string; initialStatus: string };
export default function TraineesPage({ trainees, initialSearch, initialStatus }: Props) {
  return (
    <AdminLayout
      title="Trainees"
      subtitle="View registered trainees, course access and current status."
    >
      <TraineeList
        initialData={trainees}
        initialSearch={initialSearch}
        initialStatus={initialStatus}
      />
    </AdminLayout>
  );
}
export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    const trainees = await backendForPage<TraineeDirectoryEntry[]>(
      context,
      '/api/lms/admin/trainees'
    );
    return {
      props: {
        trainees,
        initialSearch: typeof context.query.search === 'string' ? context.query.search : '',
        initialStatus:
          USER_STATUSES.find(
            (status) => status.toLowerCase() === String(context.query.status).toLowerCase()
          ) || '',
      },
    };
  },
});
