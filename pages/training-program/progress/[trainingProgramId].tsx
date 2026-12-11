import { watchTime } from '../../../lib/watch-time';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '../../../lib/auth/server';
import { Button } from '@mantine/core';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { hasPermission } from '../../../lib/auth-utils';
import { ArrowRight, Award, Check } from 'lucide-react';
import FionaLayout from '../../../components/FionaLayout';
import PageHeader from '../../../components/ui/PageHeader';
import type { TrainingProgress as Detail } from '../../../types/backend';
import { backendForPage } from '../../../lib/backend';
import ui from '../../../styles/learner-ui.module.css';
import css from '../../../styles/training-progress.module.css';

type Props = { detail: Detail; userName: string };
export default function TrainingProgramProgressPage({ detail, userName }: Props) {
  const {
    title,
    progressPct,
    topicCount,
    topicsCompleted,
    topicsRemaining,
    modules,
    trainingCertificateSerial,
    trainingProgramId,
  } = detail;
  const watched = watchTime(
    modules.reduce(
      (sum, module) =>
        sum + module.topics.reduce((total, topic) => total + topic.secondsWatched, 0),
      0
    )
  );
  const percent = Math.max(0, Math.min(100, Number.isFinite(progressPct) ? progressPct : 0));
  const complete = topicCount > 0 && topicsRemaining === 0;
  return (
    <FionaLayout>
      <PageHeader
        back={{ href: '/my-training', label: 'My Training' }}
        breadcrumbs={[
          { title: 'My Training', href: '/my-training' },
          { title, href: `/training-program/progress/${trainingProgramId}` },
        ]}
        eyebrow="Curriculum"
        title={title}
        actions={
          <Button
            component={Link}
            href={`/training-program/${trainingProgramId}`}
            size="md"
            rightIcon={<ArrowRight size={15} aria-hidden />}
            className={css.resume}
          >
            {complete
              ? 'Review Training Program'
              : topicsCompleted
              ? 'Resume Training Program'
              : 'Start Training Program'}
          </Button>
        }
      />

      <section className={`${ui.card} ${css.overview}`} aria-label="Training progress">
        <div
          className={css.ring}
          style={{ '--p': percent } as React.CSSProperties}
          role="progressbar"
          aria-label="Overall completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div>
            <strong>{Math.round(percent)}%</strong>
            <span>Overall completion</span>
          </div>
        </div>
        <dl className={css.metrics}>
          <div>
            <dt>Lessons completed</dt>
            <dd>
              {topicsCompleted} / {topicCount}
            </dd>
          </div>
          <div>
            <dt>Lessons remaining</dt>
            <dd>{topicsRemaining}</dd>
          </div>
          <div>
            <dt>Time watched</dt>
            <dd>
              {watched.value}{' '}
              <span>
                {watched.unit.startsWith('second')
                  ? 'sec'
                  : watched.unit.startsWith('minute')
                  ? 'min'
                  : 'hrs'}
              </span>
            </dd>
          </div>
        </dl>
        <aside
          className={css.certificate}
          data-issued={Boolean(trainingCertificateSerial)}
          aria-label="Certificate status"
        >
          <span
            className={ui.iconCircle}
            data-tone={trainingCertificateSerial ? 'green' : 'red'}
            aria-hidden
          >
            <Award size={22} strokeWidth={1.8} />
          </span>
          <strong>
            {trainingCertificateSerial
              ? 'Training Certificate Issued'
              : 'Training Certificate Pending'}
          </strong>
          {trainingCertificateSerial ? (
            <span>Serial: {trainingCertificateSerial}</span>
          ) : (
            <span>
              {topicsRemaining
                ? `${topicsRemaining} ${topicsRemaining === 1 ? 'lesson' : 'lessons'} remaining`
                : 'Awaiting issuance'}
            </span>
          )}
        </aside>
      </section>

      <section aria-labelledby="timeline-title">
        <h2 id="timeline-title" className={css.sectionTitle}>
          Detailed Module Timeline
        </h2>
        {modules.length === 0 ? (
          <p className={`${ui.card} ${css.empty}`}>
            No modules have been published for this training program yet.
          </p>
        ) : (
          <ol className={css.timeline}>
            {modules.map((module, index) => {
              const started = module.inProgress || module.topics.some((topic) => topic.started);
              const state = module.allComplete ? 'complete' : started ? 'progress' : 'pending';
              const pct = module.topicCount
                ? Math.min(100, Math.max(0, (module.completedCount / module.topicCount) * 100))
                : 0;
              const lessons = `${module.topicCount} ${
                module.topicCount === 1 ? 'lesson' : 'lessons'
              }`;
              return (
                <li key={module.id} data-state={state} className={css.item}>
                  <span className={css.marker} aria-hidden>
                    {module.allComplete ? <Check size={14} strokeWidth={3} /> : index + 1}
                  </span>
                  <div className={`${ui.card} ${css.moduleCard}`}>
                    <div className={css.moduleHead}>
                      <div>
                        <h3>
                          Module {index + 1}: {module.title}
                        </h3>
                        <span className={css.moduleMeta}>
                          {module.topicCount
                            ? `${lessons}${started ? ` · ${module.completedCount} completed` : ''}`
                            : 'No lessons yet'}
                        </span>
                      </div>
                      <span
                        className={ui.pill}
                        data-tone={module.allComplete ? 'green' : started ? 'navy' : undefined}
                      >
                        {module.allComplete ? 'Completed' : started ? 'In progress' : 'Not started'}
                      </span>
                    </div>
                    {started && !module.allComplete && (
                      <span
                        className={`${ui.track} ${css.moduleTrack}`}
                        role="progressbar"
                        aria-label={`${module.title} completion`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(pct)}
                      >
                        <span style={{ width: `${pct}%` }} />
                      </span>
                    )}
                    {module.topics.length > 0 && (
                      <ul className={css.lessons}>
                        {module.topics.map((topic) => {
                          const time = watchTime(topic.secondsWatched);
                          return (
                            <li key={topic.id}>
                              <span>{topic.title}</span>
                              {topic.completed ? (
                                <span className={ui.pill} data-tone="green">
                                  Completed
                                </span>
                              ) : topic.started ? (
                                <span className={css.lessonNote}>
                                  {time.value} {time.unit} watched
                                </span>
                              ) : (
                                <span className={css.lessonNote}>Not started yet</span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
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

    const detail = await backendForPage<Detail | null>(
      context,
      `/api/lms/trainee/training-programs/${trainingProgramId}/progress`
    );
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
