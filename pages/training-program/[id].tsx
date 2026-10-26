import NavigationLoading from '../../components/ui/NavigationLoading';
import { useEffect, useRef, useState } from 'react';
import { Alert, Tabs } from '@mantine/core';
import { GetServerSidePropsContext, InferGetServerSidePropsType } from 'next';
import Link from 'next/link';
import TrackedLessonPlayer from '../../components/TrackedLessonPlayer';
import { Menu, X, ChevronDown, UserRound } from 'lucide-react';
import { Topic, TrainingProgram } from '../../types/training-programs';
import { idSchema } from '../../lib/schemas/zod-schemas';
import { backendForPage } from '../../lib/backend';
import { useWindowReady } from '../../hooks/useWindowReady';
import LessonResources from '../../components/LessonResources';
import Logo from '../../components/Logo';
import LearnerNotifications from '../../components/LearnerNotifications';
import { withPageAuthRequired } from '../../lib/page-auth';
import { getSessionOrThrow } from '../../lib/auth-utils';
import useRABC from '../../hooks/useRABC';
import css from '../../styles/learner-course.module.css';

type TrainingProgramPageProps = InferGetServerSidePropsType<typeof getServerSideProps>;
function TrainingProgramPage(props: TrainingProgramPageProps) {
  const program: TrainingProgram & { resumeTopicId?: number } = props.trainingProgram;
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(
    () => { const topics = program.modules.flatMap((module) => module.topics); return topics.find((topic) => topic.id === program.resumeTopicId) || topics[0] || null; }
  );
  const [mediaTab, setMediaTab] = useState<string | null>('video');
  const [videoFailed, setVideoFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [opened, setOpened] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const syllabusButton = useRef<HTMLButtonElement>(null);
  const rabc = useRABC();
  const ready = useWindowReady();
  useEffect(() => {
    if (!opened) return;
    const dialog = drawer.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      syllabusButton.current?.focus();
    };
  }, [opened]);
  const selectTopic = (topic: Topic) => {
    setSelectedTopic(topic);
    setVideoFailed(false);
    setMediaTab('video');
    setPlaying(false);
    setOpened(false);
  };
  const syllabus = (
    <nav aria-label="Course syllabus" className={css.syllabus}>
      {program.modules.length === 0 && (
        <p className={css.empty}>Your trainer has not added lessons yet.</p>
      )}
      {program.modules.map((module, index) => (
        <details key={module.id} open className={css.module}>
          <summary>
            <span className={css.number}>{index + 1}</span>
            <span>{module.title}</span>
            <ChevronDown size={14} className={css.chevron} aria-hidden />
          </summary>
          <ul>
            {module.topics.map((topic) => (
              <li key={topic.id}>
                <button
                  type="button"
                  onClick={() => selectTopic(topic)}
                  aria-pressed={selectedTopic?.id === topic.id}
                  className={selectedTopic?.id === topic.id ? css.lessonActive : css.lesson}
                >
                  <span className={css.dot} aria-hidden />
                  <span>{topic.title}</span>
                </button>
                <LessonResources files={topic.attachments || []} lesson={topic.title} />
              </li>
            ))}
            {module.topics.length === 0 && <li className={css.empty}>No lessons yet</li>}
          </ul>
        </details>
      ))}
    </nav>
  );
  return (
    <div className={css.shell}>
      <a href="#course-content" className="ui-skip-link">
        Skip to lesson
      </a>
      <header className={css.header}>
        <Logo width={76} height={40} />
        <span className={css.courseName} title={program.title}>
          {program.title}
        </span>
        <div className={css.headerActions}>
          <LearnerNotifications />
          <Link href="/my-training" className={css.backLink}>
            My Training
          </Link>
          <Link href="/profile" className={css.profile} aria-label="Profile settings">
            <UserRound size={19} />
          </Link>
        </div>
      </header>
      <aside className={css.sidebar}>
        <h2>Syllabus</h2>
        {syllabus}
      </aside>
      <main id="course-content" tabIndex={-1} className={css.main}>
        <NavigationLoading scrollId="course-content">
        <button
          ref={syllabusButton}
          type="button"
          className={css.mobileToggle}
          onClick={() => setOpened(true)}
          aria-haspopup="dialog"
          aria-expanded={opened}
        >
          <Menu size={18} /> Open syllabus
        </button>
        <div className={css.lessonContent}>
          <Tabs
            value={mediaTab}
            onTabChange={(tab) => { setMediaTab(tab); if (tab !== 'video') setPlaying(false); }}
            className={css.mediaSection}
            classNames={{ tabsList: css.mediaTabs, tab: css.mediaTab }}
          >
            <Tabs.List aria-label="Lesson content">
              <Tabs.Tab value="video">Video</Tabs.Tab>
              <Tabs.Tab value="notes">Notes</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="video" className={css.videoPanel} hidden={mediaTab !== 'video'} style={{ display: mediaTab === 'video' ? 'flex' : 'none' }}>
              {videoFailed && (
                <Alert color="orange" role="alert" mb="sm">
                  This video could not load. Check your connection or contact your trainer.
                </Alert>
              )}
              <div data-testid="course-video-frame" className={css.videoFrame}>
                {selectedTopic?.videoLink && ready && rabc.isSuccess ? (
                  <TrackedLessonPlayer key={selectedTopic.id} topicId={selectedTopic.id}
                    url={selectedTopic.videoLink} playing={playing} tracking={rabc.check('read:my-training')}
                    onPlaying={setPlaying} onError={() => setVideoFailed(true)} />
                ) : <div className={css.playerEmpty}>{!ready || !rabc.isSuccess ? 'Loading lesson?' : selectedTopic ? 'This lesson does not have a video yet.' : 'No lessons available yet.'}</div>}
              </div>
            </Tabs.Panel>
            <Tabs.Panel value="notes" className={css.lessonPanel} hidden={mediaTab !== 'notes'} style={{ display: mediaTab === 'notes' ? 'block' : 'none' }}>
              <p>Lesson notes are not available yet.</p>
            </Tabs.Panel>

          </Tabs>
          <h1 className={css.lessonTitle}>{selectedTopic?.title || program.title}</h1>

        </div>
      </NavigationLoading>
      </main>
      <dialog
        ref={drawer}
        className={css.drawer}
        aria-label="Course syllabus"
        onCancel={(event) => {
          event.preventDefault();
          setOpened(false);
        }}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.target === event.currentTarget &&
            (event.clientX < rect.left ||
              event.clientX > rect.right ||
              event.clientY < rect.top ||
              event.clientY > rect.bottom)
          )
            setOpened(false);
        }}
      >
        <div className={css.drawerHeading}>
          <h2>Syllabus</h2>
          <button type="button" onClick={() => setOpened(false)} aria-label="Close syllabus">
            <X size={20} />
          </button>
        </div>
        {syllabus}
      </dialog>
    </div>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    const { user } = await getSessionOrThrow(context.req, context.res);
    const trainingProgramId = idSchema.parse(context.params?.id);

    const trainingProgram = await backendForPage<TrainingProgram | null>(
      context,
      `/api/lms/training-programs/${trainingProgramId}/content`
    );

    if (!trainingProgram) {
      return { notFound: true };
    }

    return {
      props: {
        trainingProgram,
        user,
      },
    };
  },
});

export default TrainingProgramPage;
