import { useEffect, useMemo, useState } from 'react';
import { Anchor, Badge, Button, Select, Textarea } from '@mantine/core';
import FileField from '../components/FileField';
import {
  IconCheck,
  IconInfoCircle,
  IconStarFilled,
  IconArrowUpRight,
  IconChevronDown,
} from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { withPageAuthRequired } from '../lib/page-auth';
import { hasPermission } from '../lib/auth-utils';
import { GetServerSidePropsContext } from 'next';
import FionaLayout from '../components/FionaLayout';
import WelcomeCard from '../components/ui/WelcomeCard';
import LearnerPageNav from '../components/learner/LearnerPageNav';
import { getSessionOrThrow } from '../lib/auth-utils';
import { backendForPage } from '../lib/backend';
import logger from '../lib/logger';
import account from '../lib/data/account';
import ui from '../styles/learner-ui.module.css';
import css from '../styles/certificate-request.module.css';

type TrainingCertificateRequestPageProps = {
  trainingPrograms: { id: number; title: string }[];
  userName: string;
  reviewUrl: string;
};

const STEPS = [
  { title: 'Leave a review', text: 'Open our review page and share your experience.' },
  { title: 'Upload the screenshot', text: 'Attach a screenshot of the review for verification.' },
  {
    title: 'Request submitted',
    text: 'Pick the training program and submit. Our team verifies your review.',
  },
  {
    title: 'Training Certificate emailed',
    text: 'The personalized PDF training certificate is sent to your registered email within 3–5 business days.',
  },
];

function StepHead({ number, title }: { number: number; title: string }) {
  return (
    <div className={css.stepHead}>
      <span className={ui.iconCircle} data-tone="navy" aria-hidden>
        {number}
      </span>
      <h2 className={css.stepTitle}>{title}</h2>
    </div>
  );
}

