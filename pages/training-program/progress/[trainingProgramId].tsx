import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '@auth0/nextjs-auth0';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { hasPermission } from '../../../lib/auth-utils';
import {
  Box,
  Grid,
  Title,
  Text,
  Paper,
  Group,
  Stack,
  Button,
  Progress,
  Badge,
  SimpleGrid,
  Timeline,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconCheck,
  IconClock,
  IconAward,
  IconBook,
  IconPlayerPlay,
  IconCircleDashed,
} from '@tabler/icons-react';
import FionaLayout from '../../../components/FionaLayout';
import type { TrainingProgress as Detail } from '../../../types/backend';
import { backendForPage } from '../../../lib/backend';


type Props = { detail: Detail; userName: string };

export default function TrainingProgramProgressPage({ detail, userName }: Props) {
  const {
    title,
    progressPct,
    topicCount,
    topicsCompleted,
    topicsRemaining,
    hoursWatched,
    modules,
    trainingCertificateSerial,
    trainingProgramId,
  } = detail;

  // The timeline's active index is the first module that is not fully complete.
  const activeIndex = modules.findIndex((m) => !m.allComplete);

  return (
    <FionaLayout title="Training Progress & Syllabus" subtitle={title}>
      <Stack spacing="xl">
        <Group position="apart">
          <Button
            component={Link}
            href="/my-training"
            variant="subtle"
            color="gray"
            leftIcon={<IconArrowLeft size={16} />}
            size="xs"
          >
            Back to My Training
          </Button>

          <Button
            component={Link}
            href={`/training-program/${trainingProgramId}`}
            color="indigo"
            size="sm"
            radius="md"
            leftIcon={<IconPlayerPlay size={16} />}
          >
            {topicsCompleted === 0 ? 'Start Training Program' : 'Resume Training Program'}
          </Button>
        </Group>

        {/* Overall Completion Card */}
        <Paper
          p="xl"
          radius="md"
          withBorder
          className="fiona-card"
          sx={{ background: 'linear-gradient(135deg, #FFFFFF 0%, #EDF8FE 100%)' }}
        >
          <Grid align="center" gutter="xl">
            <Grid.Col span={12} md={8}>
              <Stack spacing="sm">
                <Badge color="indigo" size="lg" radius="sm">
                  {progressPct}% OVERALL COMPLETION
                </Badge>
                <Title order={2} color="slate.9" sx={{ fontFamily: "'Instrument Serif', serif" }}>
                  {topicsCompleted === 0
                    ? `Ready when you are${userName ? `, ${userName}` : ''}`
                    : `Keep going${userName ? `, ${userName}` : ''}`}
                </Title>
                <Text size="sm" color="dimmed" sx={{ maxWidth: 500 }}>
                  {topicCount === 0
                    ? 'This training program has no lessons published yet.'
                    : `You have completed ${topicsCompleted} of ${topicCount} lessons.`}
                </Text>

                <Box mt="xs">
                  <Progress value={progressPct} color="indigo" size="md" radius="xl" />
                </Box>
              </Stack>
            </Grid.Col>

            <Grid.Col span={12} md={4}>
              <Paper
                p="md"
                radius="md"
                withBorder
                sx={{ backgroundColor: '#FFFFFF', textAlign: 'center' }}
              >
                <Stack spacing="xs" align="center">
                  <Box
                    sx={{
                      width: 54,
                      height: 54,
                      borderRadius: '50%',
                      backgroundColor: trainingCertificateSerial ? '#ECFDF5' : '#FEF3C7',
                      color: trainingCertificateSerial ? '#059669' : '#D97706',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconAward size={30} />
                  </Box>
                  <Text size="sm" weight={700} color="slate.9">
                    {trainingCertificateSerial
                      ? 'Training Certificate Issued'
                      : 'Training Certificate Pending'}
                  </Text>
                  <Text size="xs" color="dimmed">
                    {trainingCertificateSerial
                      ? `Serial: ${trainingCertificateSerial}`
                      : topicsRemaining > 0
                      ? `${topicsRemaining} lesson${topicsRemaining === 1 ? '' : 's'} remaining`
                      : 'Awaiting issuance'}
                  </Text>
                </Stack>
              </Paper>
            </Grid.Col>
          </Grid>
        </Paper>

        {/* Metrics Grid */}
        <SimpleGrid cols={3} breakpoints={[{ maxWidth: 'sm', cols: 1 }]}>
          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text size="xs" color="dimmed" weight={600}>
                  LESSONS COMPLETED
                </Text>
                <Text size="xl" weight={800} color="slate.9">
                  {topicsCompleted} / {topicCount}
                </Text>
              </Stack>
              <IconBook size={28} color="#007CB5" />
            </Group>
          </Paper>

          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text size="xs" color="dimmed" weight={600}>
                  LESSONS REMAINING
                </Text>
                <Text size="xl" weight={800} color="slate.9">
                  {topicsRemaining}
                </Text>
              </Stack>
              <IconCircleDashed size={28} color="#059669" />
            </Group>
          </Paper>

          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text size="xs" color="dimmed" weight={600}>
                  TIME WATCHED
                </Text>
                <Text size="xl" weight={800} color="slate.9">
                  {hoursWatched} Hrs
                </Text>
              </Stack>
              <IconClock size={28} color="#D97706" />
            </Group>
          </Paper>
        </SimpleGrid>

        {/* Detailed Timeline Breakdown */}
        <Paper p="xl" radius="md" withBorder className="fiona-card">
          <Title order={3} color="slate.9" mb="lg" sx={{ fontFamily: "'Instrument Serif', serif" }}>
            Detailed Module Timeline
          </Title>

          {modules.length === 0 ? (
            <Text size="sm" color="dimmed">
              No modules have been published for this training program yet.
            </Text>
          ) : (
            <Timeline
              active={activeIndex === -1 ? modules.length : activeIndex}
              bulletSize={28}
              color="indigo"
            >
              {modules.map((m) => (
                <Timeline.Item
                  key={m.id}
                  bullet={
                    m.allComplete ? (
                      <IconCheck size={16} />
                    ) : m.inProgress ? (
                      <IconPlayerPlay size={16} />
                    ) : (
                      <IconCircleDashed size={16} />
                    )
                  }
                  title={m.title}
                >
                  {m.allComplete ? (
                    <Text color="dimmed" size="xs">
                      {m.completedCount} of {m.topicCount} lessons • 100%
                    </Text>
                  ) : m.inProgress ? (
                    <Text color="indigo" size="xs" weight={600}>
                      In Progress • {m.completedCount} of {m.topicCount} lessons done
                    </Text>
                  ) : (
                    <Text color="dimmed" size="xs">
                      {m.topicCount === 0
                        ? 'No lessons yet'
                        : `Not started • ${m.topicCount} lesson${m.topicCount === 1 ? '' : 's'}`}
                    </Text>
                  )}
                </Timeline.Item>
              ))}
            </Timeline>
          )}
        </Paper>
      </Stack>
    </FionaLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    if (!(await hasPermission(context, 'read:my-training'))) return { notFound: true };
    const session = await getSession(context.req, context.res);
    const userId = session?.user?.sub as string | undefined;
    const trainingProgramId = Number(context.params?.trainingProgramId);

    if (!userId || !Number.isInteger(trainingProgramId)) return { notFound: true };

    const detail = await backendForPage<Detail | null>(context,
      `/api/lms/trainee/training-programs/${trainingProgramId}/progress`);
    // Not enrolled (or no such course) - do not render someone else's syllabus.
    if (!detail) return { notFound: true };

    return {
      props: {
        detail,
        userName: (session?.user?.name as string) || (session?.user?.nickname as string) || '',
      },
    };
  },
});
