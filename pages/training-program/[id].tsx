import { useEffect, useRef, useState } from 'react';
import { Alert, Tabs } from '@mantine/core';
import { GetServerSidePropsContext, InferGetServerSidePropsType } from 'next';
import Link from 'next/link';
import ReactPlayer from 'react-player';
import { Menu, X, ChevronDown, UserRound } from 'lucide-react';
import { Topic, TrainingProgram } from '../../types/training-programs';
import { idSchema } from '../../lib/schemas/zod-schemas';
import { backendForPage } from '../../lib/backend';
import { useWindowReady } from '../../hooks/useWindowReady';
import Resources from '../../components/Resources';
import ProjectFiles from '../../components/ProjectFiles';
import Logo from '../../components/Logo';
import LearnerNotifications from '../../components/LearnerNotifications';
import { withPageAuthRequired } from '../../lib/page-auth';
import { getSessionOrThrow } from '../../lib/auth-utils';
import useRABC from '../../hooks/useRABC';
import css from '../../styles/learner-course.module.css';

type TrainingProgramPageProps = InferGetServerSidePropsType<typeof getServerSideProps>;
function TrainingProgramPage(props: TrainingProgramPageProps) {
  const program: TrainingProgram = props.trainingProgram;
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(
    () => program.modules.flatMap((module) => module.topics)[0] || null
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
            onTabChange={setMediaTab}
            classNames={{ tabsList: css.mediaTabs, tab: css.mediaTab }}
          >
            <Tabs.List aria-label="Lesson content">
              <Tabs.Tab value="video">Video</Tabs.Tab>
              <Tabs.Tab value="notes">Notes</Tabs.Tab>
              <Tabs.Tab value="resources">Resources</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="video">
              {videoFailed && (
                <Alert color="orange" role="alert" mb="sm">
                  This video could not load. Check your connection or contact your trainer.
                </Alert>
              )}
              <div className={css.player} data-testid="course-video-frame">
                {selectedTopic?.videoLink && ready ? (
                  <ReactPlayer
                    key={selectedTopic.id}
                    width="100%"
                    height="100%"
                    url={selectedTopic.videoLink}
                    playing={playing && mediaTab === 'video'}
                    controls
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                    onError={() => setVideoFailed(true)}
                  />
                ) : (
                  <div className={css.playerEmpty}>
                    {selectedTopic
                      ? 'This lesson does not have a video yet.'
                      : 'No lessons available yet.'}
                  </div>
                )}
              </div>
            </Tabs.Panel>
            <Tabs.Panel value="notes" className={css.lessonPanel}>
              <p>Lesson notes are not available yet.</p>
            </Tabs.Panel>
            <Tabs.Panel value="resources" className={css.lessonPanel}>
              <Resources
                permissions={rabc.permissions}
                resourceFiles={selectedTopic?.attachments || []}
              />
            </Tabs.Panel>
          </Tabs>
          <h1 className={css.lessonTitle}>{selectedTopic?.title || program.title}</h1>
          <Tabs
            defaultValue="program"
            data-testid="course-details"
            classNames={{ tabsList: css.detailsTabs, tab: css.detailsTab }}
          >
            <Tabs.List aria-label="Course information">
              <Tabs.Tab value="program">Training Program</Tabs.Tab>
              <Tabs.Tab value="resources">Resources</Tabs.Tab>
              <Tabs.Tab value="projects">Projects</Tabs.Tab>
              <Tabs.Tab value="resume">Resume</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="program" className={css.detailPanel}>
              <p>{program.description}</p>
            </Tabs.Panel>
            <Tabs.Panel value="resources" className={css.detailPanel}>
              <Resources permissions={rabc.permissions} resourceFiles={program.resourceFiles} />
            </Tabs.Panel>
            <Tabs.Panel value="projects" className={css.detailPanel}>
              <ProjectFiles permissions={rabc.permissions} projectFiles={program.projectFiles} />
            </Tabs.Panel>
            <Tabs.Panel value="resume" className={css.detailPanel}>
              <p>Resume resources are not available yet.</p>
            </Tabs.Panel>
          </Tabs>
        </div>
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
