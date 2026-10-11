import React, { useState } from 'react';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { withPageAuthRequired } from '../../../lib/page-auth';
import {
  Box,
  Text,
  Paper,
  Group,
  Stack,
  Button,
  Table,
  Badge,
  TextInput,
  Tabs,
  Progress,
  ActionIcon,
  Menu,
} from '@mantine/core';
import { IconPlus, IconSearch, IconDotsVertical, IconEdit, IconEye } from '@tabler/icons-react';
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
      title="Training Program Repository & Management"
      subtitle="Create, update, and manage all training programs."
      actionButton={
        <Button
          component={Link}
          href="/admin/training-programs/new"
          size="sm"
          color="indigo"
          radius="md"
          leftIcon={<IconPlus size={16} />}
        >
          Create New Training Program
        </Button>
      }
    >
      <Stack spacing="xl">
        <Paper p="lg" radius="md" withBorder className="fiona-card">
          <Stack spacing="md">
            <Group position="apart">
              <Tabs value={activeTab} onTabChange={setActiveTab} color="indigo">
                <Tabs.List>
                  <Tabs.Tab value="all">All Training Programs ({trainingPrograms.length})</Tabs.Tab>
                  <Tabs.Tab value="published">Published ({published.length})</Tabs.Tab>
                  <Tabs.Tab value="archived">Archived ({archived.length})</Tabs.Tab>
                </Tabs.List>
              </Tabs>

              <TextInput
                placeholder="Search by training program title..."
                icon={<IconSearch size={16} />}
                size="sm"
                radius="md"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ width: 280 }}
              />
            </Group>

            {filtered.length === 0 ? (
              <Text size="sm" color="dimmed" py="xl" align="center">
                {trainingPrograms.length === 0
                  ? 'No training programs have been created yet.'
                  : 'No training programs match that filter.'}
              </Text>
            ) : (
              <Table highlightOnHover verticalSpacing="md">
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
                        <Text size="sm" weight={700} color="slate.9">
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
                            value={trainingProgram.enrolled > 0 ? trainingProgram.avgProgress : 0}
                            color="indigo"
                            size="xs"
                            radius="xl"
                          />
                        </Box>
                      </td>
                      <td>
                        <Badge
                          color={trainingProgram.archived ? 'gray' : 'green'}
                          variant="filled"
                          size="sm"
                        >
                          {trainingProgram.archived ? 'Archived' : 'Published'}
                        </Badge>
                      </td>
                      <td>
                        <Menu shadow="md" position="bottom-end">
                          <Menu.Target>
                            <ActionIcon size="sm" variant="subtle">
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
    const trainingPrograms = await backendForPage<TrainingProgram[]>(context, '/api/lms/admin/training-programs');
    return { props: { trainingPrograms } };
  },
});
