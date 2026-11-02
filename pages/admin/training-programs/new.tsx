import { useEffect, useMemo } from 'react';
import { Alert, Button, Stack, TextInput, Textarea } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import CourseCard from '../../../components/admin/courses/CourseCard';
import styles from '../../../components/admin/courses/Courses.module.css';
import useUnsavedChangesGuard from '../../../lib/use-unsaved-changes';
import FileField from '../../../components/FileField';
import drop from '../../../components/admin/PictureDrop.module.css';
import { fieldsClass } from '../../../components/admin/admin-dialog';
import AdminLayout from '../../../layouts/admin-layout';
import { trainingProgramDetailsSchema } from '../../../lib/schemas/zod-schemas';
import { z } from 'zod';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import http from '../../../lib/http-client';
import logger from '../../../lib/logger';
import { useRouter } from 'next/router';
import { notify } from '../../../lib/notify';
import { withPageAuthRequired } from '../../../lib/page-auth';
import { checkAuthorizationForPage } from '../../../lib/auth-utils';

const trainingProgramSchemaWithPictureFile = trainingProgramDetailsSchema.extend({
  picture: z.any().refine((file) => file instanceof File, {
    message: 'Picture is required',
  }),
});

type FormInputData = z.infer<typeof trainingProgramSchemaWithPictureFile>;

function NewTrainingProgramPage() {
  const { register, handleSubmit, control, reset, formState, watch } = useForm<FormInputData>({
    resolver: zodResolver(trainingProgramSchemaWithPictureFile),
  });

  const router = useRouter();
  const mutation = useMutation({
    mutationKey: ['trainingPrograms', 'create'],
    mutationFn: async (data: FormInputData) => {
      const formData = new FormData();
      formData.append('title', data.title);
      formData.append('description', data.description);
      if (data.liveLink) {
        formData.append('liveLink', data.liveLink);
      }

      formData.append('picture', data.picture);

      logger.info('formData', formData);
      const response = await http.post('/api/training-programs', formData);
      return response.data;
    },
    onSuccess: (data) => {
      router.push(`/admin/training-programs/${data.id}`);
      notify({
        title: 'Training Program created',
        message: 'Training Program created successfully',
        type: 'success',
      });
    },
  });

  const pictureFile = watch('picture');
  const picturePreview = useMemo(
    () => (pictureFile ? URL.createObjectURL(pictureFile) : null),
    [pictureFile]
  );
  useEffect(
    () => () => {
      if (picturePreview) URL.revokeObjectURL(picturePreview);
    },
    [picturePreview]
  );

  const onSubmit = (data: FormInputData) => {
    mutation.mutate(data);
  };

  useUnsavedChangesGuard(formState.isDirty && !mutation.isPending && !mutation.isSuccess);
  const titleValue = watch('title');
  const previewTitle = titleValue?.trim() || 'New Training Program';

  return (
    <AdminLayout
      title="New Training Program"
      subtitle="Add the basics now. Modules, lessons and resources are added after the program is created."
      back={{ href: '/admin/training-programs', label: 'Courses' }}
      breadcrumbs={[
        { title: 'Courses', href: '/admin/training-programs' },
        {
          title: 'New Training Program',
          href: `/admin/training-programs/new`,
        },
      ]}
    >
      <div className={styles.newGrid}>
        <form onSubmit={handleSubmit(onSubmit)} className={styles.panel}>
          <Stack spacing={20} className={fieldsClass}>
            {mutation.isError && (
              <Alert color="red" role="alert" title="Course could not be created">
                {(mutation.error as any)?.response?.data?.message ||
                  mutation.error?.message ||
                  'Please check the details and try again.'}
              </Alert>
            )}
            <TextInput
              label="Title"
              withAsterisk
              placeholder="Training Program title"
              {...register('title')}
              error={formState.errors.title?.message}
            />
            <Textarea
              label="Description"
              placeholder="Training Program description"
              minRows={5}
              autosize
              {...register('description')}
              error={formState.errors.description?.message}
            />
            <Controller
              name="picture"
              control={control}
              render={({ field, fieldState }) => (
                <FileField
                  {...field}
                  accept="image/*"
                  label="Picture"
                  withAsterisk
                  placeholder="Training Program picture"
                  classNames={{ input: `${drop.drop} ${drop.large}` }}
                  error={fieldState.error?.message}
                />
              )}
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
              radius="xl"
              onClick={() => reset()}
              disabled={formState.isSubmitting}
            >
              Reset
            </Button>
            <Button
              type="submit"
              radius="xl"
              disabled={formState.isSubmitting}
              loading={mutation.isPending}
              rightIcon={<IconArrowRight size={16} />}
            >
              {mutation.isPending ? 'Creating...' : 'Create'}
            </Button>
          </div>
        </form>

        <aside className={styles.preview} aria-label="Card preview">
          <span className={styles.previewLabel}>Card preview</span>
          <CourseCard title={previewTitle} picture={picturePreview} moduleCount={0} enrolled={0} />
        </aside>
      </div>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'create:training-programs');
    return {
      props: {},
    };
  },
});

export default NewTrainingProgramPage;
