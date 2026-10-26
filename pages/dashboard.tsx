import { watchTime } from '../lib/watch-time';
import { getHomeForPage } from '../lib/auth-utils';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { GetServerSidePropsContext } from 'next';
import { getSession } from '@auth0/nextjs-auth0';
import { withPageAuthRequired } from '../lib/page-auth';
import { TextInput } from '@mantine/core';
import { IconSearch, IconPlayerPlay, IconArrowRight } from '@tabler/icons-react';
import FionaLayout from '../components/FionaLayout';
import css from '../styles/trainee-dashboard.module.css';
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
  const watched = watchTime(stats.secondsWatched ?? stats.hoursWatched * 3600);

  const filteredTrainingPrograms = search
    ? trainingPrograms.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()))
    : trainingPrograms;

  return (
    <FionaLayout
      title={userName ? `Welcome back, ${userName}` : 'Welcome back'}
      subtitle="Track your ongoing training programs, progress, and learning milestones."
    >
      {resume ? <ResumeHero resume={resume} /> : null}

      <ul className={css.stats} aria-label="Your progress">
        <li className={css.stat}>
          <span className={css.statValue}>{stats.inProgress}</span>
          <span className={css.statLabel}>training programs in progress</span>
        </li>
        <li className={css.stat}>
          <span className={css.statValue}>{watched.value}</span>
          <span className={css.statLabel}>{watched.unit} watched</span>
        </li>
        <li className={css.stat}>
          <span className={css.statValue}>{stats.trainingCertificates}</span>
          <span className={css.statLabel}>
            training {stats.trainingCertificates === 1 ? 'certificate' : 'certificates'} earned
          </span>
        </li>
      </ul>

      <section aria-labelledby="my-training-title">
        <div className={css.shelfHead}>
          <h2 id="my-training-title" className={css.shelfTitle}>
            My Training
          </h2>
          <span className={css.shelfCount}>{filteredTrainingPrograms.length}</span>
          <TextInput
            className={css.filter}
            aria-label="Filter training programs"
            placeholder="Filter training programs"
            icon={<IconSearch size={16} />}
            radius="xl"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {filteredTrainingPrograms.length === 0 ? (
          <p className={css.empty}>
            {trainingPrograms.length === 0
              ? 'You are not enrolled in any training programs yet.'
              : 'No training programs match that filter.'}
          </p>
        ) : (
          <div className={css.shelf}>
            {filteredTrainingPrograms.map((trainingProgram, index) => (
              <CourseCover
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

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    !!window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** "Continue where you left off": only rendered when there is a real enrollment to resume. */
function ResumeHero({ resume }: { resume: NonNullable<ResumeTarget> }) {
  const ref = useRef<HTMLElement>(null);
  const move = (e: React.PointerEvent<HTMLElement>) => {
    if (!ref.current || prefersReducedMotion()) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty('--px', `${(-x * 18).toFixed(1)}px`);
    ref.current.style.setProperty('--py', `${(-y * 12).toFixed(1)}px`);
  };
  const leave = () => {
    ref.current?.style.setProperty('--px', '0px');
    ref.current?.style.setProperty('--py', '0px');
  };
  const pct = Math.max(0, Math.min(100, resume.progressPct));
  return (
    <section
      ref={ref}
      className={css.hero}
      aria-label="Continue where you left off"
      onPointerMove={move}
      onPointerLeave={leave}
    >
      {resume.picture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={resume.picture} alt="" className={css.heroImage} />
      ) : null}
      <span aria-hidden className={css.heroShade} />
      <div className={css.heroBody}>
        <div className={css.heroMeta}>
          <span className={css.heroBadge}>In progress</span>
          {resume.resumeModuleTitle && resume.resumeTopicTitle && (
            <span>
              {resume.resumeModuleTitle}: {resume.resumeTopicTitle}
            </span>
          )}
        </div>
        <h2 className={css.heroTitle}>{resume.title}</h2>
        <div className={css.progressRow}>
          <span>Training completion progress</span>
          <strong>{resume.progressPct}% complete</strong>
        </div>
        <div
          className={css.progressTrack}
          role="progressbar"
          aria-label={`${resume.title} completion`}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className={css.progressFill} style={{ width: `${pct}%` }} />
          {pct > 0 && pct < 100 && <span className={css.progressNow} style={{ left: `${pct}%` }} />}
        </div>
        <div className={css.heroActions}>
          <Link href={`/training-program/${resume.trainingProgramId}`} className={css.continue}>
            <IconPlayerPlay size={18} aria-hidden />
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

/** A course cover that leans toward the pointer and catches the light. */
function CourseCover({ program, index }: { program: TraineeTrainingProgram; index: number }) {
  const ref = useRef<HTMLElement>(null);
  const [tilting, setTilting] = useState(false);
  const move = (e: React.PointerEvent<HTMLElement>) => {
    if (!ref.current || prefersReducedMotion() || e.pointerType === 'touch') return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const s = ref.current.style;
    s.setProperty('--rx', `${((0.5 - y) * 14).toFixed(2)}deg`);
    s.setProperty('--ry', `${((x - 0.5) * 18).toFixed(2)}deg`);
    s.setProperty('--tz', '24px');
    s.setProperty('--gx', `${Math.round(x * 100)}%`);
    s.setProperty('--gy', `${Math.round(y * 100)}%`);
    s.setProperty('--glare', '0.22');
    if (!tilting) setTilting(true);
  };
  const leave = () => {
    const s = ref.current?.style;
    if (!s) return;
    ['--rx', '--ry'].forEach((p) => s.setProperty(p, '0deg'));
    s.setProperty('--tz', '0px');
    s.setProperty('--glare', '0');
    setTilting(false);
  };
  const done = program.status === 'COMPLETED';
  return (
    <article
      ref={ref}
      className={css.cover}
      data-tilting={tilting || undefined}
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
      onPointerMove={move}
      onPointerLeave={leave}
    >
      {program.picture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={program.picture} alt="" className={css.coverImage} />
      ) : null}
      <span aria-hidden className={css.coverShade} />
      <span aria-hidden className={css.coverGlare} />
      <span
        className={css.coverStatus}
        data-done={done || undefined}
        data-restricted={program.accessRestricted || undefined}
      >
        {program.accessRestricted ? 'Access unavailable' : program.status}
      </span>
      <div className={css.coverBody}>
        <span className={css.coverModules}>
          {program.moduleCount} {program.moduleCount === 1 ? 'Module' : 'Modules'}
        </span>
        <h3 className={css.coverTitle}>{program.title}</h3>
        {program.description && <p className={css.coverDescription}>{program.description}</p>}
        <div className={css.coverProgress}>
          <span
            className={css.coverTrack}
            role="progressbar"
            aria-label={`${program.title} progress`}
            aria-valuenow={program.progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span className={css.coverFill} style={{ width: `${program.progressPct}%` }} />
          </span>
          {program.progressPct}%
        </div>
        {program.accessRestricted ? (
          <span className={css.coverRestricted}>Contact admin to review access</span>
        ) : (
          <Link href={`/training-program/${program.trainingProgramId}`} className={css.coverAction}>
            Resume
            <IconArrowRight size={14} aria-hidden />
          </Link>
        )}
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
