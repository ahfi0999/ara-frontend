import { useState } from 'react';
import { GetServerSidePropsContext } from 'next';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import {
  Avatar,
  Box,
  Button,
  Checkbox,
  createStyles,
  Group,
  Pagination,
  rem,
  Select,
  Stack,
  Tabs,
  Text,
} from '@mantine/core';
import {
  IconBook2,
  IconDownload,
  IconUpload,
  IconUserMinus,
  IconUserPlus,
} from '@tabler/icons-react';
import { withPageAuthRequired } from '../../lib/page-auth';
import FileField from '../../components/FileField';
import AdminLayout from '../../layouts/admin-layout';
import BulkEnrollment from '../../components/BulkEnrollment';
import { backendForPage } from '../../lib/backend';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { DataTable, EmptyState, ErrorState, LoadingState } from '../../components/ui/Patterns';

type TrainingProgram = { id: number; title: string; enrolledCount: number };
type Props = { trainingPrograms: TrainingProgram[] };
type EnrolledUser = {
  id: string;
  email: string;
  name: string;
  picture: string;
  lastLogin: string;
  emailVerified: boolean;
};
type EnrolledByResponse = { users: EnrolledUser[]; total: number; page: number };

const PAGE_SIZE = 10;

const useStyles = createStyles((theme) => ({
  card: {
    backgroundColor: theme.white,
    border: `${rem(1)} solid ${theme.colors.gray[2]}`,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
  },
  panel: {
    paddingTop: theme.spacing.lg,
  },
}));

