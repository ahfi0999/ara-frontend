import { getHomeForPage } from '../lib/auth-utils';
import { useState } from 'react';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '@auth0/nextjs-auth0';
import { withPageAuthRequired } from '../lib/page-auth';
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
  TextInput,
  SimpleGrid,
  Card,
  Divider,
} from '@mantine/core';
import {
  IconSearch,
  IconPlayerPlay,
  IconClock,
  IconAward,
  IconBook,
  IconArrowRight,
} from '@tabler/icons-react';
import FionaLayout from '../components/FionaLayout';
import type { TraineeTrainingProgram, TraineeStats, ResumeTarget } from '../types/backend';
import { backendForPage } from '../lib/backend';

interface DashboardProps {
  trainingPrograms: TraineeTrainingProgram[];
  stats: TraineeStats;
  resume: ResumeTarget;
  userName: string;
}

export default function TraineeDashboard({
  trainingPrograms,
  stats,
  resume,
  userName,
}: DashboardProps) {
  const [search, setSearch] = useState('');

  const filteredTrainingPrograms = search
    ? trainingPrograms.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()))
    : trainingPrograms;

  return (
    <FionaLayout
      title={userName ? `Welcome back, ${userName}` : 'Welcome back'}
      subtitle="Track your ongoing training programs, progress, and learning milestones."
    >
      <Stack spacing="xl">
        {/*
          "Continue where you left off" renders only when there is a real
          active enrollment to resume. It previously showed a hardcoded
          "Module 4 - Lesson 3" at 68% regardless of the learner's real state.
        */}
        {resume ? (
          <Paper
            p="xl"
            sx={{
              background: 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 60%, #103B54 100%)',
              color: '#FFFFFF',
              borderRadius: 16,
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 10px 30px rgba(15, 23, 42, 0.25)',
            }}
          >
            <Box
              sx={{
                position: 'absolute',
                top: '-30%',
                right: '-10%',
                width: 400,
                height: 400,
                borderRadius: '50%',
                background:
                  'radial-gradient(circle, rgba(99, 102, 241, 0.3) 0%, rgba(0,0,0,0) 70%)',
                pointerEvents: 'none',
              }}
            />

            <Grid align="center" gutter="xl" style={{ position: 'relative', zIndex: 2 }}>
              <Grid.Col span={12} md={7}>
                <Stack spacing="md">
                  <Group spacing="xs">
                    <Badge color="indigo" variant="filled" size="md">
                      IN PROGRESS
                    </Badge>
                    {resume.resumeModuleTitle && resume.resumeTopicTitle && (
                      <Text size="xs" color="indigo.2" weight={600}>
                        {resume.resumeModuleTitle} • {resume.resumeTopicTitle}
                      </Text>
                    )}
                  </Group>

                  <Title
                    order={2}
                    sx={{
                      color: '#FFFFFF',
                      fontSize: '1.75rem',
                      fontFamily: "'Instrument Serif', serif",
                    }}
                  >
                    {resume.title}
                  </Title>

                  <Box mt="xs">
                    <Group position="apart" mb={6}>
                      <Text size="xs" color="gray.4" weight={600}>
                        Training Completion Progress
                      </Text>
                      <Text size="xs" color="indigo.2" weight={700}>
                        {resume.progressPct}% Complete
                      </Text>
                    </Group>
                    <Progress
                      value={resume.progressPct}
                      color="indigo"
                      size="sm"
                      radius="xl"
                      sx={{ backgroundColor: 'rgba(255,255,255,0.15)' }}
                    />
                  </Box>

                  <Group spacing="md" mt="sm">
                    <Button
                      component={Link}
                      href={`/training-program/${resume.trainingProgramId}`}
                      size="md"
                      radius="md"
                      color="indigo"
                      leftIcon={<IconPlayerPlay size={18} />}
                      sx={{
                        backgroundColor: '#00AEEF',
                        '&:hover': { backgroundColor: '#007CB5' },
                        boxShadow: '0 4px 14px rgba(99, 102, 241, 0.4)',
                      }}
                    >
                      Continue Training Program
                    </Button>

                    <Button
                      component={Link}
                      href={`/training-program/progress/${resume.trainingProgramId}`}
                      variant="outline"
                      size="md"
                      radius="md"
                      sx={{
                        color: '#FFFFFF',
                        borderColor: 'rgba(255,255,255,0.2)',
                        '&:hover': { backgroundColor: 'rgba(255,255,255,0.08)' },
                      }}
                    >
                      View Curriculum
                    </Button>
                  </Group>
                </Stack>
              </Grid.Col>

              <Grid.Col span={12} md={5}>
                {resume.picture && (
                  <Box
                    sx={{
                      position: 'relative',
                      width: '100%',
                      height: 220,
                      borderRadius: 12,
                      overflow: 'hidden',
                      border: '2px solid rgba(255,255,255,0.15)',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resume.picture}
                      alt={resume.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </Box>
                )}
              </Grid.Col>
            </Grid>
          </Paper>
        ) : null}

        {/* Metric Quick Stats Cards */}
        <SimpleGrid cols={3} breakpoints={[{ maxWidth: 'md', cols: 1 }]}>
          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text
                  size="xs"
                  color="dimmed"
                  weight={600}
                  sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}
                >
                  Training Programs In Progress
                </Text>
                <Text size="xl" weight={800} color="slate.9" sx={{ fontSize: '1.75rem' }}>
                  {stats.inProgress} Active
                </Text>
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
                <IconBook size={24} />
              </Box>
            </Group>
          </Paper>

          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text
                  size="xs"
                  color="dimmed"
                  weight={600}
                  sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}
                >
                  Hours Completed
                </Text>
                <Text size="xl" weight={800} color="slate.9" sx={{ fontSize: '1.75rem' }}>
                  {stats.hoursWatched} Hrs
                </Text>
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
                <IconClock size={24} />
              </Box>
            </Group>
          </Paper>

          <Paper p="lg" radius="md" withBorder className="fiona-card">
            <Group position="apart">
              <Stack spacing={2}>
                <Text
                  size="xs"
                  color="dimmed"
                  weight={600}
                  sx={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}
                >
                  Training Certificates Earned
                </Text>
                <Text size="xl" weight={800} color="slate.9" sx={{ fontSize: '1.75rem' }}>
                  {stats.trainingCertificates} Issued
                </Text>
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

        {/* My Enrolled Courses Header & Grid */}
        <Box mt="md">
          <Group position="apart" mb="md">
            <Group spacing="xs">
              <Title order={3} color="slate.9" sx={{ fontFamily: "'Instrument Serif', serif" }}>
                My Training
              </Title>
              <Badge color="indigo" variant="light" size="lg">
                {filteredTrainingPrograms.length}
              </Badge>
            </Group>

            <TextInput
              placeholder="Filter training programs..."
              icon={<IconSearch size={16} />}
              size="xs"
              radius="md"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ width: 240 }}
            />
          </Group>

          {filteredTrainingPrograms.length === 0 ? (
            <Paper p="xl" radius="md" withBorder className="fiona-card">
              <Text size="sm" color="dimmed" align="center">
                {trainingPrograms.length === 0
                  ? 'You are not enrolled in any training programs yet.'
                  : 'No training programs match that filter.'}
              </Text>
            </Paper>
          ) : (
            <SimpleGrid
              cols={3}
              breakpoints={[
                { maxWidth: 'lg', cols: 2 },
                { maxWidth: 'sm', cols: 1 },
              ]}
              spacing="lg"
            >
              {filteredTrainingPrograms.map((trainingProgram) => (
                <Card
                  key={trainingProgram.enrollmentId}
                  p="md"
                  radius="md"
                  withBorder
                  className="fiona-card fiona-card-interactive"
                >
                  <Card.Section sx={{ position: 'relative', height: 160 }}>
                    {trainingProgram.picture ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={trainingProgram.picture}
                        alt={trainingProgram.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <Box sx={{ width: '100%', height: '100%', backgroundColor: '#E2E8F0' }} />
                    )}
                    <Badge
                      color={trainingProgram.status === 'COMPLETED' ? 'green' : 'indigo'}
                      variant="filled"
                      size="sm"
                      sx={{
                        position: 'absolute',
                        top: 12,
                        left: 12,
                        boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                      }}
                    >
                      {trainingProgram.accessRestricted
                        ? 'Access unavailable'
                        : trainingProgram.status}
                    </Badge>
                  </Card.Section>

                  <Stack spacing="xs" mt="md">
                    <Text
                      weight={700}
                      size="md"
                      color="slate.9"
                      sx={{ lineHeight: 1.3, minHeight: 44 }}
                    >
                      {trainingProgram.title}
                    </Text>
                    <Text size="xs" color="dimmed" lineClamp={2} sx={{ lineHeight: 1.4 }}>
                      {trainingProgram.description}
                    </Text>

                    <Box mt="xs">
                      <Group position="apart" mb={4}>
                        <Text size="xs" color="dimmed" weight={500}>
                          Progress
                        </Text>
                        <Text size="xs" weight={700} color="indigo">
                          {trainingProgram.progressPct}%
                        </Text>
                      </Group>
                      <Progress
                        value={trainingProgram.progressPct}
                        color="indigo"
                        size="xs"
                        radius="xl"
                      />
                    </Box>

                    <Divider my={6} color="gray.1" />

                    <Group position="apart" align="center">
                      <Group spacing={6}>
                        <IconClock size={14} color="#64748B" />
                        <Text size="xs" color="dimmed">
                          {trainingProgram.moduleCount}{' '}
                          {trainingProgram.moduleCount === 1 ? 'Module' : 'Modules'}
                        </Text>
                      </Group>

                      {trainingProgram.accessRestricted ? (
                        <Text size="xs" color="orange">
                          Contact admin to review access
                        </Text>
                      ) : (
                        <Button
                          component={Link}
                          href={`/training-program/${trainingProgram.trainingProgramId}`}
                          size="xs"
                          radius="sm"
                          color="indigo"
                          variant="light"
                          rightIcon={<IconArrowRight size={14} />}
                        >
                          Resume
                        </Button>
                      )}
                    </Group>
                  </Stack>
                </Card>
              ))}
            </SimpleGrid>
          )}
        </Box>
      </Stack>
    </FionaLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    // Admins are staff, not learners. Send them to the portal they actually
    // work in rather than an empty My Learning page.
    const home = await getHomeForPage(context);
    if (home !== '/dashboard') {
      return { redirect: { destination: home, permanent: false } };
    }

    const session = await getSession(context.req, context.res);
    const user = session?.user;
    const userId = user?.sub as string | undefined;

    if (!userId) {
      return {
        props: {
          trainingPrograms: [],
          stats: {
            totalTrainingPrograms: 0,
            inProgress: 0,
            completed: 0,
            trainingCertificates: 0,
            hoursWatched: 0,
            lastActivityAt: null,
          },
          resume: null,
          userName: '',
        },
      };
    }

    const data = await backendForPage<Omit<DashboardProps, 'userName'>>(
      context,
      '/api/lms/trainee/dashboard'
    );

    return {
      props: {
        ...data,
        userName: (user?.name as string) || (user?.nickname as string) || '',
      },
    };
  },
});
