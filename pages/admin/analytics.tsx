import React from 'react';
import { GetServerSidePropsContext } from 'next';
import { withPageAuthRequired } from '../../lib/page-auth';
import {
  Text,
  Paper,
  Group,
  Stack,
  SimpleGrid,
  Badge,
  Table,
  Title,
  Progress,
  Box,
} from '@mantine/core';
import { IconTrendingUp, IconClock, IconAward } from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import FionaLayout from '../../components/FionaLayout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import type { Analytics, TopTrainingProgram } from '../../types/backend';
import { backendForPage } from '../../lib/backend';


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
  return (
    <Layout
      title="Analytics & Platform Reports"
      subtitle="Track learning engagement, completion velocity, and top training program performance."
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
          <Title order={3} color="slate.9" mb="xs" sx={{ fontFamily: "'Instrument Serif', serif" }}>
            Top Performing Training Programs
          </Title>
          <Text size="xs" color="dimmed" mb="lg">
            Ranked by completed enrollments.
          </Text>

          {topTrainingPrograms.length === 0 ? (
            <Text size="sm" color="dimmed" py="lg" align="center">
              No training programs with enrollments yet.
            </Text>
          ) : (
            <Table highlightOnHover verticalSpacing="md">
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
                {topTrainingPrograms.map((c, idx) => (
                  <tr key={c.id}>
                    <td>
                      <Badge color="indigo" variant="filled" size="sm">
                        #{idx + 1}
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
                        <Progress value={c.completionPct} color="green" size="sm" radius="xl" />
                      </Box>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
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
      analytics: Analytics; trainingPrograms: TopTrainingProgram[];
    }>(context, '/api/lms/reports');

    return { props: { analytics, topTrainingPrograms } };
  },
});
