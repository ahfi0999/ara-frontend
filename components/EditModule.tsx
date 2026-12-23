import {
  ActionIcon,
  Badge,
  Button,
  Center,
  Chip,
  Flex,
  Group,
  Space,
  Stack,
  Table,
  Text,
  TextInput,
  Tooltip,
  UnstyledButton,
  useMantineTheme,
} from '@mantine/core';
import { Module, Topic } from '../types/training-programs';
import { IconExternalLink, IconPlus, IconTrash, IconX } from '@tabler/icons-react';
import styles from './admin/courses/Courses.module.css';
import {
  DIALOG_WIDTH,
  confirmClassNames,
  confirmDanger,
  dialogClassNames,
  fieldsClass,
} from './admin/admin-dialog';
import { modals, openContextModal } from '@mantine/modals';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/router';
import RecordingLinkPicker from './RecordingLinkPicker';
import AddRecordingLink from './AddRecordingLink';
import TopicNameSuggestions, { SuggestNamesButton, isVimeoLink, needsName } from './TopicNameSuggestions';
import http from '../lib/http-client';
import { notify } from '../lib/notify';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';
import { attachmentSchema, idSchema, updateModuleSchema } from '../lib/schemas/zod-schemas';
import DownloadFile from './DownloadFile';
import DownloadFileLink from './DownloadFileLink';
import { useEffect, useState } from 'react';
import useUnsavedChangesGuard from '../lib/use-unsaved-changes';

const formInputSchema = updateModuleSchema.pick({
  title: true,
  topics: true,
});

type EditTopicsProps = {
  trainingProgramId: number;
  moduleId: number;
  module: Module;
  /**
   * Trainer editing: deleting a module or a saved lesson also removes trainee progress,
   * so those controls are admin-only (the backend enforces the same rule).
   */
  trainerMode?: boolean;
};

type FormInputData = z.infer<typeof formInputSchema>;

