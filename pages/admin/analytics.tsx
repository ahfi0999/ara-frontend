import React, { useState } from 'react';
import { GetServerSidePropsContext } from 'next';
import { Text, Paper, Group, Stack, SimpleGrid, Badge, Title, Progress, Box } from '@mantine/core';
import { IconTrendingUp, IconClock, IconAward } from '@tabler/icons-react';
import { withPageAuthRequired } from '../../lib/page-auth';
import AdminLayout from '../../layouts/admin-layout';
import FionaLayout from '../../components/FionaLayout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import type { Analytics, TopTrainingProgram } from '../../types/backend';
import { backendForPage } from '../../lib/backend';
import { DataTable, EmptyState, FilterToolbar, SearchField } from '../../components/ui/Patterns';

type Props = {
  reporterView?: boolean;
  analytics: Analytics;
  topTrainingPrograms: TopTrainingProgram[];
};

export default function AnalyticsPage({
  analytics,
  topTrainingPrograms,
  reporterView = false,
}: Props) {
  const Layout = reporterView ? FionaLayout : AdminLayout;
  const [search, setSearch] = useState('');
  const rankedPrograms = topTrainingPrograms.map((program, index) => ({
    ...program,
    rank: index + 1,
  }));
  const visiblePrograms = rankedPrograms.filter((program) =>
    program.title.toLowerCase().includes(search.trim().toLowerCase())
  );
  return (
    <Layout
      title="Reports"
      subtitle="Learning engagement and completion, based on recorded platform activity."
    >
      <Stack spacing="xl">
        <SimpleGrid cols={3} breakpoints={[{ maxWidth: 'sm', cols: 1 }]}>
          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text size="xs" color="dimmed" weight={600}>
                  TOTAL WATCH TIME
                </Text>
                <Text size="xl" weight={800} color="slate.9">
                  {analytics.totalWatchHours.toLocaleString()} Hours
                </Text>
                <Text size="xs" color="dimmed">
                  Recorded across all lesson progress
                </Text>
              </Stack>
              <IconClock size={28} color="#007CB5" />
            </Group>
          </Paper>

          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text size="xs" color="dimmed" weight={600}>
                  TRAINING CERTIFICATES ISSUED
                </Text>
                <Text size="xl" weight={800} color="slate.9">
                  {analytics.trainingCertificatesIssued.toLocaleString()} Issued
                </Text>
                <Text size="xs" color="dimmed">
                  Excludes revoked training certificates
                </Text>
              </Stack>
              <IconAward size={28} color="#059669" />
            </Group>
          </Paper>

          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text size="xs" color="dimmed" weight={600}>
                  ACTIVE TRAINEES (30 DAYS)
                </Text>
                <Text size="xl" weight={800} color="slate.9">
                  {analytics.activeLast30.toLocaleString()}
                </Text>
                <Text size="xs" color="dimmed">
                  Opened at least one training program
                </Text>
              </Stack>
              <IconTrendingUp size={28} color="#D97706" />
            </Group>
          </Paper>
        </SimpleGrid>

        {/* Top Performing Courses Table */}
        <Paper p="xl" radius="md" withBorder className="fiona-card">
          <Title order={2} size="h3" mb="xs">
            Top Performing Training Programs
          </Title>
          <Text size="xs" color="dimmed" mb="lg">
            Ranked by completed enrollments. Watch time and certificates are cumulative; active
            trainees covers the last 30 days.
          </Text>

          <FilterToolbar label="Report filters">
            <SearchField
              aria-label="Search report courses"
              placeholder="Find a training program"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
            />
            <Text size="sm" color="dimmed">
              {visiblePrograms.length} of {topTrainingPrograms.length} ranked programs
            </Text>
          </FilterToolbar>
          {visiblePrograms.length === 0 ? (
            <EmptyState
              title="No training programs to display"
              description={
                search
                  ? 'Try another training program title.'
                  : 'Performance will appear as enrollments are recorded.'
              }
            />
          ) : (
            <DataTable label="Training program performance" highlightOnHover verticalSpacing="md">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Training Program Name</th>
                  <th>Enrolled</th>
                  <th>Completions</th>
                  <th>Completion Rate</th>
                </tr>
              </thead>
              <tbody>
                {visiblePrograms.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Badge color="indigo" variant="filled" size="sm">
                        #{c.rank}
                      </Badge>
                    </td>
                    <td>
                      <Text size="sm" weight={700} color="slate.9">
                        {c.title}
                      </Text>
                    </td>
                    <td>
                      <Text size="sm" color="slate.8">
                        {c.enrolled.toLocaleString()}
                      </Text>
                    </td>
                    <td>
                      <Text size="sm" weight={600} color="slate.8">
                        {c.completions.toLocaleString()}
                      </Text>
                    </td>
                    <td>
                      <Box sx={{ minWidth: 120 }}>
                        <Group position="apart" mb={4}>
                          <Text size="xs" weight={600}>
                            {c.completionPct}%
                          </Text>
                        </Group>
                        <Progress
                          aria-label={`${c.title} completion rate`}
                          value={c.completionPct}
                          color="green"
                          size="sm"
                          radius="xl"
                        />
                      </Box>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </Paper>
      </Stack>
    </Layout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');

    const { analytics, trainingPrograms: topTrainingPrograms } = await backendForPage<{
      analytics: Analytics;
      trainingPrograms: TopTrainingProgram[];
    }>(context, '/api/lms/reports');

    return { props: { analytics, topTrainingPrograms } };
  },
});
