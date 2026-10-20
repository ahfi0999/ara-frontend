import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { Button, Paper, Select, SimpleGrid, Text } from '@mantine/core';
import MetricCard from '../../components/ui/MetricCard';
import {
  DataTable,
  EmptyState,
  FilterToolbar,
  SearchField,
  StatusBadge,
} from '../../components/ui/Patterns';
import AdminLayout from '../../layouts/admin-layout';
import { withPageAuthRequired } from '../../lib/page-auth';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';

type Batch = {
  id: number;
  name: string;
  status: string;
  courseId: number;
  courseTitle: string;
  enrolled: number;
};
type Props = { batches: Batch[] };
export default function BatchesPage({ batches }: Props) {
  const router = useRouter();
  const batchId = typeof router.query.batchId === 'string' ? router.query.batchId : '';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => {
    setSearch('');
    setStatus(null);
  }, [batchId]);
  const term = search.trim().toLowerCase();
  const filtered = batches.filter(
    (batch) =>
      (!batchId || String(batch.id) === batchId) &&
      (!status || batch.status === status) &&
      [batch.name, batch.courseTitle, String(batch.id)].some((value) =>
        value.toLowerCase().includes(term)
      )
  );
  return (
    <AdminLayout
      title="Batches"
      subtitle="Follow batch lifecycles, course associations and enrollment volume."
      actionButton={
        <Button component={Link} href="/admin/training-batches" variant="light">
          Bulk Enrollment
        </Button>
      }
    >
      <SimpleGrid cols={3} mb="lg" breakpoints={[{ maxWidth: 'sm', cols: 1 }]}>
        <MetricCard
          label="Running"
          value={batches.filter((batch) => batch.status === 'RUNNING').length}
          description="Batches in delivery"
        />
        <MetricCard
          label="Upcoming"
          value={batches.filter((batch) => batch.status === 'UPCOMING').length}
          description="Scheduled to begin"
        />
        <MetricCard
          label="Completed"
          value={batches.filter((batch) => batch.status === 'COMPLETED').length}
          description="Finished batches"
        />
      </SimpleGrid>
      <Paper p="lg" radius="md" withBorder>
        <FilterToolbar label="Batch filters">
          <SearchField
            aria-label="Search batches"
            placeholder="Search batches or courses"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
          />
          <Select
            aria-label="Batch status"
            placeholder="All statuses"
            clearable
            value={status}
            onChange={setStatus}
            data={['UPCOMING', 'RUNNING', 'COMPLETED', 'CANCELLED'].map((value) => ({
              value,
              label: value[0] + value.slice(1).toLowerCase(),
            }))}
          />
          {(batchId || status || search) && (
            <Button
              variant="subtle"
              onClick={() => {
                setSearch('');
                setStatus(null);
                router.replace('/admin/batches');
              }}
            >
              Clear filters
            </Button>
          )}
        </FilterToolbar>
        <Text size="sm" color="dimmed" mb="md">
          {filtered.length} batches
        </Text>
        <DataTable label="Batches" highlightOnHover>
          <thead>
            <tr>
              <th>ID</th>
              <th>Batch</th>
              <th>Course</th>
              <th>Status</th>
              <th>Enrollments</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((batch) => (
              <tr key={batch.id}>
                <td>{batch.id}</td>
                <td>{batch.name}</td>
                <td>
                  <Link href={`/admin/training-programs/${batch.courseId}`}>
                    {batch.courseTitle}
                  </Link>
                </td>
                <td>
                  <StatusBadge status={batch.status} />
                </td>
                <td>{batch.enrolled}</td>
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    title="No batches match these filters."
                    description="Try another course or clear the filters."
                  />
                </td>
              </tr>
            )}
          </tbody>
        </DataTable>
      </Paper>
    </AdminLayout>
  );
}
export const getServerSideProps = withPageAuthRequired<Props>({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return { props: { batches: await backendForPage<Batch[]>(context, '/api/lms/admin/batches') } };
  },
});
