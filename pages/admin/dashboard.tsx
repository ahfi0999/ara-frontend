import React from 'react';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { withPageAuthRequired } from '../../lib/page-auth';
import {
  Box,
  Grid,
  Title,
  Text,
  Paper,
  Group,
  Stack,
  Button,
  SimpleGrid,
  Badge,
  Table,
  Avatar,
  Progress,
} from '@mantine/core';
import {
  IconUsers,
  IconBooks,
  IconTrendingUp,
  IconAward,
  IconPlus,
  IconArrowUpRight,
  IconArrowDownRight,
} from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import { backendForPage } from '../../lib/backend';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import type { DashboardStats, Trend, Activity, Breakdown } from '../../types/backend';


type Props = {
  stats: DashboardStats;
  breakdown: Breakdown;
  monthly: { label: string; count: number }[];
  activity: Activity[];
  draftTrainingPrograms: number;
};

/** Renders a trend line only when there is a real comparison to report. */
function TrendLine({ trend, label }: { trend: Trend; label: string }) {
  if (!trend) {
    return (
      <Text size="xs" color="dimmed">
        No prior period to compare
      </Text>
    );
  }
  return (
    <Group spacing={4} mt={4}>
      {trend.up ? (
        <IconArrowUpRight size={14} color="#059669" />
      ) : (
        <IconArrowDownRight size={14} color="#DC2626" />
      )}
      <Text size="xs" color={trend.up ? 'green.7' : 'red.7'} weight={600}>
        {trend.up ? '+' : '-'}
        {trend.pct}% {label}
      </Text>
    </Group>
  );
}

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

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: 'indigo',
  COMPLETED: 'green',
  EXPIRED: 'gray',
  CANCELLED: 'red',
};

function initials(name: string | null, email: string | null) {
  const source = name ?? email ?? '?';
  return source.substring(0, 2).toUpperCase();
}

