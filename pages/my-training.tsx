import { getHomeForPage } from '../lib/auth-utils';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '@auth0/nextjs-auth0';
import { withPageAuthRequired } from '../lib/page-auth';
import { Button, Tabs } from '@mantine/core';
import { IconAward, IconBook, IconFlag, IconPlayerPlayFilled } from '@tabler/icons-react';
import FionaLayout from '../components/FionaLayout';
import CourseCover from '../components/ui/CourseCover';
import { EmptyState, Eyebrow } from '../components/ui/Patterns';
import usePersistentState from '../lib/use-persistent-state';
import { notStarted } from '../components/learner/program-status';
import ui from '../styles/learner-ui.module.css';
import css from '../styles/my-training.module.css';
import type { TraineeTrainingProgram } from '../types/backend';
import { backendForPage } from '../lib/backend';

type Props = { trainingPrograms: TraineeTrainingProgram[] };

function formatDate(iso: string | null, timeZone?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  });
}

function Empty({ title, description }: { title: string; description?: string }) {
  return (
    <div className={`${ui.card} ${css.empty}`}>
      <EmptyState
        title={title}
        description={description}
        icon={<IconAward size={24} stroke={1.6} />}
      />
    </div>
  );
}

function SideCard({
  trainingProgram,
  children,
}: {
  trainingProgram: TraineeTrainingProgram;
  children: React.ReactNode;
}) {
  return (
    <article className={`${ui.courseCard} ${css.sideCard}`}>
      <div className={css.sideMedia}>
        <CourseCover title={trainingProgram.title} picture={trainingProgram.picture} iconOnly />
      </div>
      <div className={`${ui.courseBody} ${css.sideBody}`}>
        <h2 className={ui.courseTitle}>{trainingProgram.title}</h2>
        {children}
      </div>
    </article>
  );
}

