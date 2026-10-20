import React, { useState } from 'react';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import {
  Box,
  Text,
  Paper,
  Group,
  Stack,
  Button,
  Tabs,
  Progress,
  ActionIcon,
  Menu,
} from '@mantine/core';
import { IconPlus, IconDotsVertical, IconEdit, IconEye } from '@tabler/icons-react';
import { withPageAuthRequired } from '../../../lib/page-auth';
import {
  DataTable,
  EmptyState,
  FilterToolbar,
  SearchField,
  StatusBadge,
} from '../../../components/ui/Patterns';
import AdminLayout from '../../../layouts/admin-layout';
import { checkAuthorizationForPage } from '../../../lib/auth-utils';
import type { AdminTrainingProgram as TrainingProgram } from '../../../types/backend';
import { backendForPage } from '../../../lib/backend';

type Props = { trainingPrograms: TrainingProgram[] };

function relativeTime(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export default function TrainingProgramManagementPage({ trainingPrograms }: Props) {
  const [activeTab, setActiveTab] = useState<string | null>('all');
  const [search, setSearch] = useState('');

  const published = trainingPrograms.filter((c) => !c.archived);
  const archived = trainingPrograms.filter((c) => c.archived);

  const filtered = trainingPrograms.filter((c) => {
    const matchesTab =
      activeTab === 'all' ||
      (activeTab === 'published' && !c.archived) ||
      (activeTab === 'archived' && c.archived);
    const matchesSearch = c.title.toLowerCase().includes(search.toLowerCase());
    return matchesTab && matchesSearch;
  });

  return (
    <AdminLayout
      title="Courses"
      subtitle="Your learning catalog. Manage content, review engagement and preview the learner experience."
      actionButton={
        <Button
          component={Link}
          href="/admin/training-programs/new"
          size="sm"
          color="indigo"
          radius="md"
          leftIcon={<IconPlus size={16} />}
        >
          Create course
        </Button>
      }
    >
      <Stack spacing="xl">
        <Paper p="lg" radius="md" withBorder className="fiona-card">
          <Stack spacing="md">
            <FilterToolbar label="Course catalog filters">
              <Tabs value={activeTab} onTabChange={setActiveTab} color="indigo">
                <Tabs.List>
                  <Tabs.Tab value="all">All Training Programs ({trainingPrograms.length})</Tabs.Tab>
                  <Tabs.Tab value="published">Published ({published.length})</Tabs.Tab>
                  <Tabs.Tab value="archived">Archived ({archived.length})</Tabs.Tab>
                </Tabs.List>
              </Tabs>

              <SearchField
                aria-label="Search courses"
                placeholder="Search by training program title..."
                size="sm"
                radius="md"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ minWidth: 200, flex: 1 }}
              />
            </FilterToolbar>

            {filtered.length === 0 ? (
              <EmptyState
                title={
                  trainingPrograms.length === 0
                    ? 'Your course catalog starts here'
                    : 'No matching courses'
                }
                description={
                  trainingPrograms.length === 0
                    ? 'Create a training program, then add its learning content.'
                    : 'Try another title or reset the catalog filters.'
                }
                action={
                  trainingPrograms.length > 0 ? (
                    <Button
                      variant="light"
                      onClick={() => {
                        setSearch('');
                        setActiveTab('all');
                      }}
                    >
                      Reset filters
                    </Button>
                  ) : (
                    <Button component={Link} href="/admin/training-programs/new">
                      Create course
                    </Button>
                  )
                }
              />
            ) : (
              <DataTable label="Course catalog" highlightOnHover verticalSpacing="md">
                <thead>
                  <tr>
                    <th>Training Program Title</th>
                    <th>Modules</th>
                    <th>Trainees Enrolled</th>
                    <th>Avg Completion</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((trainingProgram) => (
                    <tr key={trainingProgram.id}>
                      <td>
                        <Text
                          component={Link}
                          href={`/admin/training-programs/${trainingProgram.id}`}
                          size="sm"
                          weight={600}
                          color="blue.7"
                        >
                          {trainingProgram.title}
                        </Text>
                        <Text size="xs" color="dimmed" suppressHydrationWarning>
                          Updated {relativeTime(trainingProgram.updatedAt)}
                        </Text>
                      </td>
                      <td>
                        <Text size="sm" color="slate.8">
                          {trainingProgram.moduleCount}
                        </Text>
                      </td>
                      <td>
                        <Text size="sm" weight={600} color="slate.9">
                          {trainingProgram.enrolled.toLocaleString()}{' '}
                          {trainingProgram.enrolled === 1 ? 'Trainee' : 'Trainees'}
                        </Text>
                      </td>
                      <td>
                        <Box sx={{ width: 120 }}>
                          <Group position="apart" mb={2}>
                            <Text size="xs" color="dimmed">
                              {trainingProgram.enrolled > 0
                                ? `${trainingProgram.avgProgress}%`
                                : '—'}
                            </Text>
                          </Group>
                          <Progress
                            aria-label={`${trainingProgram.title} average completion`}
                            value={trainingProgram.enrolled > 0 ? trainingProgram.avgProgress : 0}
                            color="indigo"
                            size="xs"
                            radius="xl"
                          />
                        </Box>
                      </td>
                      <td>
                        <StatusBadge status={trainingProgram.archived ? 'Archived' : 'Published'} />
                      </td>
                      <td>
                        <Menu shadow="md" position="bottom-end">
                          <Menu.Target>
                            <ActionIcon
                              size={40}
                              variant="subtle"
                              aria-label={`Actions for ${trainingProgram.title}`}
                            >
                              <IconDotsVertical size={16} />
                            </ActionIcon>
                          </Menu.Target>

                          <Menu.Dropdown>
                            <Menu.Item
                              icon={<IconEye size={14} />}
                              component={Link}
                              href={`/training-program/${trainingProgram.id}`}
                            >
                              Preview Training Program
                            </Menu.Item>
                            <Menu.Item
                              icon={<IconEdit size={14} />}
                              component={Link}
                              href={`/admin/training-programs/${trainingProgram.id}`}
                            >
                              Edit Details
                            </Menu.Item>
                          </Menu.Dropdown>
                        </Menu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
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
    const trainingPrograms = await backendForPage<TrainingProgram[]>(
      context,
      '/api/lms/admin/training-programs'
    );
    return { props: { trainingPrograms } };
  },
});