export default function TrainingBatchManagementPage({ trainingPrograms }: Props) {
  const { classes } = useStyles();
  const trainingProgramOptions = trainingPrograms.map((c) => ({
    value: String(c.id),
    label: c.title,
  }));

  // Bulk Enroll
  const [enrollTrainingProgramId, setEnrollTrainingProgramId] = useState<string | null>(null);

  // User Import
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const importMutation = useMutation({
    mutationKey: ['import-users'],
    mutationFn: async () => {
      const formData = new FormData();
      formData.append('csv', csvFile as File);
      const res = await http.post('/api/users/import', formData);
      return res.data;
    },
    onSuccess: (result) => {
      const failed = Array.isArray(result?.failed) ? result.failed.length : 0;
      notify({
        type: failed ? 'error' : 'success',
        message: failed
          ? `${failed} import or invitation step(s) failed. Check the user list before retrying to avoid duplicate accounts.`
          : 'Users imported successfully',
      });
      setCsvFile(null);
    },
    onError: () => {
      notify({ type: 'error', message: 'Import failed. Please check the file and try again.' });
    },
  });

  // Export
  const [exportTrainingProgramId, setExportTrainingProgramId] = useState<string | null>(null);

  // Batch Unenroll
  const [unenrollTrainingProgramId, setUnenrollTrainingProgramId] = useState<string | null>(null);
  const [unenrollPage, setUnenrollPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const enrolledQuery = useQuery({
    queryKey: ['enrolled-by', unenrollTrainingProgramId, unenrollPage],
    queryFn: async () => {
      const res = await http.get<EnrolledByResponse>(
        `/api/training-programs/${unenrollTrainingProgramId}/enrolled-by?page=${unenrollPage - 1}`
      );
      return res.data;
    },
    enabled: !!unenrollTrainingProgramId,
    placeholderData: keepPreviousData,
  });

  const trainingBatchUnenrollMutation = useMutation({
    mutationFn: async (userIds: string[]) => {
      const res = await http.post(
        `/api/training-programs/${unenrollTrainingProgramId}/bulk-unenroll`,
        { userIds }
      );
      return res.data;
    },
    onSuccess: () => {
      notify({ type: 'success', message: 'Users unenrolled successfully' });
      setSelectedIds([]);
      enrolledQuery.refetch();
    },
    onError: () => {
      notify({ type: 'error', message: 'Failed to unenroll users' });
    },
  });

  const users = enrolledQuery.data?.users ?? [];
  const total = enrolledQuery.data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const allOnPageSelected = users.length > 0 && users.every((u) => selectedIds.includes(u.id));
  const someOnPageSelected = users.some((u) => selectedIds.includes(u.id));

  const toggleUser = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));

  const toggleAll = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !users.find((u) => u.id === id)));
    } else {
      setSelectedIds((prev) => [...new Set([...prev, ...users.map((u) => u.id)])]);
    }
  };

  const handleUnenrollTrainingProgramChange = (val: string | null) => {
    setUnenrollTrainingProgramId(val);
    setUnenrollPage(1);
    setSelectedIds([]);
  };

  return (
    <AdminLayout
      title="Batch Management"
      subtitle="Enroll, import, export and manage trainees in bulk. Batch schedules remain in Batches."
      breadcrumbs={[
        { title: 'Admin', href: '/admin' },
        { title: 'Batch Management', href: '/admin/training-batches' },
      ]}
    >
      <Tabs defaultValue="enroll" variant="outline">
        <Tabs.List>
          <Tabs.Tab value="enroll" icon={<IconUserPlus size={14} />}>
            Bulk Enroll
          </Tabs.Tab>
          <Tabs.Tab value="import" icon={<IconUpload size={14} />}>
            User Import
          </Tabs.Tab>
          <Tabs.Tab value="export" icon={<IconDownload size={14} />}>
            Export
          </Tabs.Tab>
          <Tabs.Tab value="unenroll" icon={<IconUserMinus size={14} />}>
            Bulk Unenroll
          </Tabs.Tab>
        </Tabs.List>

        {/* Bulk Enroll */}
        <Tabs.Panel value="enroll" className={classes.panel}>
          <Box className={classes.card}>
            <Text weight={600} mb="md">
              Bulk Enroll Trainees
            </Text>
            <Select
              label="Select Training Program"
              placeholder="Pick a training program..."
              data={trainingProgramOptions}
              value={enrollTrainingProgramId}
              onChange={setEnrollTrainingProgramId}
              searchable
              icon={<IconBook2 size={14} />}
              mb="lg"
            />
            {enrollTrainingProgramId ? (
              <BulkEnrollment trainingProgramId={Number(enrollTrainingProgramId)} />
            ) : (
              <Text size="sm" color="dimmed" align="center" py="md">
                Select a training program above to start enrolling trainees.
              </Text>
            )}
          </Box>
        </Tabs.Panel>

        {/* User Import */}
        <Tabs.Panel value="import" className={classes.panel}>
          <Box className={classes.card}>
            <Text weight={600} mb="xs">
              Import Users via CSV
            </Text>
            <Text size="sm" color="dimmed" mb="lg">
              Upload a CSV file to create multiple users at once.
            </Text>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                importMutation.mutate();
              }}
            >
              <Stack>
                <FileField
                  label="CSV File"
                  accept=".csv"
                  placeholder="Select CSV file"
                  withAsterisk
                  value={csvFile}
                  onChange={setCsvFile}
                  icon={<IconUpload size={14} />}
                  description={
                    <Text size="xs">
                      Start with the{' '}
                      <a href="/api/users/import-template" download>
                        CSV import template
                      </a>
                      .
                    </Text>
                  }
                />
                <Group>
                  <Button
                    type="submit"
                    loading={importMutation.isPending}
                    disabled={!csvFile}
                    leftIcon={<IconUpload size={14} />}
                  >
                    {importMutation.isPending ? 'Uploading...' : 'Upload'}
                  </Button>
                </Group>
              </Stack>
            </form>
          </Box>
        </Tabs.Panel>

        {/* Export */}
        <Tabs.Panel value="export" className={classes.panel}>
          <Box className={classes.card}>
            <Text weight={600} mb="xs">
              Export Enrolled Users
            </Text>
            <Text size="sm" color="dimmed" mb="lg">
              Download a CSV of all trainees enrolled in a training program.
            </Text>
            <Select
              label="Select Training Program"
              placeholder="Pick a training program..."
              data={trainingProgramOptions}
              value={exportTrainingProgramId}
              onChange={setExportTrainingProgramId}
              searchable
              icon={<IconBook2 size={14} />}
              mb="lg"
            />
            <Button
              component="a"
              href={
                exportTrainingProgramId
                  ? `/api/training-programs/${exportTrainingProgramId}/export-enrolled-users`
                  : '#'
              }
              disabled={!exportTrainingProgramId}
              leftIcon={<IconDownload size={14} />}
              download
            >
              Download CSV
            </Button>
          </Box>
        </Tabs.Panel>

        {/* Batch Unenroll */}
        <Tabs.Panel value="unenroll" className={classes.panel}>
          <Box className={classes.card}>
            <Text weight={600} mb="xs">
              Bulk Unenroll Trainees
            </Text>
            <Text size="sm" color="dimmed" mb="lg">
              Select trainees to remove from a training program.
            </Text>
            <Select
              label="Select Training Program"
              placeholder="Pick a training program..."
              data={trainingProgramOptions}
              value={unenrollTrainingProgramId}
              onChange={handleUnenrollTrainingProgramChange}
              searchable
              icon={<IconBook2 size={14} />}
              mb="lg"
            />

            {unenrollTrainingProgramId ? (
              <>
                <Group position="apart" mb="sm">
                  <Text size="sm" color="dimmed">
                    {total} trainee{total !== 1 ? 's' : ''} enrolled
                    {selectedIds.length > 0 && ` · ${selectedIds.length} selected`}
                  </Text>
                  {selectedIds.length > 0 && (
                    <Button
                      size="xs"
                      color="red"
                      variant="light"
                      leftIcon={<IconUserMinus size={13} />}
                      loading={trainingBatchUnenrollMutation.isPending}
                      onClick={() => trainingBatchUnenrollMutation.mutate(selectedIds)}
                    >
                      Unenroll {selectedIds.length} Selected
                    </Button>
                  )}
                </Group>

                {enrolledQuery.isLoading ? (
                  <LoadingState label="Loading enrolled trainees" />
                ) : enrolledQuery.isError ? (
                  <ErrorState
                    message="Enrolled trainees could not be loaded. Your selection has not been submitted."
                    onRetry={() => enrolledQuery.refetch()}
                  />
                ) : users.length === 0 ? (
                  <EmptyState
                    title="No trainees enrolled"
                    description="Choose another training program or use Bulk Enroll to add trainees."
                  />
                ) : (
                  <>
                    <DataTable label="Enrolled trainees" highlightOnHover>
                      <thead>
                        <tr>
                          <th style={{ width: 40 }}>
                            <Checkbox
                              aria-label="Select all trainees on this page"
                              checked={allOnPageSelected}
                              indeterminate={!allOnPageSelected && someOnPageSelected}
                              onChange={toggleAll}
                            />
                          </th>
                          <th>Trainee</th>
                          <th>Email</th>
                          <th>Last Login</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((user) => (
                          <tr
                            key={user.id}
                            style={{ cursor: 'pointer' }}
                            onClick={() => toggleUser(user.id)}
                          >
                            <td>
                              <Checkbox
                                onClick={(event) => event.stopPropagation()}
                                aria-label={`Select ${user.name || user.email}`}
                                checked={selectedIds.includes(user.id)}
                                onChange={() => toggleUser(user.id)}
                              />
                            </td>
                            <td>
                              <Group spacing="xs" noWrap>
                                <Avatar src={user.picture} size={28} radius="xl" />
                                <Text size="sm" weight={500}>
                                  {user.name || '—'}
                                </Text>
                              </Group>
                            </td>
                            <td>
                              <Text size="sm">{user.email}</Text>
                            </td>
                            <td>
                              <Text size="sm" color="dimmed">
                                {user.lastLogin === 'never'
                                  ? 'Never'
                                  : new Date(user.lastLogin).toLocaleDateString()}
                              </Text>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </DataTable>

                    {totalPages > 1 && (
                      <Group position="center" mt="md">
                        <Pagination
                          total={totalPages}
                          value={unenrollPage}
                          onChange={(p) => {
                            setUnenrollPage(p);
                            setSelectedIds([]);
                          }}
                          size="sm"
                        />
                      </Group>
                    )}
                  </>
                )}
              </>
            ) : (
              <Text size="sm" color="dimmed" align="center" py="md">
                Select a training program to manage unenrollments.
              </Text>
            )}
          </Box>
        </Tabs.Panel>
      </Tabs>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');

    const trainingPrograms = await backendForPage<TrainingProgram[]>(
      context,
      '/api/lms/training-programs/batch-management'
    );

    return {
      props: {
        trainingPrograms,
      },
    };
  },
});
