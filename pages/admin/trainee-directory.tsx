import { GetServerSidePropsContext } from 'next';
import { useState } from 'react';
import Link from 'next/link';
import { Button, Group } from '@mantine/core';
import { IconPlus, IconSearch } from '@tabler/icons-react';
import { withPageAuthRequired } from '../../lib/page-auth';
import AdminLayout from '../../layouts/admin-layout';
import TraineeList from '../../components/admin/TraineeList';
import { USER_STATUSES } from '../../components/admin/UserStatusFilter';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import type { TraineeDirectoryEntry } from '../../types/backend';
import { backendForPage } from '../../lib/backend';

type Props = { trainees: TraineeDirectoryEntry[]; initialSearch: string; initialStatus: string };
export default function TraineesPage({ trainees, initialSearch, initialStatus }: Props) {
  const [searchOpen, setSearchOpen] = useState(Boolean(initialSearch));
  return (
    <AdminLayout
      title="Trainees"
      eyebrow="Learning community"
      subtitle="View registered trainees, course access and current status."
      actionButton={
        <Group spacing="sm">
          <Button
            variant="default"
            leftIcon={<IconSearch size={16} />}
            aria-expanded={searchOpen}
            aria-controls="trainee-search"
            onClick={() => setSearchOpen((open) => !open)}
          >
            Search
          </Button>
          <Button
            component={Link}
            href="/admin/trainees/create-user"
            rightIcon={<IconPlus size={15} stroke={2.4} />}
          >
            Add
          </Button>
        </Group>
      }
    >
      <TraineeList
        initialData={trainees}
        initialSearch={initialSearch}
        initialStatus={initialStatus}
        searchOpen={searchOpen}
        showActions={false}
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
