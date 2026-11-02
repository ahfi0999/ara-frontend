import { zodResolver } from '@hookform/resolvers/zod';
import { Stack, TextInput, Textarea, FileButton, Button, Text } from '@mantine/core';
import { IconPhoto } from '@tabler/icons-react';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/router';
import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import http from '../lib/http-client';
import { notify } from '../lib/notify';
import useUnsavedChangesGuard from '../lib/use-unsaved-changes';
import { trainingProgramDetailsSchema } from '../lib/schemas/zod-schemas';
import type { AdminProgramContent } from '../types/backend';
import CourseCover from './ui/CourseCover';
import styles from './admin/courses/Courses.module.css';
import { fieldsClass } from './admin/admin-dialog';

const trainingProgramSchemaWithPictureFile = trainingProgramDetailsSchema.extend({
  picture: z.any().optional(),
});

type FormInputData = z.infer<typeof trainingProgramSchemaWithPictureFile>;

type EditTrainingProgramDetailsProps = {
  trainingProgram: AdminProgramContent;
};

function EditTrainingProgramDetails(props: EditTrainingProgramDetailsProps) {
  const router = useRouter();
  const refreshData = () => {
    router.replace(router.asPath);
  };
  const { register, handleSubmit, control, reset, formState, watch } = useForm<FormInputData>({
    resolver: zodResolver(trainingProgramSchemaWithPictureFile),
    defaultValues: {
      title: props.trainingProgram.title,
      description: props.trainingProgram.description,
      liveLink: props.trainingProgram.liveLink,
      picture: props.trainingProgram.picture,
      contentLink: props.trainingProgram.contentLink || undefined,
    },
  });

  useUnsavedChangesGuard(formState.isDirty && !formState.isSubmitting);

  const updateTrainingProgramMutation = useMutation({
    mutationKey: ['trainingPrograms', 'edit', props.trainingProgram.id.toString()],
    mutationFn: async (data: FormInputData) => {
      const formData = new FormData();
      formData.append('title', data.title);
      formData.append('description', data.description);
      if (data.liveLink) {
        formData.append('liveLink', data.liveLink);
      }
      if (data.contentLink) {
        formData.append('contentLink', data.contentLink);
      }

      formData.append('picture', data.picture);

      const response = await http.put(
        `/api/training-programs/${props.trainingProgram.id}`,
        formData
      );
      return response.data;
    },
    onSuccess: (_data, variables) => {
      // The saved values are the new baseline, so leaving no longer warns.
      reset(variables);
      refreshData();
      notify({
        title: 'Training Program updated',
        message: 'Training Program updated successfully',
        type: 'success',
      });
    },
  });

  const pictureFile: any = watch('picture');
  const titleValue = watch('title');
  const picturePreview = useMemo(
    () => (Blob.prototype.isPrototypeOf(pictureFile) ? URL.createObjectURL(pictureFile) : null),
    [pictureFile]
  );
  useEffect(
    () => () => {
      if (picturePreview) URL.revokeObjectURL(picturePreview);
    },
    [picturePreview]
  );
  const coverPicture =
    picturePreview ||
    (typeof pictureFile === 'string' && pictureFile) ||
    props.trainingProgram?.picture;

  const onSubmit = (data: FormInputData) => {
    updateTrainingProgramMutation.mutate(data);
  };
  return (
    <form onSubmit={handleSubmit(onSubmit)} className={styles.detailsGrid}>
      <section className={styles.panel} aria-labelledby="course-details-title">
        <h2 id="course-details-title" className={styles.panelTitle}>
          Course details
        </h2>
        <Stack spacing={20} className={fieldsClass}>
          <TextInput
            label="Title"
            placeholder="Training Program title"
            {...register('title')}
            error={formState.errors.title?.message}
          />
          <Textarea
            label="Description"
            placeholder="Training Program description"
            minRows={6}
            autosize
            {...register('description')}
            error={formState.errors.description?.message}
          />
          <TextInput
            label="Live training batch link"
            placeholder="Link to the live training batch"
            {...register('liveLink')}
            error={formState.errors.liveLink?.message}
          />
        </Stack>
        <div className={styles.actions}>
          <Button
            type="button"
            variant="default"
            onClick={() => reset()}
            disabled={formState.isSubmitting}
          >
            Reset
          </Button>
          <Button
            type="submit"
            disabled={formState.isSubmitting}
            loading={updateTrainingProgramMutation.isPending}
          >
            {updateTrainingProgramMutation.isPending ? 'Loading...' : 'Update'}
          </Button>
        </div>
      </section>

      <aside className={styles.panel} aria-labelledby="course-picture-title">
        <h2 id="course-picture-title" className={styles.panelTitle}>
          Picture
        </h2>
        <p className={styles.panelSub}>Shown on course cards and the learner dashboard.</p>
        <div className={styles.pictureMedia}>
          <CourseCover
            title={titleValue || props.trainingProgram.title}
            picture={coverPicture || null}
          />
        </div>
        <Controller
          name="picture"
          control={control}
          render={({ field, fieldState }) => (
            <>
              <FileButton onChange={field.onChange} accept="image/*">
                {(buttonProps) => (
                  <Button
                    {...buttonProps}
                    onBlur={field.onBlur}
                    variant="default"
                    radius="xl"
                    fullWidth
                    leftIcon={<IconPhoto size={16} aria-hidden="true" />}
                    aria-describedby="course-picture-hint"
                  >
                    Change picture
                  </Button>
                )}
              </FileButton>
              {Blob.prototype.isPrototypeOf(field.value) ? (
                <Text size="sm" mt={8} align="center" truncate>
                  {(field.value as File).name}
                </Text>
              ) : null}
              {fieldState.error?.message ? (
                <Text size="sm" color="red" mt={6} role="alert">
                  {fieldState.error.message}
                </Text>
              ) : null}
            </>
          )}
        />
        <p id="course-picture-hint" className={styles.hint}>
          PNG or JPG, landscape works best
        </p>
      </aside>
    </form>
  );
}

export default EditTrainingProgramDetails;
