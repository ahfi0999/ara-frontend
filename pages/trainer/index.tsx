import { Alert, Button } from '@mantine/core';
import Link from 'next/link';
import { IconClock } from '@tabler/icons-react';
import { withPageAuthRequired } from '../../lib/page-auth';
import { DataTable, EmptyState, Eyebrow, StatusBadge } from '../../components/ui/Patterns';
import FionaLayout from '../../components/FionaLayout';
import WelcomeCard from '../../components/ui/WelcomeCard';
import CourseCover from '../../components/ui/CourseCover';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import type { TrainerOverview as Props } from '../../types/backend';
import { backendForPage } from '../../lib/backend';
import ui from '../../styles/learner-ui.module.css';
import css from '../../styles/trainer.module.css';
import TrainerBatches from '../../components/trainer/TrainerBatches';
import ClassRecordings from '../../components/learner/ClassRecordings';

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (
    (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
  ).toUpperCase();
}

function label(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export default function TrainerPage({ profile, programs }: Props) {
  return (
    <FionaLayout>
      <header className="ui-page-header">
        <div>
          <Eyebrow>Assigned training</Eyebrow>
          <h1>
            Trainer <span className={ui.underline}>Dashboard</span>
          </h1>
          <p>Your assigned training programs and trainee progress.</p>
        </div>
      </header>

      <div className={css.stack}>
        {!profile && (
          <Alert>
            No active trainer profile is configured. Ask your administrator to assign your training
            programs or batches.
          </Alert>
        )}
        {profile && (
          <WelcomeCard className={css.profile} aria-label="Trainer profile">
            <div className={css.profileRow}>
              <span className={css.profileAvatar} aria-hidden>
                {initials(profile.name)}
              </span>
              <div className={css.profileText}>
                <h2>{profile.name}</h2>
                {profile.bio && <p>{profile.bio}</p>}
                {profile.expertise.length > 0 && (
                  <ul className={css.expertise} aria-label="Expertise">
                    {profile.expertise.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </WelcomeCard>
        )}
        {programs.length === 0 && (
          <div className={`${ui.card} ${ui.cardPad}`}>
            <EmptyState
              title="Your teaching workspace is ready"
              description="No training programs or batches are assigned yet. Ask your administrator to review your assignments."
            />
          </div>
        )}
        {programs.map((program) => (
          <section
            key={program.id}
            className={`${ui.card} ${ui.cardPad}`}
            aria-labelledby={`program-${program.id}`}
          >
            <div className={ui.cardHead}>
              <div className={css.programHead}>
                <div className={css.thumb}>
                  <CourseCover title={program.title} iconOnly />
                </div>
                <div>
                  <h2 id={`program-${program.id}`} className={ui.cardTitle}>
                    {program.title}
                  </h2>
                  <p className={ui.cardSub}>
                    {program.trainees.length}{' '}
                    {program.trainees.length === 1 ? 'Trainee' : 'Trainees'}
                  </p>
                </div>
              </div>
              <div className={css.headActions}>
                <Button
                  component={Link}
                  href={`/trainer/courses/${program.id}`}
                  variant="default"
                  className={css.smallBtn}
                >
                  Edit content
                </Button>
                <Button
                  component={Link}
                  href={`/training-program/${program.id}`}
                  className={css.smallBtn}
                >
                  Open Training
                </Button>
              </div>
            </div>
            {program.trainees.length === 0 ? (
              <EmptyState
                title="No trainees in your assigned scope"
                description="Trainees will appear here when enrolled in your assigned work."
              />
            ) : (
              <div className={css.flatTable}>
                <DataTable label={`${program.title} assigned trainees`}>
                  <thead>
                    <tr>
                      <th>Trainee</th>
                      <th>Training Batch</th>
                      <th>Status</th>
                      <th className={css.progressCol}>Progress</th>
                    </tr>
                  </thead>
                  <tbody>
                    {program.trainees.map((trainee) => (
                      <tr key={trainee.userId}>
                        <td>
                          <span className={css.person}>
                            <span className={css.avatar} aria-hidden>
                              {initials(trainee.name)}
                            </span>
                            <span className={css.personName}>{trainee.name}</span>
                          </span>
                        </td>
                        <td>
                          {trainee.batchName || <span className={css.muted}>Unassigned</span>}
                        </td>
                        <td>
                          <StatusBadge status={label(trainee.status)} />
                        </td>
                        <td>
                          {trainee.progressPct > 0 ? (
                            <div className={ui.progress}>
                              <span
                                className={ui.track}
                                role="progressbar"
                                aria-label={`${trainee.name} course progress`}
                                aria-valuenow={trainee.progressPct}
                                aria-valuemin={0}
                                aria-valuemax={100}
                              >
                                <span style={{ width: `${trainee.progressPct}%` }} />
                              </span>
                              {trainee.progressPct}%
                            </div>
                          ) : (
                            <span
                              className={ui.stateNote}
                              role="progressbar"
                              aria-label={`${trainee.name} course progress`}
                              aria-valuenow={0}
                              aria-valuemin={0}
                              aria-valuemax={100}
                            >
                              <IconClock size={15} aria-hidden />
                              Not started
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </div>
            )}
          </section>
        ))}
        {programs.length > 0 && <TrainerBatches />}
        {programs.length > 0 && <ClassRecordings source="trainer" />}
      </div>
    </FionaLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, ['read:assigned-training', 'read:assigned-progress']);
    return { props: await backendForPage<Props>(context, '/api/lms/trainer/overview') };
  },
});
