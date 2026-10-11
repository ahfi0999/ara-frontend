import { getHomeForPage } from '../lib/auth-utils';
import { useState } from 'react';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '@auth0/nextjs-auth0';
import { withPageAuthRequired } from '../lib/page-auth';
import {
  Box,
  Text,
  Tabs,
  SimpleGrid,
  Card,
  Group,
  Stack,
  Badge,
  Progress,
  Button,
  Grid,
} from '@mantine/core';
import { IconBook, IconAward, IconPlayerPlay } from '@tabler/icons-react';
import FionaLayout from '../components/FionaLayout';
import type { TraineeTrainingProgram } from '../types/backend';
import { backendForPage } from '../lib/backend';

type Props = { trainingPrograms: TraineeTrainingProgram[] };

function formatDate(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function EmptyState({ message }: { message: string }) {
  return (
    <Box py="xl">
      <Text size="sm" color="dimmed" align="center">
        {message}
      </Text>
    </Box>
  );
}

function TrainingProgramThumb({
  trainingProgram,
  badge,
  color,
}: {
  trainingProgram: TraineeTrainingProgram;
  badge: string;
  color: string;
}) {
  return (
    <Box sx={{ position: 'relative', height: 150, borderRadius: 8, overflow: 'hidden' }}>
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
        color={color}
        variant="filled"
        size="xs"
        sx={{ position: 'absolute', top: 8, left: 8 }}
      >
        {badge}
      </Badge>
    </Box>
  );
}

export default function MyTrainingPage({ trainingPrograms }: Props) {
  const [activeTab, setActiveTab] = useState<string | null>('in-progress');

  const inProgress = trainingPrograms.filter((c) => c.status === 'ACTIVE' && !c.accessRestricted);
  const completed = trainingPrograms.filter((c) => c.status === 'COMPLETED');
  const unavailable = trainingPrograms.filter(
    (c) => c.accessRestricted && c.status !== 'COMPLETED'
  );

  return (
    <FionaLayout
      title="My Training Catalog"
      subtitle="Manage your enrolled training programs, view training certificates, and resume active modules."
    >
      <Stack spacing="xl">
        <Tabs
          value={activeTab}
          onTabChange={setActiveTab}
          color="indigo"
          variant="outline"
          radius="md"
        >
          <Tabs.List>
            <Tabs.Tab value="in-progress" icon={<IconBook size={16} />}>
              In Progress ({inProgress.length})
            </Tabs.Tab>
            <Tabs.Tab value="completed" icon={<IconAward size={16} />}>
              Completed ({completed.length})
            </Tabs.Tab>
            <Tabs.Tab value="unavailable">Access unavailable ({unavailable.length})</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="unavailable" pt="xl">
            <Stack>
              {unavailable.length ? (
                unavailable.map((course) => (
                  <Card key={course.enrollmentId} withBorder radius="md" p="lg">
                    <Text weight={600}>{course.title}</Text>
                    <Text size="sm" color="dimmed">
                      Access is paused, expired, cancelled, or the course is archived. Contact your
                      administrator to review access.
                    </Text>
                    {course.expiresAt && (
                      <Text size="xs" mt="xs">
                        Expiry (UTC): {course.expiresAt.slice(0, 10)}
                      </Text>
                    )}
                  </Card>
                ))
              ) : (
                <EmptyState message="No unavailable courses." />
              )}
            </Stack>
          </Tabs.Panel>

          {/* In Progress */}
          <Tabs.Panel value="in-progress" pt="xl">
            {inProgress.length === 0 ? (
              <EmptyState message="You have no training programs in progress." />
            ) : (
              <SimpleGrid cols={2} breakpoints={[{ maxWidth: 'md', cols: 1 }]} spacing="xl">
                {inProgress.map((trainingProgram) => (
                  <Card
                    key={trainingProgram.enrollmentId}
                    p="lg"
                    radius="md"
                    withBorder
                    className="fiona-card fiona-card-interactive"
                  >
                    <Grid align="center" gutter="md">
                      <Grid.Col span={12} sm={5}>
                        <TrainingProgramThumb
                          trainingProgram={trainingProgram}
                          badge="In Progress"
                          color="indigo"
                        />
                      </Grid.Col>

                      <Grid.Col span={12} sm={7}>
                        <Stack spacing="xs">
                          <Text weight={700} size="md" color="slate.9" sx={{ lineHeight: 1.3 }}>
                            {trainingProgram.title}
                          </Text>
                          <Text size="xs" color="dimmed" lineClamp={2}>
                            {trainingProgram.description}
                          </Text>

                          <Box mt={4}>
                            <Group position="apart" mb={4}>
                              <Text size="xs" color="dimmed" weight={500}>
                                {trainingProgram.topicsCompleted} of {trainingProgram.topicCount}{' '}
                                lessons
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

                          <Group position="apart" mt={4}>
                            <Button
                              component={Link}
                              href={`/training-program/${trainingProgram.trainingProgramId}`}
                              size="xs"
                              radius="sm"
                              color="indigo"
                              leftIcon={<IconPlayerPlay size={14} />}
                            >
                              Continue
                            </Button>
                            <Button
                              component={Link}
                              href={`/training-program/progress/${trainingProgram.trainingProgramId}`}
                              size="xs"
                              radius="sm"
                              variant="subtle"
                              color="gray"
                            >
                              Curriculum
                            </Button>
                          </Group>
                        </Stack>
                      </Grid.Col>
                    </Grid>
                  </Card>
                ))}
              </SimpleGrid>
            )}
          </Tabs.Panel>

          {/* Completed */}
          <Tabs.Panel value="completed" pt="xl">
            {completed.length === 0 ? (
              <EmptyState message="You have not completed any training programs yet." />
            ) : (
              <SimpleGrid cols={2} breakpoints={[{ maxWidth: 'md', cols: 1 }]} spacing="xl">
                {completed.map((trainingProgram) => (
                  <Card
                    key={trainingProgram.enrollmentId}
                    p="lg"
                    radius="md"
                    withBorder
                    className="fiona-card"
                  >
                    <Grid align="center" gutter="md">
                      <Grid.Col span={12} sm={5}>
                        <TrainingProgramThumb
                          trainingProgram={trainingProgram}
                          badge="Completed"
                          color="green"
                        />
                      </Grid.Col>

                      <Grid.Col span={12} sm={7}>
                        <Stack spacing="xs">
                          <Text weight={700} size="md" color="slate.9" sx={{ lineHeight: 1.3 }}>
                            {trainingProgram.title}
                          </Text>
                          <Text size="xs" color="dimmed">
                            Finished:{' '}
                            <Text component="span" weight={600} color="slate.8">
                              {formatDate(trainingProgram.completedAt)}
                            </Text>
                          </Text>

                          {/*
                            A serial is shown only when a Certificate row really
                            exists. No serial is ever generated in the UI.
                          */}
                          {trainingProgram.trainingCertificateSerial ? (
                            <>
                              <Text size="xs" color="dimmed">
                                Serial: {trainingProgram.trainingCertificateSerial}
                              </Text>
                              <Button
                                component={Link}
                                href="/training-certificate-request"
                                size="xs"
                                radius="sm"
                                color="indigo"
                                variant="light"
                                leftIcon={<IconAward size={14} />}
                                mt="xs"
                              >
                                View Training Certificate
                              </Button>
                            </>
                          ) : (
                            <>
                              <Text size="xs" color="dimmed">
                                No training certificate issued yet.
                              </Text>
                              <Button
                                component={Link}
                                href="/training-certificate-request"
                                size="xs"
                                radius="sm"
                                color="indigo"
                                variant="light"
                                leftIcon={<IconAward size={14} />}
                                mt="xs"
                              >
                                Request Training Certificate
                              </Button>
                            </>
                          )}
                        </Stack>
                      </Grid.Col>
                    </Grid>
                  </Card>
                ))}
              </SimpleGrid>
            )}
          </Tabs.Panel>
        </Tabs>
      </Stack>
    </FionaLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    // Same as the dashboard: My Learning is a learner page.
    const home = await getHomeForPage(context);
    if (home !== '/dashboard') {
      return { redirect: { destination: home, permanent: false } };
    }

    const session = await getSession(context.req, context.res);
    const userId = session?.user?.sub as string | undefined;

    if (!userId) return { props: { trainingPrograms: [] } };

    const { trainingPrograms } = await backendForPage<{
      trainingPrograms: TraineeTrainingProgram[];
    }>(context, '/api/lms/trainee/dashboard');
    return { props: { trainingPrograms } };
  },
});
