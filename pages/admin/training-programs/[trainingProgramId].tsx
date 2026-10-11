import {
  Alert,
  Anchor,
  Box,
  Button,
  Collapse,
  Container,
  Flex,
  Group,
  Mark,
  Paper,
  Popover,
  Space,
  Stack,
  Tabs,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
  createStyles,
  rem,
} from '@mantine/core';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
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
  IconChevronDown,
  IconChevronUp,
  IconGripVertical,
  IconInfoCircle,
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
import { Permission } from '../../../types/auth0';
import BulkEnrollment from '../../../components/BulkEnrollment';
import AccessActivityHistory from '../../../components/AccessActivityHistory';

const useStyles = createStyles((theme) => ({
  item: {
    backgroundColor: theme.colorScheme === 'dark' ? theme.colors.dark[7] : theme.white,
  },

  dragHandle: {
    ...theme.fn.focusStyles(),
    width: rem(40),
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    color: theme.colorScheme === 'dark' ? theme.colors.dark[1] : theme.colors.gray[6],
  },

  accordionTarget: {
    ...theme.fn.focusStyles(),

    '&:hover': {
      backgroundColor: theme.colorScheme === 'dark' ? theme.colors.dark[6] : theme.colors.gray[0],
    },
  },
}));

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
  const { classes } = useStyles();

  const windowReady = useWindowReady();
  const [activeTab, setActiveTab] = useState<TrainingProgramTab | null>('details');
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
    newOrder[data.source] = moduleOrder[data.destination];
    newOrder[data.destination] = moduleOrder[data.source];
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
      children: (
        <Text size="sm">
          Are you sure you want to archive the training program{' '}
          <Mark>{props.trainingProgram.title}</Mark>? Training Program will not longer be available
          for enrolled trainees.
        </Text>
      ),
      labels: { confirm: 'Confirm', cancel: 'Cancel' },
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
        <Flex
          className={classes.item}
          ref={provided.innerRef}
          {...provided.draggableProps}
          align="center"
          gap="xl"
          w="100%"
          mb="xl"
        >
          <div className={classes.dragHandle} {...provided.dragHandleProps}>
            <IconGripVertical size="1.5rem" stroke={1.5} />
          </div>

          <Paper w="inherit" withBorder shadow="md">
            <UnstyledButton
              className={classes.accordionTarget}
              w="100%"
              onClick={() => toggleModuleAccordion(module.id)}
            >
              <Group position="apart" p="md">
                <Stack spacing={4}>
                  <Title order={5} pr="auto">
                    {`${index + 1}. ${module.title}`}
                  </Title>
                  <Text color="dimmed" size="sm">
                    <Tooltip label="Last updated at" position="bottom">
                      <span>{formatDateWithTime(module.updatedAt)}</span>
                    </Tooltip>
                  </Text>
                </Stack>
                {isModuleAccordionOpen(module.id) ? (
                  <IconChevronUp size="1.5rem" />
                ) : (
                  <IconChevronDown size="1.5rem" />
                )}
              </Group>
            </UnstyledButton>
            <Collapse sx={{ width: '100%' }} in={isModuleAccordionOpen(module.id)}>
              <Stack spacing="xl" p="md" pt="sm">
                <EditModule
                  trainingProgramId={props.trainingProgram.id}
                  moduleId={module.id}
                  module={module}
                />
              </Stack>
            </Collapse>
          </Paper>
        </Flex>
      )}
    </Draggable>
  ));

  return (
    <AdminLayout
      title={props.trainingProgram.title}
      breadcrumbs={[
        { title: 'Admin', href: '/admin' },
        { title: 'Training Programs', href: '/admin/training-programs' },
        {
          title: props.trainingProgram.title,
          href: `/admin/training-programs/${props.trainingProgram?.id}`,
        },
      ]}
    >
      {props.trainingProgram.archived ? (
        <Alert mb="lg" icon={<IconAlertCircle />} color="red" title="Training Program archived">
          This training program is archived. You can unarchive it in the settings tab.
        </Alert>
      ) : null}
      <Tabs
        value={activeTab}
        variant="default"
        onTabChange={(value) => setActiveTab(value as TrainingProgramTab)}
      >
        <Tabs.List mb="lg">
          <Tabs.Tab value={tabs.details.value}>
            <Title order={5}>{tabs.details.title}</Title>
          </Tabs.Tab>
          <Tabs.Tab value={tabs.modules.value}>
            <Title order={5}>{tabs.modules.title}</Title>
          </Tabs.Tab>
          <Tabs.Tab value={tabs.resources.value}>
            <Title order={5}>{tabs.resources.title}</Title>
          </Tabs.Tab>
          <Tabs.Tab value={tabs.enrolledBy.value}>
            <Title order={5}>{tabs.enrolledBy.title}</Title>
          </Tabs.Tab>
          <Tabs.Tab value={tabs.settings.value}>
            <Title order={5}>{tabs.settings.title}</Title>
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="details">
          <EditTrainingProgramDetails trainingProgram={props.trainingProgram} />
        </Tabs.Panel>
        <Tabs.Panel value={tabs.modules.value}>
          <Container fluid>
            <Stack spacing="xl">
              <Group position="right">
                <Popover
                  opened={openedAddNewModule}
                  onChange={toggleAddNewModule}
                  width={600}
                  trapFocus
                  position="left"
                  withArrow
                  shadow="md"
                >
                  <Popover.Target>
                    <Button onClick={() => toggleAddNewModule()} variant="outline">
                      Add new module
                    </Button>
                  </Popover.Target>
                  <Popover.Dropdown
                    sx={(theme) => ({
                      background: theme.colorScheme === 'dark' ? theme.colors.dark[7] : theme.white,
                    })}
                    w="100%"
                  >
                    <AddNewModuleForm
                      cancel={() => toggleAddNewModule()}
                      trainingProgramId={props.trainingProgram.id}
                    />
                  </Popover.Dropdown>
                </Popover>
              </Group>
              <Box pos="relative">
                {props.trainingProgram?.modules &&
                props.trainingProgram?.modules.length > 0 &&
                windowReady ? (
                  <DragDropContext
                    onDragEnd={({ destination, source }) => {
                      if (!destination) {
                        return;
                      }
                      handleModuleOrderChange({
                        source: source.index,
                        destination: destination.index,
                        trainingProgramId: props.trainingProgram.id,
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
                  <Alert icon={<IconInfoCircle />}>
                    Empty training program. Click "Add new module" to add new module.
                  </Alert>
                )}
              </Box>
            </Stack>
          </Container>
        </Tabs.Panel>
        <Tabs.Panel value={tabs.resources.value}>
          <Stack spacing="xl">
            <Stack spacing="md">
              <Title order={5}>Training Program Resources:</Title>
              <Resources
                permissions={rabc.permissions}
                emptyMessage='There are no resources for this training program. Click "Add new resource" to add new resource.'
                resourceFiles={props.trainingProgram.resourceFiles}
              />
              <Group>
                <Anchor fw="bold" onClick={() => handleAttachmentUpload('resourceFile')}>
                  + Add new resource
                </Anchor>
              </Group>
            </Stack>
            <Stack spacing="md">
              <Title order={5}>Project Files:</Title>
              <ProjectFiles
                permissions={rabc.permissions}
                projectFiles={props.trainingProgram.projectFiles}
                emptyMessage='There are no projects for this training program. Click "Add new project file" to add new resource.'
              />
              <Group>
                <Anchor fw="bold" onClick={() => handleAttachmentUpload('projectFile')}>
                  + Add new project file
                </Anchor>
              </Group>
            </Stack>
          </Stack>
        </Tabs.Panel>
        <Tabs.Panel value={tabs.enrolledBy.value}>
          {viewAccessActivityHistory ? (
            <AccessActivityHistory
              close={() => setViewAccessActivityHistory(false)}
              trainingProgramId={props.trainingProgram.id}
            />
          ) : (
            <>
              <EnrolledBy
                openAccessActivityHistory={() => setViewAccessActivityHistory(true)}
                trainingProgramId={props.trainingProgram.id}
              />
              <Space h="xl" />
              <BulkEnrollment trainingProgramId={props.trainingProgram.id} />
            </>
          )}
        </Tabs.Panel>
        <Tabs.Panel value={tabs.settings.value}>
          <Stack spacing="xl">
            <Group>
              <Button
                color="red"
                onClick={() => {
                  if (props.trainingProgram.archived) {
                    return handleArchive();
                  }
                  return handleArchiveTrainingProgram();
                }}
                loading={
                  deleteTrainingProgramMutation.isPending ||
                  trainingProgramArchiveMutation.isPending
                }
              >
                {props.trainingProgram.archived
                  ? 'Unarchive training program'
                  : 'Archive training program'}
              </Button>
            </Group>
          </Stack>
        </Tabs.Panel>
      </Tabs>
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
      context, `/api/lms/training-programs/${programId}/admin-content`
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
