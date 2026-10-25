import { useEffect, useMemo } from 'react';
import { Alert, Button, Group, Select, Stack, TextInput, Textarea } from '@mantine/core';
import FileField from '../../../components/FileField';
import AdminLayout from '../../../layouts/admin-layout';
import { trainingProgramDetailsSchema } from '../../../lib/schemas/zod-schemas';
import { z } from 'zod';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Image from 'next/image';
import { useMutation, useQuery } from '@tanstack/react-query';
import http from '../../../lib/http-client';
import logger from '../../../lib/logger';
import { useRouter } from 'next/router';
import { notify } from '../../../lib/notify';
import { withPageAuthRequired } from '../../../lib/page-auth';
import content from '../../../lib/data/content';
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

      if (data.contentLink) {
        formData.append('contentLink', data.contentLink);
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
  logger.error(formState.errors);

  const onSubmit = (data: FormInputData) => {
    mutation.mutate(data);
  };

  return (
    <AdminLayout
      title={'New Training Program'}
      breadcrumbs={[
        { title: 'Admin', href: '/admin' },
        { title: 'Training Programs', href: '/admin/training-programs' },
        {
          title: 'New Training Program',
          href: `/admin/training-programs/new`,
        },
      ]}
    >
      <form onSubmit={handleSubmit(onSubmit)}>
        <Stack>
          {mutation.isError && (
            <Alert color="red" role="alert" title="Course could not be created">
              {(mutation.error as any)?.response?.data?.message || mutation.error?.message ||
                'Please check the details and try again.'}
            </Alert>
          )}
          <TextInput
            label="Title"
            placeholder="Title"
            {...register('title')}
            error={formState.errors.title?.message}
            description="Training Program title"
          />
          <Textarea
            label="Description"
            placeholder="Description"
            {...register('description')}
            error={formState.errors.description?.message}
            description="Training Program description"
          />

          <Controller
            name="contentLink"
            control={control}
            render={({ field, fieldState }) => (
              <Select
                data={content}
                label="Content"
                error={fieldState.error?.message}
                value={field.value}
                clearable
                onChange={(value) => field.onChange(value || undefined)}
              />
            )}
          />

          <Controller
            name="picture"
            control={control}
            render={({ field, fieldState }) => (
              <FileField
                {...field}
                accept="image/*"
                label="Picture"
                error={fieldState.error?.message}
                description="Training Program picture"
              />
            )}
          />
          {picturePreview ? (
            <Image alt="Picture" src={picturePreview} width={200} height={200} />
          ) : null}
          <TextInput
            label="Live training batch link"
            placeholder="Live training batch link"
            {...register('liveLink')}
            error={formState.errors.liveLink?.message}
            description="Link to the live training batch"
          />
          <Group position="right">
            <Button type="submit" disabled={formState.isSubmitting} loading={mutation.isPending}>
              {mutation.isPending ? 'Creating...' : 'Create'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => reset()}
              disabled={formState.isSubmitting}
            >
              Reset
            </Button>
          </Group>
        </Stack>
      </form>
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
