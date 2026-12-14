import {
  Alert,
  Box,
  Button,
  Collapse,
  Popover,
  Space,
  Tabs,
  Text,
  Tooltip,
} from '@mantine/core';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import Link from 'next/link';
import dayjs from 'dayjs';
import AdminLayout from '../../../layouts/admin-layout';
import {
  idSchema,
  moduleOrderChangeSchema,
  attachmentSchema,
} from '../../../lib/schemas/zod-schemas';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import http from '../../../lib/http-client';
import { InferGetServerSidePropsType } from 'next';
import { useRouter } from 'next/router';
import { notify } from '../../../lib/notify';
import { useEffect, useMemo, useState } from 'react';
import {
  IconAlertCircle,
  IconGripVertical,
  IconInfoCircle,
  IconPlus,
} from '@tabler/icons-react';
import { formatDateWithTime } from '../../../lib/dates';
import { useDisclosure } from '@mantine/hooks';
import AddNewModuleForm from '../../../components/AddNewModuleForm';
import { modals, openContextModal } from '@mantine/modals';
import { useWindowReady } from '../../../hooks/useWindowReady';
import ProjectFiles from '../../../components/ProjectFiles';
import Resources from '../../../components/Resources';
import EditTrainingProgramDetails from '../../../components/edit-training-program-details';
import type { AdminProgramContent } from '../../../types/backend';
import { backendForPage } from '../../../lib/backend';
import EditModule from '../../../components/EditModule';
import { withPageAuthRequired } from '../../../lib/page-auth';
import useRABC from '../../../hooks/useRABC';
import EnrolledBy from '../../../components/EnrolledBy';
import { checkAuthorizationForPage } from '../../../lib/auth-utils';
import { Permission } from '../../../types/access';
import BulkEnrollment from '../../../components/BulkEnrollment';
import AccessActivityHistory from '../../../components/AccessActivityHistory';
import CourseCover from '../../../components/ui/CourseCover';
import { StatusBadge } from '../../../components/ui/Patterns';
import usePersistentState from '../../../lib/use-persistent-state';
import { plural } from '../../../components/admin/courses/CourseCard';
import styles from '../../../components/admin/courses/Courses.module.css';
import {
  DIALOG_WIDTH,
  confirmClassNames,
  confirmDanger,
  dialogClassNames,
  fieldsClass,
} from '../../../components/admin/admin-dialog';

const tabs = {
  details: {
    title: 'Details',
    value: 'details',
  },
  modules: {
    title: 'Modules',
    value: 'modules',
  },
  resources: {
    title: 'Resources',
    value: 'resources',
  },
  enrolledBy: {
    title: 'Enrolled By',
    value: 'enrolledBy',
  },
  settings: {
    title: 'Settings',
    value: 'settings',
  },
} as const;

type TrainingProgramTab = keyof typeof tabs;

