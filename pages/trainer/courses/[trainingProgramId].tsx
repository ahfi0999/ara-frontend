import { Alert, Box, Button, Collapse, Popover, Tabs } from '@mantine/core';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import Link from 'next/link';
import dayjs from 'dayjs';
import { useRouter } from 'next/router';
import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useDisclosure } from '@mantine/hooks';
import { openContextModal } from '@mantine/modals';
import { IconGripVertical, IconInfoCircle, IconPlus } from '@tabler/icons-react';
import FionaLayout from '../../../components/FionaLayout';
import AddNewModuleForm from '../../../components/AddNewModuleForm';
import EditModule from '../../../components/EditModule';
import Resources from '../../../components/Resources';
import ProjectFiles from '../../../components/ProjectFiles';
import CourseCover from '../../../components/ui/CourseCover';
import { DIALOG_WIDTH, dialogClassNames } from '../../../components/admin/admin-dialog';
import { plural } from '../../../components/admin/courses/CourseCard';
import styles from '../../../components/admin/courses/Courses.module.css';
import http from '../../../lib/http-client';
import { notify } from '../../../lib/notify';
import usePersistentState from '../../../lib/use-persistent-state';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { checkAuthorizationForPage } from '../../../lib/auth-utils';
import { backendForPage } from '../../../lib/backend';
import { idSchema } from '../../../lib/schemas/zod-schemas';
import { useWindowReady } from '../../../hooks/useWindowReady';
import useRABC from '../../../hooks/useRABC';
import type { AdminProgramContent } from '../../../types/backend';
import type { Permission } from '../../../types/access';

/**
 * Trainer course editor: the same module, lesson and file tools admins use, limited to a
 * course assigned to this trainer. Changes go live immediately and are logged. Deleting a
 * module or a saved lesson (which removes trainee progress) and course settings stay with admins.
 */
type Tab = 'modules' | 'resources';

