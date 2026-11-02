import dayjs from 'dayjs';
import FionaLayout from '../../components/FionaLayout';
import { withPageAuthRequired } from '../../lib/page-auth';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import type { ClassRecording } from '../../components/learner/ClassRecordings';
import css from '../../components/learner/ClassRecordings.module.css';

/** Watch one class recording. The backend only returns it to trainees of that batch with current access. */
export default function RecordingPage({ recording }: { recording: ClassRecording }) {
  return (
    <FionaLayout
      eyebrow="Class recording"
      title={recording.topic}
      subtitle={[
        dayjs(recording.recordedAt).format('D MMM YYYY, h:mm A'),
        recording.durationMinutes ? `${recording.durationMinutes} min` : null,
        recording.batchName,
      ]
        .filter(Boolean)
        .join(' · ')}
      back={{ href: '/dashboard', label: 'Dashboard' }}
    >
      <div className={css.player}>
        {recording.playerUrl ? (
          <iframe
            src={recording.playerUrl}
            title={recording.topic}
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        ) : null}
      </div>
    </FionaLayout>
  );
}

export const getServerSideProps = withPageAuthRequired<{ recording: ClassRecording }>({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, ['read:my-training']);
    const id = String(context.params?.recordingId || '');
    if (!/^[a-f0-9]{32}$/.test(id)) return { notFound: true };
    try {
      const recording = await backendForPage<ClassRecording>(context, `/api/lms/trainee/recordings/${id}`);
      return { props: { recording } };
    } catch {
      return { notFound: true };
    }
  },
});