function TrainingCertificateRequestPage(props: TrainingCertificateRequestPageProps) {
  const [trainingProgramId, setTrainingProgramId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [reviewScreenshot, setReviewScreenshot] = useState<File | null>(null);
  const [reviewedClicked, setReviewedClicked] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const trainingProgramOptions = props.trainingPrograms.map((c) => ({
    value: String(c.id),
    label: c.title,
  }));
  const selectedTrainingProgram = props.trainingPrograms.find(
    (c) => String(c.id) === trainingProgramId
  );

  const previewUrl = useMemo(() => {
    if (reviewScreenshot instanceof File) return URL.createObjectURL(reviewScreenshot);
    return null;
  }, [reviewScreenshot]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const canSubmit = Boolean(trainingProgramId && reviewScreenshot);

  const handleSubmit = () => {
    if (!trainingProgramId) {
      notifications.show({
        title: 'Pick a training program',
        message: 'Please select the training program you want a training certificate for.',
        color: 'red',
      });
      return;
    }
    if (!reviewScreenshot) {
      notifications.show({
        title: 'Review screenshot required',
        message: 'Please upload a screenshot of the review you posted.',
        color: 'red',
      });
      return;
    }
    notifications.show({
      title: 'Request submitted',
      message:
        'Your training certificate request has been received. You will be notified by email.',
      color: 'teal',
      icon: <IconCheck />,
    });
    setSubmitted(true);
  };

  const handleReset = () => {
    setTrainingProgramId(null);
    setNotes('');
    setReviewScreenshot(null);
    setReviewedClicked(false);
    setSubmitted(false);
  };

  return (
    <FionaLayout>
      <LearnerPageNav
        back={{ href: '/dashboard', label: 'Dashboard' }}
        breadcrumbs={[
          { title: 'Dashboard', href: '/dashboard' },
          { title: 'Request training certificate', href: '/training-certificate-request' },
        ]}
      />
      <WelcomeCard className={css.hero} aria-labelledby="certificate-title">
        <p className={css.heroEyebrow}>
          <IconStarFilled size={14} aria-hidden />
          Achievement · Training Program completion
        </p>
        <h1 id="certificate-title">Request your training certificate</h1>
        <p className={css.heroText}>
          Leave a review of the institute, upload the screenshot, and we&apos;ll prepare a
          personalized training certificate. Reviews typically take{' '}
          <strong>3–5 business days</strong>.
        </p>
      </WelcomeCard>

      <div className={css.grid}>
        {submitted ? (
          <div className={`${ui.card} ${css.done}`}>
            <span className={ui.iconCircle} data-tone="green" aria-hidden>
              <IconCheck size={34} stroke={2.6} />
            </span>
            <h2 className={ui.cardTitle}>Request received</h2>
            <p className={ui.cardSub}>
              Thanks{props.userName ? `, ${props.userName.split(' ')[0]}` : ''}! Your training
              certificate request for <strong>{selectedTrainingProgram?.title}</strong> has been
              logged along with your review screenshot. We&apos;ll email you once it&apos;s
              verified.
            </p>
            <div className={css.doneActions}>
              <Button variant="default" onClick={handleReset}>
                Submit another
              </Button>
              <Button component="a" href="/dashboard">
                Back to dashboard
              </Button>
            </div>
          </div>
        ) : (
          <div className={css.steps}>
            <section className={`${ui.card} ${ui.cardPad} ${css.reviewStep}`}>
              <span className={ui.iconCircle} data-tone="navy" aria-hidden>
                1
              </span>
              <div>
                <div className={css.reviewTitle}>
                  <h2 className={css.stepTitle}>Leave a review on our institute page</h2>
                  {reviewedClicked ? (
                    <Badge color="teal" size="md">
                      Opened
                    </Badge>
                  ) : null}
                </div>
                <p className={ui.cardSub}>
                  Open the review page in a new tab, share a few honest words, then take a
                  screenshot and come back here.
                </p>
                <Button
                  component="a"
                  href={props.reviewUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  variant="default"
                  rightIcon={<IconArrowUpRight size={14} />}
                  className={css.reviewButton}
                  onClick={() => setReviewedClicked(true)}
                >
                  Open review page
                </Button>
              </div>
            </section>

            <section className={`${ui.card} ${ui.cardPad}`}>
              <StepHead number={2} title="Upload review screenshot" />
              <FileField
                label="Review screenshot"
                description="PNG or JPG of the review you just posted"
                placeholder="Click to upload screenshot"
                accept="image/png, image/jpeg"
                value={reviewScreenshot}
                onChange={(file) => setReviewScreenshot(file)}
                size="md"
                classNames={{ input: css.dropzone }}
              />
              {previewUrl ? (
                <div className={css.preview}>
                  <span>Preview</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Review screenshot preview" />
                </div>
              ) : null}
            </section>

            <section className={`${ui.card} ${ui.cardPad}`}>
              <StepHead number={3} title="Request details" />
              {props.trainingPrograms.length === 0 ? (
                <div className={css.noPrograms}>
                  <span className={ui.iconCircle} aria-hidden>
                    <IconInfoCircle size={24} />
                  </span>
                  <h3>No eligible training programs yet</h3>
                  <p className={ui.cardSub}>
                    Enroll in a training program before requesting a training certificate.
                  </p>
                  <Button component="a" href="/dashboard" variant="light">
                    Back to dashboard
                  </Button>
                </div>
              ) : (
                <div className={css.fields}>
                  <Select
                    label="Training Program"
                    description="The training program you'd like a training certificate for"
                    placeholder="Select a training program"
                    data={trainingProgramOptions}
                    value={trainingProgramId}
                    onChange={setTrainingProgramId}
                    size="md"
                    searchable
                    nothingFound="No matching training programs"
                    rightSection={<IconChevronDown size={16} aria-hidden />}
                    styles={{ rightSection: { pointerEvents: 'none' } }}
                  />
                  <Textarea
                    label="Notes"
                    description="Optional — preferred name on the training certificate, or anything else"
                    placeholder="e.g. Please use the name 'Jane A. Doe' on the training certificate"
                    minRows={3}
                    autosize
                    value={notes}
                    onChange={(e) => setNotes(e.currentTarget.value)}
                    size="md"
                  />
                  <div className={css.formActions}>
                    <div className={css.badges}>
                      {trainingProgramId ? (
                        <Badge color="teal" size="md">
                          Training Program selected
                        </Badge>
                      ) : null}
                      {reviewScreenshot ? (
                        <Badge color="teal" size="md">
                          Screenshot attached
                        </Badge>
                      ) : null}
                    </div>
                    <Button onClick={handleSubmit} disabled={!canSubmit} size="md">
                      Submit request
                    </Button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        <aside className={`${ui.card} ${ui.cardPad}`} aria-labelledby="how-it-works">
          <h2 id="how-it-works" className={css.stepTitle}>
            How it works
          </h2>
          <ol className={css.howList}>
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className={css.howDot} aria-hidden>
                  {index + 1}
                </span>
                <strong>{step.title}</strong>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
          <div className={css.help}>
            <strong>Need help?</strong>
            <p>
              Email <Anchor href={`mailto:${account.supportEmail}`}>{account.supportEmail}</Anchor>{' '}
              if you don&apos;t hear back in a week.
            </p>
          </div>
        </aside>
      </div>
    </FionaLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    if (!(await hasPermission(context, 'read:my-training')))
      return { redirect: { destination: '/unauthorized', permanent: false } };
    let user;
    try {
      const session = await getSessionOrThrow(context.req, context.res);
      user = session.user;
    } catch (error) {
      logger.error(error);
      return {
        redirect: {
          destination: `/api/auth/login?returnTo=/training-certificate-request`,
          permanent: false,
        },
      };
    }

    const trainingPrograms = await backendForPage<{ id: number; title: string }[]>(
      context,
      '/api/lms/training-programs/certificate-options'
    );

    const reviewUrl =
      process.env.NEXT_PUBLIC_INSTITUTE_REVIEW_URL ||
      'https://www.google.com/search?q=Fiona+Solutions+reviews';

    return {
      props: {
        trainingPrograms,
        userName: user?.name || user?.nickname || '',
        reviewUrl,
      },
    };
  },
});

export default TrainingCertificateRequestPage;