function EditModule(props: EditTopicsProps) {
  const { register, handleSubmit, control, reset, formState, watch, setValue, getValues } = useForm<FormInputData>({
    resolver: zodResolver(formInputSchema),
    defaultValues: {
      ...props.module,
      topics: [...props.module.topics.sort((a, b) => a.id - b.id)],
    },
  });

  const deleteModuleMutation = useMutation({
    mutationKey: ['trainingPrograms', 'deleteModule'],
    mutationFn: async (moduleId: number) => {
      const response = await http.delete(`/api/modules/${moduleId}`);
      return response.data;
    },
    onSuccess: () => {
      refreshData();
      notify({
        title: 'Module deleted',
        message: 'Module deleted successfully',
        type: 'success',
      });
    },
  });

  const handleDeleteModule = (module: Pick<Module, 'id' | 'title'>) => {
    modals.openConfirmModal({
      title: 'Please confirm',
      withCloseButton: false,
      size: DIALOG_WIDTH,
      classNames: confirmClassNames,
      children: (
        <Text size="sm" color="dimmed">
          Are you sure you want to delete the module {module.title}? All topics will be deleted as
          well.
        </Text>
      ),
      labels: { confirm: 'Confirm', cancel: 'Cancel' },
      confirmProps: { className: confirmDanger },
      cancelProps: { variant: 'default' },
      onConfirm: () => {
        deleteModuleMutation.mutate(module.id);
      },
      onCancel: () => {
        modals.closeAll();
      },
    });
  };

  const { fields, append, prepend, remove, swap, move, insert } = useFieldArray({
    control, // control props comes from useForm (optional: if you are using FormContext)
    name: 'topics', // unique name for your Field Array
    keyName: 'key',
  });

  // Ask before removing a topic: once the module is saved, a saved topic is deleted for good,
  // together with trainees' progress on it. A new, still-empty row has nothing to lose.
  const handleDeleteTopic = (index: number, saved: boolean) => {
    const title = getValues(`topics.${index}.title`)?.trim();
    if (!saved && !title) {
      remove(index);
      return;
    }
    modals.openConfirmModal({
      title: 'Delete this topic?',
      withCloseButton: false,
      size: DIALOG_WIDTH,
      classNames: confirmClassNames,
      children: (
        <Text size="sm" color="dimmed">
          {title ? `"${title}"` : 'This topic'} will be removed from this module.
          {saved
            ? ' When you press Save it is deleted for good, along with trainees’ progress on it.'
            : ''}
        </Text>
      ),
      labels: { confirm: 'Delete topic', cancel: 'Cancel' },
      confirmProps: { className: confirmDanger },
      cancelProps: { variant: 'default' },
      onConfirm: () => remove(index),
    });
  };

  // A class recording picked for a lesson: fill its link, and name an empty lesson after the class
  // (a title already typed is kept).
  const applyRecording = (index: number, url: string, title: string) => {
    setValue(`topics.${index}.videoLink`, url, { shouldDirty: true, shouldValidate: true });
    if (!getValues(`topics.${index}.title`)?.trim()) {
      setValue(`topics.${index}.title`, title, { shouldDirty: true, shouldValidate: true });
    }
  };

  // Suggested names for a lesson's Vimeo video come by themselves when its link was added or changed
  // in this edit, or when the lesson has no real name yet (see needsName); otherwise the sparkle
  // button in the name box asks for them.
  const watchedTopics = watch('topics') ?? [];
  const moduleTitle = watch('title') ?? '';
  const savedLink = (id: number | undefined) =>
    id ? props.module.topics.find((t) => t.id === id)?.videoLink ?? null : null;
  const applySuggestion = (index: number, title: string) =>
    setValue(`topics.${index}.title`, title, { shouldDirty: true, shouldValidate: true });
  const [nameRequests, setNameRequests] = useState<Record<string, number>>({});
  const requestNames = (key: string) =>
    setNameRequests((asked) => ({ ...asked, [key]: (asked[key] ?? 0) + 1 }));

  const router = useRouter();
  const refreshData = () => {
    router.replace(router.asPath);
  };

  const handleAttachmentUpload = (topicId: number) => {
    openContextModal({
      modal: 'uploadAttachment',
      title: 'Upload Attachment',
      size: DIALOG_WIDTH,
      classNames: dialogClassNames,
      innerProps: {
        attachmentType: 'topicFile',
        topicId,
      },
    });
  };

  const mutation = useMutation({
    mutationKey: ['update-module', props.moduleId],
    mutationFn: async (data: FormInputData) => {
      const response = await http.put(`/api/modules/${props.moduleId}`, {
        ...data,
        trainingProgramId: props.trainingProgramId,
      });
      return response.data;
    },
    onSuccess: (data) => {
      notify({
        message: 'Modules updated successfully',
        type: 'success',
        id: 'module-update-success',
      });
    },
    onSettled: () => {
      refreshData();
    },
  });

  useEffect(() => {
    reset({ ...props.module, topics: [...props.module.topics.sort((a, b) => a.id - b.id)] });
  }, [props.module]);

  const onSubmit = async (data: FormInputData) => {
    mutation.mutate(data);
  };

  useUnsavedChangesGuard(formState.isDirty && !mutation.isPending);

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Stack spacing="md">
        <Flex align="flex-end" gap={10} className={fieldsClass}>
          <TextInput
            w="100%"
            label="Module Title"
            {...register('title')}
            error={formState.errors?.title?.message}
          />
          {!props.trainerMode && (
          <Tooltip label="Delete module">
            <ActionIcon
              size={48}
              radius="xl"
              color="red"
              variant="subtle"
              className={styles.iconButton}
              aria-label={`Delete module ${props.module.title}`}
              onClick={() => handleDeleteModule(props.module)}
            >
              <IconTrash size={18} />
            </ActionIcon>
          </Tooltip>
          )}
        </Flex>
        <div className="ui-table-region">
          <Table verticalSpacing="sm" className={fieldsClass}>
            <thead>
              <tr>
                <th style={{ width: 40 }}>#</th>
                <th>Topic</th>
                <th>Link</th>
                <th style={{ width: 70 }}>Delete</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((topic, index) => {
                const attachments =
                  props.module.topics.find((t) => t.id === topic.id)?.attachments ?? [];
                const link = watchedTopics[index]?.videoLink ?? null;
                const name = watchedTopics[index]?.title ?? '';

                return (
                  <tr key={topic.key}>
                    <td>{index + 1}</td>
                    <td>
                      <TextInput
                        aria-label={`Topic ${index + 1}`}
                        {...register(`topics.${index}.title`)}
                        error={formState.errors?.topics?.[index]?.title?.message}
                        rightSectionWidth={44}
                        rightSection={
                          isVimeoLink(link) ? (
                            <SuggestNamesButton
                              topic={index + 1}
                              onClick={() => requestNames(topic.key)}
                            />
                          ) : undefined
                        }
                      />
                      <TopicNameSuggestions
                        trainingProgramId={props.trainingProgramId}
                        link={link}
                        autoAsk={Boolean(link && link !== savedLink(topic.id)) || needsName(name)}
                        requested={nameRequests[topic.key] ?? 0}
                        moduleTitle={moduleTitle}
                        earlierTopics={watchedTopics.slice(0, index).map((t) => t?.title ?? '')}
                        current={name}
                        onUse={(title) => applySuggestion(index, title)}
                        showSetupHint={!props.trainerMode}
                      />
                      {
                        // Show attachments only if topic is already created
                        topic.id ? (
                          <div className={styles.attachments}>
                            Attachments:{attachments.length === 0 ? ' none' : ' '}
                            {attachments.map((attachment, i) => (
                              <span key={attachment.id} className={styles.attachmentLink}>
                                <DownloadFileLink
                                  link={attachment.file}
                                  title={attachment.title}
                                />
                                {i < attachments.length - 1 ? ', ' : ''}
                              </span>
                            ))}
                            {' · '}
                            <button
                              type="button"
                              className={styles.attachmentAdd}
                              onClick={
                                topic.id
                                  ? () => handleAttachmentUpload(idSchema.parse(topic.id))
                                  : () => {}
                              }
                            >
                              Add Attachment
                            </button>
                          </div>
                        ) : null
                      }
                    </td>
                    <td>
                      <TextInput
                        aria-label={`Topic ${index + 1} link`}
                        {...register(`topics.${index}.videoLink`)}
                        error={formState.errors?.topics?.[index]?.videoLink?.message}
                      />
                      {props.trainerMode ? (
                        <RecordingLinkPicker
                          trainingProgramId={props.trainingProgramId}
                          onPick={(url, title) => applyRecording(index, url, title)}
                        />
                      ) : (
                        <AddRecordingLink
                          trainingProgramId={props.trainingProgramId}
                          onPick={(url, title) => applyRecording(index, url, title)}
                        />
                      )}
                    </td>
                    <td>
                      {props.trainerMode && topic.id ? null : (
                      <Tooltip label={`Delete topic "${topic.title}"`}>
                        <ActionIcon
                          onClick={() => handleDeleteTopic(index, Boolean(topic.id))}
                          color="red"
                          variant="subtle"
                          radius="xl"
                          size={40}
                          className={styles.iconButton}
                          aria-label={`Delete topic ${index + 1}`}
                        >
                          <IconX size={18} />
                        </ActionIcon>
                      </Tooltip>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>
        {formState.errors.topics && (
          <Text color="red" size="sm">
            {formState.errors.topics.message}
          </Text>
        )}
        <Group position="apart">
          <Button
            variant="subtle"
            radius="xl"
            className={styles.ghost}
            leftIcon={<IconPlus size={14} stroke={2.6} />}
            styles={{ leftIcon: { marginRight: 4 } }}
            onClick={() => {
              append({
                title: '',
                videoLink: null,
              });
            }}
          >
            Add Topic
          </Button>
          <Group spacing={8}>
            <Button
              variant="default"
              radius="xl"
              className={styles.btnSm}
              disabled={!formState.isDirty}
              onClick={() => {
                reset(props.module);
              }}
            >
              Reset
            </Button>
            <Button
              type="submit"
              radius="xl"
              className={styles.btnSm}
              disabled={!formState.isDirty}
              loading={mutation.isPending}
            >
              Save
            </Button>
          </Group>
        </Group>
      </Stack>
    </form>
  );
}

export default EditModule;
