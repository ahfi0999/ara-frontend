import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { Badge, Box, Button, Group, Paper, Select, Table, Text, TextInput } from '@mantine/core';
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
    <AdminLayout title="Batches" subtitle="Browse batches and their courses.">
      <Paper p="lg" radius="md" withBorder>
        <Group mb="md">
          <TextInput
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
          <Button component={Link} href="/admin/training-batches" variant="light">
            Bulk Enrollment
          </Button>
        </Group>
        <Text size="sm" color="dimmed" mb="md">
          {filtered.length} batches
        </Text>
        <Box sx={{ overflowX: 'auto' }}>
          <Table highlightOnHover>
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
                    <Badge>{batch.status}</Badge>
                  </td>
                  <td>{batch.enrolled}</td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={5}>
                    <Text align="center" color="dimmed" py="lg">
                      No batches match these filters.
                    </Text>
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </Box>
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
