import React, { useState } from 'react';
import { GetServerSidePropsContext } from 'next';
import { withPageAuthRequired } from '../../lib/page-auth';
import {
  Box,
  Text,
  Paper,
  Group,
  Stack,
  Table,
  Badge,
  TextInput,
  Avatar,
  Progress,
} from '@mantine/core';
import { IconSearch, IconUserCheck } from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import type { TraineeDirectoryEntry as Trainee } from '../../types/backend';
import { backendForPage } from '../../lib/backend';


type Props = { trainees: Trainee[]; initialSearch: string };

function relativeTime(iso: string | null) {
  if (!iso) return 'Never';
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

/** Status is derived from real records, not assigned arbitrarily. */
function statusFor(s: Trainee): { label: string; color: string } {
  if (s.trainingCertificates > 0) return { label: 'Certified', color: 'green' };
  if (s.hasActive) return { label: 'Active', color: 'indigo' };
  if (s.enrolled > 0) return { label: 'Inactive', color: 'gray' };
  return { label: 'Not enrolled', color: 'gray' };
}

export default function TraineeManagementPage({ trainees, initialSearch }: Props) {
  const [search, setSearch] = useState(initialSearch);

  const term = search.toLowerCase();
  const filtered = trainees.filter(
    (s) =>
      s.name.toLowerCase().includes(term) ||
      s.email.toLowerCase().includes(term) ||
      (s.traineeId || '').toLowerCase().includes(term)
  );

  return (
    <AdminLayout
      title="Trainee Directory & Enrollment"
      subtitle="View, track, and manage all registered trainee accounts and training program access."
    >
      <Stack spacing="xl">
        <Paper p="lg" radius="md" withBorder className="fiona-card">
          <Stack spacing="md">
            <Group position="apart">
              <Group spacing="xs">
                <IconUserCheck size={20} color="#007CB5" />
                <Text weight={700} size="md" color="slate.9">
                  All Trainees ({trainees.length})
                </Text>
              </Group>

              <TextInput
                placeholder="Search by trainee ID, name or email..."
                icon={<IconSearch size={16} />}
                size="sm"
                radius="md"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ width: 320 }}
              />
            </Group>

            {filtered.length === 0 ? (
              <Text size="sm" color="dimmed" py="xl" align="center">
                {trainees.length === 0
                  ? 'No trainees have been registered yet.'
                  : 'No trainees match that search.'}
              </Text>
            ) : (
              <Table highlightOnHover verticalSpacing="md">
                <thead>
                  <tr>
                    <th>Trainee ID</th>
                    <th>Trainee Name</th>
                    <th>My Training</th>
                    <th>Overall Progress</th>
                    <th>Training Certificates</th>
                    <th>Status</th>
                    <th>Last Active</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => {
                    const status = statusFor(s);
                    return (
                      <tr key={s.id}>
                        <td>
                          <Text size="sm">{s.traineeId || '—'}</Text>
                        </td>
                        <td>
                          <Group spacing="xs">
                            <Avatar radius="xl" size="sm" color="indigo">
                              {(s.name || s.email || '?').substring(0, 2).toUpperCase()}
                            </Avatar>
                            <Box>
                              <Text size="sm" weight={600} color="slate.9">
                                {s.name || s.email}
                              </Text>
                              <Text size="xs" color="dimmed">
                                {s.email}
                              </Text>
                            </Box>
                          </Group>
                        </td>
                        <td>
                          <Text size="sm" weight={600} color="slate.8">
                            {s.enrolled}{' '}
                            {s.enrolled === 1 ? 'Training Program' : 'Training Programs'}
                          </Text>
                        </td>
                        <td>
                          <Box sx={{ width: 130 }}>
                            <Group position="apart" mb={2}>
                              <Text size="xs" color="dimmed">
                                {s.enrolled > 0 ? `${s.progressPct}%` : '—'}
                              </Text>
                            </Group>
                            <Progress
                              value={s.enrolled > 0 ? s.progressPct : 0}
                              color={s.progressPct === 100 ? 'green' : 'indigo'}
                              size="xs"
                              radius="xl"
                            />
                          </Box>
                        </td>
                        <td>
                          <Text size="sm" color="slate.8">
                            {s.trainingCertificates}
                          </Text>
                        </td>
                        <td>
                          <Badge color={status.color} variant="light" size="sm">
                            {status.label}
                          </Badge>
                        </td>
                        <td>
                          <Text size="xs" color="dimmed" suppressHydrationWarning>
                            {relativeTime(s.lastActiveAt)}
                          </Text>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            )}
          </Stack>
        </Paper>
      </Stack>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    const trainees = await backendForPage<Trainee[]>(context, '/api/lms/admin/trainees');
    return {
      props: {
        trainees,
        initialSearch: typeof context.query.search === 'string' ? context.query.search : '',
      },
    };
  },
});
