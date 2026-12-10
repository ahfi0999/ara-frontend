import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import http from '../../lib/http-client';
import { Alert, Tabs } from '@mantine/core';
import { GetServerSidePropsContext, InferGetServerSidePropsType } from 'next';
import TrackedLessonPlayer from '../../components/TrackedLessonPlayer';
import { Menu, X, ChevronDown, Play } from 'lucide-react';
import { Topic, TrainingProgram } from '../../types/training-programs';
import { idSchema } from '../../lib/schemas/zod-schemas';
import { backendForPage } from '../../lib/backend';
import { useWindowReady } from '../../hooks/useWindowReady';
import LessonResources from '../../components/LessonResources';
import FionaLayout from '../../components/FionaLayout';
import CourseCover from '../../components/ui/CourseCover';
import LearnerPageNav from '../../components/learner/LearnerPageNav';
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
  // Live class recordings of the viewer's batch for this course: added automatically,
  // no lesson needed. Recordings use negative ids so they never count as lesson progress.
  const learner = rabc.check('read:my-training');
  const recordings = useQuery({
    queryKey: ['course-recordings', program.id, learner],
    enabled: rabc.isSuccess,
    retry: false,
    staleTime: 60000,
    queryFn: async () =>
      (await http.get<{ items: { id: string; topic: string; recordedAt: string; durationMinutes: number | null; playerUrl: string | null }[] }>(
        `/api/${learner ? 'learner' : 'trainer'}/recordings`, { params: { courseId: program.id } })).data.items,
  });
  const recordingTopics = (recordings.data || [])
    .filter((r) => r.playerUrl)
    .map((r, index) => ({
      id: -(index + 1),
      title: `${new Date(r.recordedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · ${r.topic}`,
      videoLink: r.playerUrl as string,
      duration: r.durationMinutes,
    }));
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
  const moduleIndex = program.modules.findIndex((module) =>
    module.topics.some((topic) => topic.id === selectedTopic?.id)
  );
  const syllabus = (
    <nav aria-label="Course syllabus" className={css.syllabus}>
      {program.modules.length === 0 && (
        <p className={css.empty}>Your trainer has not added lessons yet.</p>
      )}
      {program.modules.map((module, index) => (
        <details key={module.id} open className={css.module}>
          <summary>
            <span className={css.moduleText}>
              <strong>
                Module {index + 1}: {module.title}
              </strong>
              <small>
                {module.topics.length} {module.topics.length === 1 ? 'lesson' : 'lessons'}
              </small>
            </span>
            <ChevronDown size={18} className={css.chevron} aria-hidden />
          </summary>
          <ul>
            {module.topics.map((topic) => {
              const current = selectedTopic?.id === topic.id;
              return (
                <li key={topic.id} className={current ? css.lessonItemActive : css.lessonItem}>
                  <button
                    type="button"
                    onClick={() => selectTopic(topic)}
                    aria-pressed={current}
                    className={current ? css.lessonActive : css.lesson}
                  >
                    <span className={css.lessonIcon} aria-hidden>
                      <Play size={11} fill="currentColor" />
                    </span>
                    <span className={css.lessonName}>{topic.title}</span>
                  </button>
                  <LessonResources files={topic.attachments || []} lesson={topic.title} />
                </li>
              );
            })}
            {module.topics.length === 0 && <li className={css.empty}>No lessons yet</li>}
          </ul>
        </details>
      ))}
      {recordingTopics.length > 0 && (
        <details open className={css.module}>
          <summary>
            <span className={css.moduleText}>
              <strong>Live class recordings</strong>
              <small>
                {recordingTopics.length} {recordingTopics.length === 1 ? 'class' : 'classes'} from your batch
              </small>
            </span>
            <ChevronDown size={18} className={css.chevron} aria-hidden />
          </summary>
          <ul>
            {recordingTopics.map((recording) => {
              const current = selectedTopic?.id === recording.id;
              return (
                <li key={recording.id} className={current ? css.lessonItemActive : css.lessonItem}>
                  <button
                    type="button"
                    onClick={() => selectTopic(recording as unknown as Topic)}
                    aria-pressed={current}
                    className={current ? css.lessonActive : css.lesson}
                  >
                    <span className={css.lessonIcon} aria-hidden>
                      <Play size={11} fill="currentColor" />
                    </span>
                    <span className={css.lessonName}>
                      {recording.title}
                      {recording.duration ? ` · ${recording.duration} min` : ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </nav>
  );
  const crumbs = [
    { title: 'My Training', href: '/my-training' },
    {
      title: program.title,
      href: rabc.check('read:my-training')
        ? `/training-program/progress/${program.id}`
        : `/training-program/${program.id}`,
    },
    ...(selectedTopic
      ? [{ title: selectedTopic.title, href: `/training-program/${program.id}` }]
      : []),
  ];
  return (
    <FionaLayout>
      <LearnerPageNav back={{ href: '/my-training', label: 'My Training' }} breadcrumbs={crumbs} />
      <div className={css.layout}>
        <aside className={css.sidebar} aria-label="Syllabus">
          <div className={css.sidebarHead}>
            <h2>Syllabus</h2>
            <p>{program.title}</p>
          </div>
          <div className={css.sidebarScroll}>{syllabus}</div>
        </aside>
        <section id="course-content" tabIndex={-1} className={css.stage} aria-label="Lesson content">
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
          <Tabs
            value={mediaTab}
            onTabChange={(tab) => { setMediaTab(tab); if (tab !== 'video') setPlaying(false); }}
            className={css.mediaSection}
            classNames={{ tab: css.mediaTab }}
          >
            <div className={css.stageHead}>
              <div>
                <div className={css.crumb}>
                  {program.title}
                  {moduleIndex >= 0 && <> · Module {moduleIndex + 1}</>}
                  {selectedTopic && selectedTopic.id < 0 && <> · Live class recording</>}
                </div>
                <h1 className={css.lessonTitle}>{selectedTopic?.title || program.title}</h1>
              </div>
              <Tabs.List aria-label="Lesson content">
                <Tabs.Tab value="video">Video</Tabs.Tab>
                <Tabs.Tab value="notes">Notes</Tabs.Tab>
              </Tabs.List>
            </div>
            <Tabs.Panel value="video" className={css.videoPanel} hidden={mediaTab !== 'video'} style={{ display: mediaTab === 'video' ? 'flex' : 'none' }}>
              {videoFailed && (
                <Alert color="orange" role="alert" mb="sm">
                  This video could not load. Check your connection or contact your trainer.
                </Alert>
              )}
              <div data-testid="course-video-frame" className={css.videoFrame}>
                {selectedTopic?.videoLink && ready && rabc.isSuccess ? (
                  <TrackedLessonPlayer key={selectedTopic.id} topicId={selectedTopic.id}
                    url={selectedTopic.videoLink} playing={playing} tracking={rabc.check('read:my-training') && selectedTopic.id > 0}
                    onPlaying={(value) => { setPlaying(value); if (value) setVideoFailed(false); }}
                    onError={() => setVideoFailed(true)} />
                ) : (
                  <div className={css.playerEmpty}>
                    <div className={css.playerEmptyCover} aria-hidden>
                      <CourseCover title={program.title} picture={program.picture} />
                    </div>
                    <p role="status">
                      {!ready || !rabc.isSuccess ? 'Loading lesson…' : selectedTopic ? 'This lesson does not have a video yet.' : 'No lessons available yet.'}
                    </p>
                  </div>
                )}
              </div>
            </Tabs.Panel>
            <Tabs.Panel value="notes" className={css.lessonPanel} hidden={mediaTab !== 'notes'} style={{ display: mediaTab === 'notes' ? 'block' : 'none' }}>
              <h2>Lesson notes</h2>
              <p>Lesson notes are not available yet.</p>
            </Tabs.Panel>
          </Tabs>
        </section>
      </div>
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
    </FionaLayout>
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
