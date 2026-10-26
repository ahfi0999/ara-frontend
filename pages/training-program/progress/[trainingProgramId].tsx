import { watchTime } from '../../../lib/watch-time';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '@auth0/nextjs-auth0';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { hasPermission } from '../../../lib/auth-utils';
import { ArrowLeft, Play } from 'lucide-react';
import FionaLayout from '../../../components/FionaLayout';
import type { TrainingProgress as Detail } from '../../../types/backend';
import { backendForPage } from '../../../lib/backend';
import css from '../../../styles/training-progress.module.css';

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
  const watched = watchTime(modules.reduce((sum, module) => sum + module.topics.reduce((total, topic) => total + topic.secondsWatched, 0), 0));
  const percent = Math.max(0, Math.min(100, Number.isFinite(progressPct) ? progressPct : 0));
  const complete = topicCount > 0 && topicsRemaining === 0;
  return (
    <FionaLayout>
      <div className={css.page}>
        <Link href="/my-training" className={css.back}>
          <ArrowLeft size={14} /> Back to My Training
        </Link>
        <section className={css.overview} aria-labelledby="progress-title">
          <div
            className={css.ring}
            role="progressbar"
            aria-label="Overall completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <svg viewBox="0 0 160 160" aria-hidden>
              <circle cx="80" cy="80" r="70" className={css.track} />
              <circle
                cx="80"
                cy="80"
                r="70"
                className={css.fill}
                pathLength="100"
                strokeDasharray={`${percent} 100`}
                style={{ opacity: percent ? 1 : 0 }}
              />
            </svg>
            <div className={css.ringLabel}>
              <strong>{Math.round(percent)}%</strong>
              <span>Overall completion</span>
            </div>
          </div>
          <div className={css.greeting}>
            <p className={css.eyebrow}>
              Training Progress &amp; Syllabus <span aria-hidden>&middot;</span> {title}
            </p>
            <h1 id="progress-title">
              {complete ? 'Well done' : topicsCompleted > 0 ? 'Keep going' : 'Ready when you are'}
              {userName ? (
                <>
                  ,<br />
                  {userName}
                </>
              ) : (
                '.'
              )}
            </h1>
            <p>
              {topicCount
                ? `You have completed ${topicsCompleted} of ${topicCount} lessons.`
                : 'Your trainer has not published any lessons yet.'}
            </p>
            <Link className={css.resume} href={`/training-program/${trainingProgramId}`}>
              <Play size={13} fill="currentColor" />
              {complete
                ? 'Review Training Program'
                : topicsCompleted
                ? 'Resume Training Program'
                : 'Start Training Program'}
            </Link>
          </div>
          <aside
            className={css.certificate}
            data-issued={Boolean(trainingCertificateSerial)}
            aria-label="Certificate status"
          >
            <span>
              {trainingCertificateSerial
                ? 'Training Certificate Issued'
                : 'Training Certificate Pending'}
            </span>
            {trainingCertificateSerial ? (
              <p>Serial: {trainingCertificateSerial}</p>
            ) : (
              <>
                <strong>{topicsRemaining}</strong>
                <p>
                  {topicsRemaining
                    ? `${topicsRemaining === 1 ? 'lesson' : 'lessons'} remaining`
                    : 'Awaiting issuance'}
                </p>
              </>
            )}
          </aside>
        </section>
        <dl className={css.metrics}>
          <div>
            <dd>
              {topicsCompleted} / {topicCount}
            </dd>
            <dt>Lessons completed</dt>
          </div>
          <div>
            <dd>{topicsRemaining}</dd>
            <dt>Lessons remaining</dt>
          </div>
          <div>
            <dd>
              {watched.value} <span>{watched.unit.startsWith('second') ? 'sec' : watched.unit.startsWith('minute') ? 'min' : 'hrs'}</span>
            </dd>
            <dt>Time watched</dt>
          </div>
        </dl>
        <section className={css.timeline} aria-labelledby="timeline-title">
          <h2 id="timeline-title">Detailed Module Timeline</h2>
          {modules.length === 0 ? (
            <p className={css.empty}>
              No modules have been published for this training program yet.
            </p>
          ) : (
            <ol className={css.moduleList}>
              {modules.map((module, index) => {
                const started = module.inProgress || module.topics.some((topic) => topic.started);
                const state = module.allComplete ? 'complete' : started ? 'progress' : 'pending';
                const pct = module.topicCount
                  ? Math.min(100, Math.max(0, (module.completedCount / module.topicCount) * 100))
                  : 0;
                const status = module.allComplete
                  ? `Completed - ${module.topicCount} lessons`
                  : started
                  ? `In Progress - ${module.completedCount} of ${module.topicCount} lessons done`
                  : module.topicCount
                  ? `Not started - ${module.topicCount} ${
                      module.topicCount === 1 ? 'lesson' : 'lessons'
                    }`
                  : 'No lessons yet';
                return (
                  <li key={module.id} data-state={state}>
                    <span className={css.marker} aria-hidden>
                      {index + 1}
                    </span>
                    <div className={css.moduleRow}>
                      <h3>{module.title}</h3>
                      <span className={css.status}>{status}</span>
                      <div
                        className={css.moduleTrack}
                        role="progressbar"
                        aria-label={`${module.title} completion`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(pct)}
                      >
                        <span style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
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