export default function MyTrainingPage({ trainingPrograms }: Props) {
  const [activeTab, setActiveTab] = usePersistentState<string | null>(
    'my-training-tab',
    'in-progress'
  );

  const inProgress = trainingPrograms.filter((c) => c.status === 'ACTIVE' && !c.accessRestricted);
  const completed = trainingPrograms.filter((c) => c.status === 'COMPLETED');
  const unavailable = trainingPrograms.filter(
    (c) => c.accessRestricted && c.status !== 'COMPLETED'
  );

  return (
    <FionaLayout>
      <header className="ui-page-header">
        <div>
          <Eyebrow>Training catalog</Eyebrow>
          <h1>
            My Training <span className={ui.underline}>Catalog</span>
          </h1>
        </div>
      </header>

      <Tabs value={activeTab} onTabChange={setActiveTab} className={css.tabs}>
        <Tabs.List aria-label="Filter training">
          <Tabs.Tab value="in-progress" icon={<IconBook size={16} />}>
            In progress <span className={css.count}>{inProgress.length}</span>
          </Tabs.Tab>
          <Tabs.Tab value="completed" icon={<IconAward size={16} />}>
            Completed <span className={css.count}>{completed.length}</span>
          </Tabs.Tab>
          <Tabs.Tab value="unavailable">
            Access unavailable <span className={css.count}>{unavailable.length}</span>
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="unavailable" pt="xl">
          {unavailable.length ? (
            <div className={css.grid}>
              {unavailable.map((course) => (
                <SideCard key={course.enrollmentId} trainingProgram={course}>
                  <span className={ui.pill} data-tone="red">
                    Access unavailable
                  </span>
                  <p className={ui.courseDesc}>
                    Access is paused, expired, cancelled, or the course is archived. Contact your
                    administrator to review access.
                  </p>
                  {course.expiresAt && (
                    <span className={css.meta}>
                      Expiry (UTC): <strong>{formatDate(course.expiresAt, 'UTC')}</strong>
                    </span>
                  )}
                </SideCard>
              ))}
            </div>
          ) : (
            <Empty title="No unavailable courses." />
          )}
        </Tabs.Panel>

        {/* In Progress */}
        <Tabs.Panel value="in-progress" pt="xl">
          {inProgress.length === 0 ? (
            <Empty title="You have no training programs in progress." />
          ) : (
            <div className={css.grid}>
              {inProgress.map((trainingProgram) => {
                const fresh = notStarted(trainingProgram);
                return (
                  <SideCard key={trainingProgram.enrollmentId} trainingProgram={trainingProgram}>
                    {trainingProgram.description && (
                      <p className={ui.courseDesc}>{trainingProgram.description}</p>
                    )}
                    {fresh ? (
                      <span className={ui.stateNote}>
                        <IconFlag size={15} aria-hidden />
                        Ready to start: {trainingProgram.topicCount}{' '}
                        {trainingProgram.topicCount === 1 ? 'lesson' : 'lessons'} waiting for you
                      </span>
                    ) : (
                      <div>
                        <div className={css.progressHead}>
                          <span>
                            {trainingProgram.topicsCompleted} of {trainingProgram.topicCount}{' '}
                            lessons
                          </span>
                          <strong>{trainingProgram.progressPct}%</strong>
                        </div>
                        <span
                          className={ui.track}
                          role="progressbar"
                          aria-label={`${trainingProgram.title} progress`}
                          aria-valuenow={trainingProgram.progressPct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <span style={{ width: `${trainingProgram.progressPct}%` }} />
                        </span>
                      </div>
                    )}
                    <div className={css.actions}>
                      <Button
                        component={Link}
                        href={`/training-program/${trainingProgram.trainingProgramId}`}
                        size="xs"
                        className={css.smallBtn}
                        leftIcon={<IconPlayerPlayFilled size={14} />}
                      >
                        {fresh ? 'Start' : 'Continue'}
                      </Button>
                      <Button
                        component={Link}
                        href={`/training-program/progress/${trainingProgram.trainingProgramId}`}
                        size="xs"
                        variant="default"
                        className={css.smallBtn}
                      >
                        View curriculum
                      </Button>
                    </div>
                  </SideCard>
                );
              })}
            </div>
          )}
        </Tabs.Panel>

        {/* Completed */}
        <Tabs.Panel value="completed" pt="xl">
          {completed.length === 0 ? (
            <Empty
              title="You have not completed any training programs yet."
              description="Completed training programs and their certificates appear here."
            />
          ) : (
            <div className={css.grid}>
              {completed.map((trainingProgram) => (
                <SideCard key={trainingProgram.enrollmentId} trainingProgram={trainingProgram}>
                  <span className={ui.pill} data-tone="green">
                    Completed
                  </span>
                  <span className={css.meta}>
                    Finished: <strong>{formatDate(trainingProgram.completedAt)}</strong>
                  </span>

                  {/*
                    A serial is shown only when a Certificate row really
                    exists. No serial is ever generated in the UI.
                  */}
                  {trainingProgram.trainingCertificateSerial ? (
                    <>
                      <span className={css.meta}>
                        Serial: {trainingProgram.trainingCertificateSerial}
                      </span>
                      <div className={css.actions}>
                        <Button
                          component={Link}
                          href="/training-certificate-request"
                          size="xs"
                          variant="light"
                          className={css.smallBtn}
                          leftIcon={<IconAward size={14} />}
                        >
                          View Training Certificate
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className={css.meta}>No training certificate issued yet.</span>
                      <div className={css.actions}>
                        <Button
                          component={Link}
                          href="/training-certificate-request"
                          size="xs"
                          variant="light"
                          className={css.smallBtn}
                          leftIcon={<IconAward size={14} />}
                        >
                          Request Training Certificate
                        </Button>
                      </div>
                    </>
                  )}
                </SideCard>
              ))}
            </div>
          )}
        </Tabs.Panel>
      </Tabs>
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