function TrainerCourseEditor({ trainingProgram: program }: { trainingProgram: AdminProgramContent }) {
  const router = useRouter();
  const rabc = useRABC();
  const windowReady = useWindowReady();
  const [tab, setTab] = usePersistentState<Tab>(`trainer-course:${program.id}:tab`, 'modules');
  const [order, setOrder] = useState<number[]>(program.modulesOrder || []);
  const [opened, setOpened] = useState<number[]>([]);
  const [addOpen, { toggle: toggleAdd }] = useDisclosure(false);
  // Trainers may remove files on this course; the backend checks the course assignment.
  const filePermissions = [...rabc.permissions, 'write:resources', 'write:project_files'] as Permission[];

  useEffect(() => setOrder(program.modulesOrder || []), [program.modulesOrder]);

  const reorder = useMutation({
    mutationFn: async (data: { source: number; destination: number; trainingProgramId: number }) =>
      (await http.post('/api/training-programs/module-order', data)).data,
    onSuccess: () => notify({ message: 'Module order saved', type: 'success', id: 'trainer-module-order' }),
    onSettled: () => router.replace(router.asPath),
  });

  const modules = useMemo(
    () => order.map((id) => program.modules.find((m) => m.id === id)).filter(Boolean) as AdminProgramContent['modules'],
    [order, program.modules]
  );

  const upload = (type: 'resourceFile' | 'projectFile') =>
    openContextModal({
      modal: 'uploadAttachment',
      title: 'Upload Attachment',
      size: DIALOG_WIDTH,
      classNames: dialogClassNames,
      innerProps: { attachmentType: type, trainingProgramId: program.id },
    });

  const toggle = (id: number) =>
    setOpened((list) => (list.includes(id) ? list.filter((i) => i !== id) : [...list, id]));

  return (
    <FionaLayout
      back={{ href: '/trainer', label: 'Trainer dashboard' }}
      breadcrumbs={[
        { title: 'Trainer dashboard', href: '/trainer' },
        { title: program.title, href: `/trainer/courses/${program.id}` },
      ]}
    >
      <header className={styles.editorHead}>
        <div className={styles.editorIdentity}>
          <div className={styles.thumb}>
            <CourseCover title={program.title} picture={program.picture} iconOnly />
          </div>
          <div>
            <h1>{program.title}</h1>
            <div className={styles.editorSub}>
              <span>{plural(program.modules.length, 'Module', 'Modules')}</span>
              <span>Changes go live for trainees as soon as you save.</span>
            </div>
          </div>
        </div>
        <Button component={Link} href={`/training-program/${program.id}`} variant="default">
          Preview as trainee
        </Button>
      </header>

      <Tabs value={tab} onTabChange={(value) => setTab(value as Tab)}>
        <Tabs.List className={styles.tabs} aria-label="Course content">
          <Tabs.Tab value="modules">Modules & lessons</Tabs.Tab>
          <Tabs.Tab value="resources">Files & resources</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="modules">
          <div className={styles.moduleList}>
            <div className={styles.toolbarEnd}>
              <Popover opened={addOpen} onChange={toggleAdd} width={340} trapFocus position="bottom-end" shadow="md" radius={24}>
                <Popover.Target>
                  <Button onClick={toggleAdd} radius="xl" className={styles.btnSm}
                    leftIcon={<IconPlus size={14} stroke={2.6} />} styles={{ leftIcon: { marginRight: 4 } }}>
                    Add new module
                  </Button>
                </Popover.Target>
                <Popover.Dropdown p={18}>
                  <AddNewModuleForm cancel={toggleAdd} trainingProgramId={program.id} />
                </Popover.Dropdown>
              </Popover>
            </div>
            <Alert icon={<IconInfoCircle />} radius="lg" mb="md">
              You can add modules and lessons, change titles and video links, reorder modules and
              attach files. Removing a module or a saved lesson deletes trainee progress, so ask an
              admin for that.
            </Alert>
            <Box pos="relative">
              {modules.length > 0 && windowReady ? (
                <DragDropContext
                  onDragEnd={({ destination, source }) => {
                    if (!destination || destination.index === source.index) return;
                    const next = [...order];
                    const [moved] = next.splice(source.index, 1);
                    next.splice(destination.index, 0, moved);
                    setOrder(next);
                    reorder.mutate({ source: source.index, destination: destination.index, trainingProgramId: program.id });
                  }}
                >
                  <Droppable droppableId="trainer-modules" direction="vertical">
                    {(drop) => (
                      <div ref={drop.innerRef} {...drop.droppableProps}>
                        {modules.map((module, index) => (
                          <Draggable key={module.id} index={index} draggableId={String(module.id)}
                            isDragDisabled={modules.length === 1}>
                            {(drag) => (
                              <div className={styles.moduleRow} ref={drag.innerRef} {...drag.draggableProps}>
                                <div className={styles.dragHandle} {...drag.dragHandleProps}>
                                  <IconGripVertical size={18} stroke={1.8} />
                                </div>
                                <div className={styles.moduleCard}>
                                  <button type="button" className={styles.moduleToggle}
                                    aria-expanded={opened.includes(module.id)} onClick={() => toggle(module.id)}>
                                    <strong>{`${index + 1}. ${module.title}`}</strong>
                                    <span className={styles.moduleToggleEnd}>
                                      Updated {dayjs(module.updatedAt).format('D MMM YYYY')}
                                    </span>
                                  </button>
                                  <Collapse sx={{ width: '100%' }} in={opened.includes(module.id)}>
                                    <div className={styles.moduleBody}>
                                      <EditModule trainingProgramId={program.id} moduleId={module.id}
                                        module={module} trainerMode />
                                    </div>
                                  </Collapse>
                                </div>
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {drop.placeholder}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>
              ) : (
                <Alert icon={<IconInfoCircle />} radius="lg">
                  This course has no modules yet. Click &quot;Add new module&quot; to start.
                </Alert>
              )}
            </Box>
          </div>
        </Tabs.Panel>

        <Tabs.Panel value="resources">
          <div className={styles.stack}>
            <section className={styles.panel} aria-labelledby="trainer-resources-title">
              <h2 id="trainer-resources-title" className={styles.panelTitle}>Course resources</h2>
              <Resources permissions={filePermissions} resourceFiles={program.resourceFiles}
                emptyMessage='No resources yet. Click "Add new resource" to upload slides, notes or reference files.' />
              <Button variant="subtle" radius="xl" mt={12} className={styles.ghost}
                leftIcon={<IconPlus size={14} stroke={2.6} />} styles={{ leftIcon: { marginRight: 4 } }}
                onClick={() => upload('resourceFile')}>
                Add new resource
              </Button>
            </section>
            <section className={styles.panel} aria-labelledby="trainer-projects-title">
              <h2 id="trainer-projects-title" className={styles.panelTitle}>Project & source files</h2>
              <ProjectFiles permissions={filePermissions} projectFiles={program.projectFiles}
                emptyMessage='No project files yet. Click "Add new project file" to upload source code or starter files.' />
              <Button variant="subtle" radius="xl" className={styles.ghost}
                leftIcon={<IconPlus size={14} stroke={2.6} />} styles={{ leftIcon: { marginRight: 4 } }}
                onClick={() => upload('projectFile')}>
                Add new project file
              </Button>
            </section>
          </div>
        </Tabs.Panel>
      </Tabs>
    </FionaLayout>
  );
}

export const getServerSideProps = withPageAuthRequired<{ trainingProgram: AdminProgramContent }>({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, ['read:assigned-training'] as Permission[]);
    const programId = idSchema.parse(context.params?.trainingProgramId);
    try {
      // The backend only returns this view for a course assigned to the signed-in trainer.
      const trainingProgram = await backendForPage<AdminProgramContent | null>(
        context,
        `/api/lms/training-programs/${programId}/admin-content`
      );
      if (!trainingProgram) return { notFound: true };
      return { props: { trainingProgram } };
    } catch {
      return { notFound: true };
    }
  },
});

export default TrainerCourseEditor;