export default function AdminDashboardPage({
  stats,
  breakdown,
  monthly,
  activity,
  draftTrainingPrograms,
}: Props) {
  const peak = Math.max(...monthly.map((m) => m.count), 1);

  return (
    <AdminLayout
      title="Admin Dashboard"
      subtitle="Overview of platform learning analytics, active enrollments, and system metrics."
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
        {/* Top 4 KPI Metric Stat Cards */}
        <SimpleGrid
          cols={4}
          breakpoints={[
            { maxWidth: 'lg', cols: 2 },
            { maxWidth: 'xs', cols: 1 },
          ]}
        >
          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text size="xs" color="dimmed" weight={600} sx={{ textTransform: 'uppercase' }}>
                  Total Trainees
                </Text>
                <Text size="xl" weight={800} color="slate.9" sx={{ fontSize: '1.75rem' }}>
                  {stats.totalTrainees.toLocaleString()}
                </Text>
                <TrendLine trend={stats.trends.totalTrainees} label="vs last month" />
              </Stack>
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: '#EDF8FE',
                  color: '#007CB5',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconUsers size={24} />
              </Box>
            </Group>
          </Paper>

          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text size="xs" color="dimmed" weight={600} sx={{ textTransform: 'uppercase' }}>
                  Active Trainees
                </Text>
                <Text size="xl" weight={800} color="slate.9" sx={{ fontSize: '1.75rem' }}>
                  {stats.activeTrainees.toLocaleString()}
                </Text>
                <TrendLine trend={stats.trends.activeTrainees} label="vs prior 30 days" />
              </Stack>
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: '#ECFDF5',
                  color: '#059669',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconTrendingUp size={24} />
              </Box>
            </Group>
          </Paper>

          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text size="xs" color="dimmed" weight={600} sx={{ textTransform: 'uppercase' }}>
                  Published Training Programs
                </Text>
                <Text size="xl" weight={800} color="slate.9" sx={{ fontSize: '1.75rem' }}>
                  {stats.totalTrainingPrograms.toLocaleString()}
                </Text>
                <Group spacing={4} mt={4}>
                  <Text size="xs" color="dimmed">
                    {draftTrainingPrograms} archived
                  </Text>
                </Group>
              </Stack>
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: '#F3E8FF',
                  color: '#9333EA',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconBooks size={24} />
              </Box>
            </Group>
          </Paper>

          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text size="xs" color="dimmed" weight={600} sx={{ textTransform: 'uppercase' }}>
                  Completion Rate
                </Text>
                <Text size="xl" weight={800} color="slate.9" sx={{ fontSize: '1.75rem' }}>
                  {breakdown.completionRate !== null ? `${breakdown.completionRate}%` : '—'}
                </Text>
                <Group spacing={4} mt={4}>
                  <Text size="xs" color="dimmed">
                    {breakdown.completed.count.toLocaleString()} of{' '}
                    {breakdown.total.toLocaleString()} enrollments
                  </Text>
                </Group>
              </Stack>
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: '#FEF3C7',
                  color: '#D97706',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconAward size={24} />
              </Box>
            </Group>
          </Paper>
        </SimpleGrid>

        {/* Charts Section */}
        <Grid gutter="xl">
          <Grid.Col span={12} lg={8}>
            <Paper p="xl" radius="md" withBorder className="fiona-card">
              <Group position="apart" mb="lg">
                <Box>
                  <Title order={3} color="slate.9" sx={{ fontFamily: "'Instrument Serif', serif" }}>
                    Monthly Enrollment Growth
                  </Title>
                  <Text size="xs" color="dimmed">
                    New enrollments over the last {monthly.length} months
                  </Text>
                </Box>
                <Badge color="indigo" variant="light">
                  Last {monthly.length} months
                </Badge>
              </Group>

              <Box sx={{ display: 'flex', alignItems: 'flex-end', height: 200, gap: 16, pt: 20 }}>
                {monthly.map((m, idx) => (
                  <Box
                    key={`${m.label}-${idx}`}
                    sx={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <Text size="xs" color="dimmed" sx={{ fontSize: 10 }}>
                      {m.count > 0 ? m.count : ''}
                    </Text>
                    <Box
                      sx={{
                        width: '100%',
                        height: `${(m.count / peak) * 100}%`,
                        minHeight: m.count > 0 ? 4 : 0,
                        backgroundColor: idx === monthly.length - 1 ? '#007CB5' : '#BBE7FA',
                        borderRadius: '6px 6px 0 0',
                        transition: 'height 0.3s ease',
                      }}
                    />
                    <Text size="xs" color="dimmed" sx={{ fontSize: 10 }}>
                      {m.label}
                    </Text>
                  </Box>
                ))}
              </Box>
            </Paper>
          </Grid.Col>

          <Grid.Col span={12} lg={4}>
            <Paper p="xl" radius="md" withBorder className="fiona-card" sx={{ height: '100%' }}>
              <Title order={3} color="slate.9" mb="xs" sx={{ fontFamily: "'Instrument Serif', serif" }}>
                Training Status Distribution
              </Title>
              <Text size="xs" color="dimmed" mb="lg">
                Across {breakdown.total.toLocaleString()} enrollments
              </Text>

              {breakdown.total === 0 ? (
                <Text size="sm" color="dimmed">
                  No enrollments recorded yet.
                </Text>
              ) : (
                <Stack spacing="md">
                  {(
                    [
                      { label: 'In Progress', data: breakdown.active, color: 'indigo' },
                      { label: 'Completed', data: breakdown.completed, color: 'green' },
                      { label: 'Expired', data: breakdown.expired, color: 'gray' },
                      { label: 'Cancelled', data: breakdown.cancelled, color: 'red' },
                    ] as const
                  ).map(({ label, data, color }) => (
                    <Box key={label}>
                      <Group position="apart" mb={4}>
                        <Text size="xs" weight={600}>
                          {label} ({data.count.toLocaleString()})
                        </Text>
                        <Text size="xs" color={color} weight={700}>
                          {data.pct}%
                        </Text>
                      </Group>
                      <Progress value={data.pct} color={color} size="sm" radius="xl" />
                    </Box>
                  ))}
                </Stack>
              )}
            </Paper>
          </Grid.Col>
        </Grid>

        {/* Recent Student Activity Table */}
        <Paper p="xl" radius="md" withBorder className="fiona-card">
          <Group position="apart" mb="md">
            <Box>
              <Title order={3} color="slate.9" sx={{ fontFamily: "'Instrument Serif', serif" }}>
                Recent Trainee Activity
              </Title>
              <Text size="xs" color="dimmed">
                Most recent enrollments across all training programs.
              </Text>
            </Box>

            <Button
              component={Link}
              href="/admin/trainee-directory"
              size="xs"
              variant="subtle"
              color="indigo"
            >
              View All Trainees
            </Button>
          </Group>

          {activity.length === 0 ? (
            <Text size="sm" color="dimmed" py="lg" align="center">
              No enrollment activity recorded yet.
            </Text>
          ) : (
            <Table highlightOnHover verticalSpacing="sm">
              <thead>
                <tr>
                  <th>Trainee</th>
                  <th>Training Program</th>
                  <th>Status</th>
                  <th>Progress</th>
                  <th>Enrolled</th>
                </tr>
              </thead>
              <tbody>
                {activity.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Group spacing="xs">
                        <Avatar radius="xl" size="sm" color="indigo">
                          {initials(row.name, row.email)}
                        </Avatar>
                        <Box>
                          <Text size="sm" weight={600} color="slate.9">
                            {row.name ?? row.email ?? row.userId}
                          </Text>
                          {row.email && (
                            <Text size="xs" color="dimmed">
                              {row.email}
                            </Text>
                          )}
                        </Box>
                      </Group>
                    </td>
                    <td>
                      <Text size="sm" color="slate.8">
                        {row.trainingProgramTitle}
                      </Text>
                    </td>
                    <td>
                      <Badge color={STATUS_COLORS[row.status] ?? 'gray'} variant="light" size="sm">
                        {row.status}
                      </Badge>
                    </td>
                    <td>
                      <Text size="xs" color="slate.7">
                        {row.progressPct}%
                      </Text>
                    </td>
                    <td>
                      <Text size="xs" color="dimmed" suppressHydrationWarning>
                        {relativeTime(row.enrolledAt)}
                      </Text>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Paper>
      </Stack>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');

    const props = await backendForPage<Props>(context, '/api/lms/admin/dashboard');
    return { props };
  },
});
