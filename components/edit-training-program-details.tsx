import { zodResolver } from '@hookform/resolvers/zod';
import { Stack, TextInput, Textarea, FileInput, Group, Button, Select } from '@mantine/core';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/router';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import http from '../lib/http-client';
import { notify } from '../lib/notify';
import Image from 'next/image';
import { trainingProgramDetailsSchema } from '../lib/schemas/zod-schemas';
import type { AdminProgramContent } from '../types/backend';
import content from '../lib/data/content';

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
    onSuccess: () => {
      refreshData();
      notify({
        title: 'Training Program updated',
        message: 'Training Program updated successfully',
        type: 'success',
      });
    },
  });

  const pictureFile: any = watch('picture');

  const onSubmit = (data: FormInputData) => {
    console.log(data, 'submit');
    updateTrainingProgramMutation.mutate(data);
  };
  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Stack>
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
              label="Content link"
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
            <FileInput
              {...field}
              accept="image/*"
              label="Picture"
              error={fieldState.error?.message}
              description="Training Program picture"
            />
          )}
        />
        {pictureFile || props.trainingProgram?.picture ? (
          <Image
            alt="Picture"
            src={
              Blob.prototype.isPrototypeOf(pictureFile)
                ? URL.createObjectURL(pictureFile)
                : z.string().parse(props.trainingProgram?.picture)
            }
            width={200}
            height={200}
            onLoad={() => URL.revokeObjectURL(pictureFile)}
          />
        ) : null}
        <TextInput
          label="Live training batch link"
          placeholder="Live training batch link"
          {...register('liveLink')}
          error={formState.errors.liveLink?.message}
          description="Link to the live training batch"
        />
        <Group position="right">
          <Button
            type="submit"
            disabled={formState.isSubmitting}
            loading={updateTrainingProgramMutation.isPending}
          >
            {updateTrainingProgramMutation.isPending ? 'Loading...' : 'Update'}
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
  );
}

export default EditTrainingProgramDetails;
