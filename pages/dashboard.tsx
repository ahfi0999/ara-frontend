import { watchTime } from '../lib/watch-time';
import { getHomeForPage } from '../lib/auth-utils';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '@auth0/nextjs-auth0';
import { withPageAuthRequired } from '../lib/page-auth';
import {
  IconArrowRight,
  IconAward,
  IconBook,
  IconClock,
  IconFlag,
  IconPlayerPlayFilled,
} from '@tabler/icons-react';
import FionaLayout from '../components/FionaLayout';
import CourseCover from '../components/ui/CourseCover';
import { Eyebrow, SearchField } from '../components/ui/Patterns';
import usePersistentState from '../lib/use-persistent-state';
import { notStarted, programStatus } from '../components/learner/program-status';
import css from '../styles/trainee-dashboard.module.css';
import ui from '../styles/learner-ui.module.css';
import type { TraineeTrainingProgram, TraineeStats, ResumeTarget } from '../types/backend';
import { backendForPage } from '../lib/backend';
import BatchAnnouncements from '../components/learner/BatchAnnouncements';
import ClassRecordings from '../components/learner/ClassRecordings';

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
  const [search, setSearch] = usePersistentState('learner-dashboard-search', '');
  const watched = watchTime(stats.secondsWatched ?? stats.hoursWatched * 3600);
  const firstName = userName.trim().split(/\s+/)[0] || '';

  const filteredTrainingPrograms = search
    ? trainingPrograms.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()))
    : trainingPrograms;

  return (
    <FionaLayout>
      <header className="ui-page-header">
        <div>
          <Eyebrow>My learning</Eyebrow>
          <h1>
            Welcome back
            {firstName ? (
              <>
                , <span className={ui.underline}>{firstName}</span>
              </>
            ) : null}
          </h1>
        </div>
      </header>

      <ul className={css.stats} aria-label="Your progress">
        <li className={`${ui.card} ${css.stat}`}>
          <span className={ui.iconCircle} data-tone="navy" aria-hidden="true">
            <IconBook size={22} stroke={1.8} />
          </span>
          <div>
            <strong className={css.statValue}>{stats.inProgress}</strong>
            <span className={css.statLabel}>training programs in progress</span>
          </div>
        </li>
        <li className={`${ui.card} ${css.stat}`}>
          <span className={ui.iconCircle} aria-hidden="true">
            <IconClock size={22} stroke={1.8} />
          </span>
          <div>
            <strong className={css.statValue}>{watched.value}</strong>
            <span className={css.statLabel}>{watched.unit} watched</span>
          </div>
        </li>
        <li className={`${ui.card} ${css.stat}`}>
          <span className={ui.iconCircle} data-tone="red" aria-hidden="true">
            <IconAward size={22} stroke={1.8} />
          </span>
          <div>
            <strong className={css.statValue}>{stats.trainingCertificates}</strong>
            <span className={css.statLabel}>
              training {stats.trainingCertificates === 1 ? 'certificate' : 'certificates'} earned
            </span>
          </div>
        </li>
      </ul>

      {resume ? <ResumeHero resume={resume} /> : null}

      <BatchAnnouncements />
      <ClassRecordings />

      <section aria-labelledby="my-training-title">
        <div className={css.shelfHead}>
          <h2 id="my-training-title" className={css.shelfTitle}>
            My Training
            <span className={css.shelfCount}>{filteredTrainingPrograms.length}</span>
          </h2>
          <SearchField
            className={css.filter}
            aria-label="Filter training programs"
            placeholder="Filter training programs"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
          />
        </div>
        {filteredTrainingPrograms.length === 0 ? (
          <p className={css.empty}>
            {trainingPrograms.length === 0
              ? 'You are not enrolled in any training programs yet.'
              : 'No training programs match that filter.'}
          </p>
        ) : (
          <div className={ui.courseGrid}>
            {filteredTrainingPrograms.map((trainingProgram, index) => (
              <ProgramCard
                key={trainingProgram.enrollmentId}
                program={trainingProgram}
                index={index}
              />
            ))}
          </div>
        )}
      </section>
    </FionaLayout>
  );
}

/** "Continue where you left off": only rendered when there is a real enrollment to resume. */
function ResumeHero({ resume }: { resume: NonNullable<ResumeTarget> }) {
  const pct = Math.max(0, Math.min(100, resume.progressPct));
  return (
    <section className={css.resume} aria-label="Continue where you left off">
      <div className={css.resumeMedia}>
        <CourseCover title={resume.title} picture={resume.picture} iconOnly />
      </div>
      <div className={css.resumeBody}>
        <div className={css.resumeMeta}>
          <span className={css.resumeBadge}>In progress</span>
          {resume.resumeModuleTitle && resume.resumeTopicTitle && (
            <span>
              {resume.resumeModuleTitle}: {resume.resumeTopicTitle}
            </span>
          )}
        </div>
        <h2 className={css.resumeTitle}>{resume.title}</h2>
        <div>
          <div className={css.progressRow}>
            <span>Training completion progress</span>
            <strong>{resume.progressPct}% complete</strong>
          </div>
          <div
            className={css.resumeTrack}
            role="progressbar"
            aria-label={`${resume.title} completion`}
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className={css.resumeActions}>
          <Link href={`/training-program/${resume.trainingProgramId}`} className={css.continue}>
            <IconPlayerPlayFilled size={16} aria-hidden />
            Continue Training Program
          </Link>
          <Link
            href={`/training-program/progress/${resume.trainingProgramId}`}
            className={css.curriculum}
          >
            View Curriculum
          </Link>
        </div>
      </div>
    </section>
  );
}

function ProgramCard({ program, index }: { program: TraineeTrainingProgram; index: number }) {
  const status = programStatus(program);
  const fresh = notStarted(program);
  return (
    <article className={ui.courseCard} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
      <div className={ui.courseMedia}>
        <CourseCover title={program.title} picture={program.picture} />
        <span className={ui.pill} data-tone={status.tone}>
          {status.label}
        </span>
      </div>
      <div className={ui.courseBody}>
        <div className={ui.courseMeta}>
          <span>
            {program.moduleCount} {program.moduleCount === 1 ? 'Module' : 'Modules'}
          </span>
        </div>
        <h3 className={ui.courseTitle}>{program.title}</h3>
        {program.description && <p className={ui.courseDesc}>{program.description}</p>}
        <div className={ui.courseFoot}>
          {program.accessRestricted ? (
            <span className={ui.stateNote}>Contact admin to review access</span>
          ) : fresh ? (
            <span className={ui.stateNote}>
              <IconFlag size={15} aria-hidden />
              Ready to start
            </span>
          ) : (
            <div className={ui.progress}>
              <span
                className={ui.track}
                role="progressbar"
                aria-label={`${program.title} progress`}
                aria-valuenow={program.progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${program.progressPct}%` }} />
              </span>
              {program.progressPct}%
            </div>
          )}
          {!program.accessRestricted && (
            <Link href={`/training-program/${program.trainingProgramId}`} className={ui.ghostLink}>
              {fresh ? 'Start' : 'Resume'}
              <IconArrowRight size={15} aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </article>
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