function TrainingProgramAdminPage(props: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const windowReady = useWindowReady();
  const [activeTab, setActiveTab] = usePersistentState<TrainingProgramTab | null>(
    `admin-course:${props.trainingProgram.id}:tab`,
    'details'
  );
  const router = useRouter();
  const rabc = useRABC();

  const [viewAccessActivityHistory, setViewAccessActivityHistory] = useState(false);
  const [moduleOrder, setModuleOrder] = useState<number[]>(
    props.trainingProgram.modulesOrder || []
  );
  const [openedAddNewTopics, setOpenedAddNewTopics] = useState<number[]>([]);
  const toggleAddNewTopic = (moduleId: number) => {
    if (openedAddNewTopics.includes(moduleId)) {
      setOpenedAddNewTopics((prevState) => prevState.filter((i) => i !== moduleId));
    } else {
      setOpenedAddNewTopics([...openedAddNewTopics, moduleId]);
    }
  };
  const isAddNewTopicOpen = (moduleId: number) => {
    return openedAddNewTopics.includes(moduleId);
  };

  const [openedAddNewModule, { toggle: toggleAddNewModule }] = useDisclosure(false);
  const [openedModules, setOpenedModules] = useState<number[]>([]);
  const toggleModuleAccordion = (moduleId: number) => {
    if (openedModules.includes(moduleId)) {
      setOpenedModules((prevState) => prevState.filter((i) => i !== moduleId));
    } else {
      setOpenedModules([...openedModules, moduleId]);
    }
  };
  const isModuleAccordionOpen = (moduleId: number) => {
    return openedModules.includes(moduleId);
  };
  const refreshData = () => {
    router.replace(router.asPath);
  };

  const trainingProgramArchiveMutation = useMutation({
    mutationKey: ['trainingPrograms', 'patch'],
    mutationFn: async () => {
      const response = await http.patch(
        `/api/training-programs/${props.trainingProgram.id}/archive`
      );
      return response.data;
    },
    onSuccess: () => {
      refreshData();
      notify({
        message: props.trainingProgram.archived
          ? 'Training Program unarchived'
          : 'Training Program archived',
        type: 'success',
      });
    },
  });

  const handleArchive = () => {
    trainingProgramArchiveMutation.mutate();
  };

  useEffect(() => {
    if (props.trainingProgram.modulesOrder) {
      setModuleOrder(props.trainingProgram.modulesOrder);
    }
  }, [props.trainingProgram.modulesOrder]);

  type ModuleOrderChangeData = z.infer<typeof moduleOrderChangeSchema>;
  const moduleOrderChangeMutation = useMutation({
    mutationKey: ['trainingPrograms', 'module-order'],
    mutationFn: async (data: ModuleOrderChangeData) => {
      const response = await http.post(`/api/training-programs/module-order`, data);
      return response.data;
    },
    onSuccess: () => {
      notify({
        title: 'Modules order changed',
        message: 'Modules order changed successfully',
        type: 'success',
        id: 'modules-order-changed',
      });
    },
    onSettled: () => {
      refreshData();
    },
  });

  const handleModuleOrderChange = (data: ModuleOrderChangeData) => {
    // Do optimistic update
    const newOrder = [...moduleOrder];
    const [movedModule] = newOrder.splice(data.source, 1);
    newOrder.splice(data.destination, 0, movedModule);
    setModuleOrder(newOrder);
    moduleOrderChangeMutation.mutate(data);
  };

  const deleteTrainingProgramMutation = useMutation({
    mutationKey: ['trainingPrograms', 'delete'],
    mutationFn: async (trainingProgramId: number) => {
      const response = await http.delete(`/api/training-programs/${trainingProgramId}`);
      return response.data;
    },
    onSuccess: () => {
      router.push('/admin/training-programs');
      notify({
        title: 'Training Program archived',
        message: 'Training Program archived successfully',
        type: 'success',
      });
    },
  });
  const handleArchiveTrainingProgram = () => {
    modals.openConfirmModal({
      title: 'Please confirm',
      withCloseButton: false,
      size: DIALOG_WIDTH,
      classNames: confirmClassNames,
      children: (
        <Text size="sm" color="dimmed">
          Are you sure you want to archive the training program {props.trainingProgram.title}?
          Training Program will not longer be available for enrolled trainees.
        </Text>
      ),
      labels: { confirm: 'Confirm', cancel: 'Cancel' },
      confirmProps: { className: confirmDanger },
      cancelProps: { variant: 'default' },
      onConfirm: () => {
        deleteTrainingProgramMutation.mutate(props.trainingProgram.id);
      },
      onCancel: () => {
        modals.closeAll();
      },
    });
  };

  const handleAttachmentUpload = (type: z.infer<typeof attachmentSchema>['type']) => {
    openContextModal({
      modal: 'uploadAttachment',
      title: 'Upload Attachment',
      size: DIALOG_WIDTH,
      classNames: dialogClassNames,
      innerProps: {
        attachmentType: type,
        trainingProgramId: props.trainingProgram.id,
      },
    });
  };

  const orderedModules = useMemo(() => {
    const modules = props.trainingProgram.modules;
    const orderedModules = [];
    for (let i = 0; i < moduleOrder.length; i++) {
      const module = modules.find((module) => module.id === moduleOrder[i]);
      if (module) {
        orderedModules.push(module);
      }
    }
    return orderedModules;
  }, [props.trainingProgram.modules, moduleOrder]);

  const items = orderedModules.map((module, index) => (
    <Draggable
      isDragDisabled={props.trainingProgram.modules.length === 1}
      key={module.id}
      index={index}
      draggableId={module.id.toString()}
    >
      {(provided) => (
        <div className={styles.moduleRow} ref={provided.innerRef} {...provided.draggableProps}>
          <div className={styles.dragHandle} {...provided.dragHandleProps}>
            <IconGripVertical size={18} stroke={1.8} />
          </div>

          <div className={styles.moduleCard}>
            <button
              type="button"
              className={styles.moduleToggle}
              aria-expanded={isModuleAccordionOpen(module.id)}
              onClick={() => toggleModuleAccordion(module.id)}
            >
              <strong>{`${index + 1}. ${module.title}`}</strong>
              <span className={styles.moduleToggleEnd}>
                <Tooltip
                  label={`Last updated at ${formatDateWithTime(module.updatedAt)}`}
                  position="bottom"
                >
                  <span>Updated {dayjs(module.updatedAt).format('D MMM YYYY')}</span>
                </Tooltip>
              </span>
            </button>
            <Collapse sx={{ width: '100%' }} in={isModuleAccordionOpen(module.id)}>
              <div className={styles.moduleBody}>
                <EditModule
                  trainingProgramId={props.trainingProgram.id}
                  moduleId={module.id}
                  module={module}
                />
              </div>
            </Collapse>
          </div>
        </div>
      )}
    </Draggable>
  ));

  const program = props.trainingProgram;

  return (
    <AdminLayout
      back={{ href: '/admin/training-programs', label: 'Courses' }}
      breadcrumbs={[
        { title: 'Courses', href: '/admin/training-programs' },
        {
          title: program.title,
          href: `/admin/training-programs/${program?.id}`,
        },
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
              <StatusBadge status={program.archived ? 'Archived' : 'Published'} />
              <span>{plural(program.modules.length, 'Module', 'Modules')}</span>
            </div>
          </div>
        </div>
        <Button component={Link} href={`/training-program/${program.id}`} variant="default">
          Preview Training Program
        </Button>
      </header>

      {program.archived ? (
        <Alert mb="lg" icon={<IconAlertCircle />} color="red" title="Training Program archived">
          This training program is archived. You can unarchive it in the settings tab.
        </Alert>
      ) : null}
      <Tabs value={activeTab} onTabChange={(value) => setActiveTab(value as TrainingProgramTab)}>
        <Tabs.List className={styles.tabs} aria-label="Course sections">
          <Tabs.Tab value={tabs.details.value}>{tabs.details.title}</Tabs.Tab>
          <Tabs.Tab value={tabs.modules.value}>{tabs.modules.title}</Tabs.Tab>
          <Tabs.Tab value={tabs.resources.value}>{tabs.resources.title}</Tabs.Tab>
          <Tabs.Tab value={tabs.enrolledBy.value}>{tabs.enrolledBy.title}</Tabs.Tab>
          <Tabs.Tab value={tabs.settings.value}>{tabs.settings.title}</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="details">
          <EditTrainingProgramDetails trainingProgram={program} />
        </Tabs.Panel>
        <Tabs.Panel value={tabs.modules.value}>
          <div className={styles.moduleList}>
            <div className={styles.toolbarEnd}>
              <Popover
                opened={openedAddNewModule}
                onChange={toggleAddNewModule}
                width={340}
                trapFocus
                position="bottom-end"
                shadow="md"
                radius={24}
              >
                <Popover.Target>
                  <Button
                    onClick={() => toggleAddNewModule()}
                    radius="xl"
                    className={styles.btnSm}
                    leftIcon={<IconPlus size={14} stroke={2.6} />}
                    styles={{ leftIcon: { marginRight: 4 } }}
                  >
                    Add new module
                  </Button>
                </Popover.Target>
                <Popover.Dropdown
                  sx={(theme) => ({
                    background: theme.colorScheme === 'dark' ? theme.colors.dark[7] : theme.white,
                  })}
                  w="100%"
                  p={18}
                >
                  <AddNewModuleForm
                    cancel={() => toggleAddNewModule()}
                    trainingProgramId={program.id}
                  />
                </Popover.Dropdown>
              </Popover>
            </div>
            <Box pos="relative">
              {program?.modules && program?.modules.length > 0 && windowReady ? (
                <DragDropContext
                  onDragEnd={({ destination, source }) => {
                    if (!destination) {
                      return;
                    }
                    handleModuleOrderChange({
                      source: source.index,
                      destination: destination.index,
                      trainingProgramId: program.id,
                    });
                  }}
                >
                  <Droppable droppableId="dnd-list" direction="vertical">
                    {(provided) => (
                      <div ref={provided.innerRef} {...provided.droppableProps}>
                        {items}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>
              ) : (
                <Alert icon={<IconInfoCircle />} radius="lg">
                  Empty training program. Click "Add new module" to add new module.
                </Alert>
              )}
            </Box>
          </div>
        </Tabs.Panel>
        <Tabs.Panel value={tabs.resources.value}>
          <div className={styles.stack}>
            <section className={styles.panel} aria-labelledby="course-resources-title">
              <h2 id="course-resources-title" className={styles.panelTitle}>
                Training Program Resources
              </h2>
              <Resources
                permissions={rabc.permissions}
                emptyMessage='There are no resources for this training program. Click "Add new resource" to add new resource.'
                resourceFiles={program.resourceFiles}
              />
              <Button
                variant="subtle"
                radius="xl"
                mt={12}
                className={styles.ghost}
                leftIcon={<IconPlus size={14} stroke={2.6} />}
                styles={{ leftIcon: { marginRight: 4 } }}
                onClick={() => handleAttachmentUpload('resourceFile')}
              >
                Add new resource
              </Button>
            </section>
            <section className={styles.panel} aria-labelledby="course-projects-title">
              <h2 id="course-projects-title" className={styles.panelTitle}>
                Project Files
              </h2>
              <ProjectFiles
                permissions={rabc.permissions}
                projectFiles={program.projectFiles}
                emptyMessage='There are no projects for this training program. Click "Add new project file" to add new resource.'
              />
              <Button
                variant="subtle"
                radius="xl"
                className={styles.ghost}
                leftIcon={<IconPlus size={14} stroke={2.6} />}
                styles={{ leftIcon: { marginRight: 4 } }}
                onClick={() => handleAttachmentUpload('projectFile')}
              >
                Add new project file
              </Button>
            </section>
          </div>
        </Tabs.Panel>
        <Tabs.Panel value={tabs.enrolledBy.value}>
          {viewAccessActivityHistory ? (
            <section className={styles.panel}>
              <AccessActivityHistory
                close={() => setViewAccessActivityHistory(false)}
                trainingProgramId={program.id}
              />
            </section>
          ) : (
            <div className={styles.stack}>
              <section className={styles.panel} aria-labelledby="course-enrolled-title">
                <EnrolledBy
                  titleId="course-enrolled-title"
                  openAccessActivityHistory={() => setViewAccessActivityHistory(true)}
                  trainingProgramId={program.id}
                />
              </section>
              <section
                className={`${styles.panel} ${styles.flushContainer} ${fieldsClass}`}
                aria-labelledby="course-enroll-title"
              >
                <h2 id="course-enroll-title" className={styles.panelTitle}>
                  Enroll trainees
                </h2>
                <BulkEnrollment trainingProgramId={program.id} layout="card" />
              </section>
            </div>
          )}
        </Tabs.Panel>
        <Tabs.Panel value={tabs.settings.value}>
          <section className={styles.panel} aria-labelledby="course-archive-title">
            <h2 id="course-archive-title" className={styles.panelTitle}>
              Archive
            </h2>
            <p className={styles.panelSub}>
              Archived training programs are no longer available for enrolled trainees. You can
              unarchive at any time.
            </p>
            <Button
              color="red"
              radius="xl"
              className={program.archived ? undefined : styles.danger}
              variant={program.archived ? 'outline' : 'filled'}
              onClick={() => {
                if (program.archived) {
                  return handleArchive();
                }
                return handleArchiveTrainingProgram();
              }}
              loading={
                deleteTrainingProgramMutation.isPending || trainingProgramArchiveMutation.isPending
              }
            >
              {program.archived ? 'Unarchive training program' : 'Archive training program'}
            </Button>
          </section>
        </Tabs.Panel>
      </Tabs>
      <Space h="xl" />
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired<{
  trainingProgram: AdminProgramContent;
}>({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, [
      'read:training-programs',
      'update:training-programs',
      'create:training-programs',
    ] as Permission[]);
    const programId = idSchema.parse(context.params?.trainingProgramId);
    const trainingProgram = await backendForPage<AdminProgramContent | null>(
      context,
      `/api/lms/training-programs/${programId}/admin-content`
    );
    if (!trainingProgram) return { notFound: true };
    return {
      props: {
        trainingProgram,
      },
    };
  },
});

export default TrainingProgramAdminPage;
