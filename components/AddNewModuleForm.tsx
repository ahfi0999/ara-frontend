import { Button, Group, Paper, Stack, TextInput } from '@mantine/core';
import { useFocusTrap } from '@mantine/hooks';
import { useMutation } from '@tanstack/react-query';
import http from '../lib/http-client';
import { notify } from '../lib/notify';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { addModuleSchema } from '../lib/schemas/zod-schemas';
import { z } from 'zod';
import { useRouter } from 'next/router';
import styles from './admin/courses/Courses.module.css';
import { fieldsClass } from './admin/admin-dialog';

type AddNewModuleFormProps = {
  trainingProgramId: number;
  cancel: () => void;
};

type FormInputData = z.infer<typeof addModuleSchema>;

function AddNewModuleForm(props: AddNewModuleFormProps) {
  // TODO: Fix focus issue
  // + breaks drag and drop
  //   const focusTrapRef = useFocusTrap(true);
  const { register, handleSubmit, formState } = useForm<FormInputData>({
    resolver: zodResolver(addModuleSchema),
  });
  const router = useRouter();

  const addModuleMutation = useMutation({
    mutationKey: ['trainingPrograms', 'addModule', props.trainingProgramId.toString()],
    mutationFn: async (data: FormInputData) => {
      const response = await http.post(`/api/modules`, {
        ...data,
        trainingProgramId: props.trainingProgramId,
      });
      return response.data;
    },
    onSuccess: (data) => {
      notify({
        title: 'Module added',
        message: 'Module added successfully',
        type: 'success',
      });
      router.replace(router.asPath);
      props.cancel();
    },
  });

  const onSubmit = (data: FormInputData) => {
    addModuleMutation.mutate(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Stack spacing={12} className={fieldsClass}>
        <TextInput w="100%" label="Module name" {...register('title')} />
        <Button
          type="submit"
          fullWidth
          className={styles.btnSm}
          loading={addModuleMutation.isPending}
          disabled={formState.isSubmitting}
        >
          {addModuleMutation.isPending ? 'Submitting' : 'Submit'}
        </Button>
      </Stack>
    </form>
  );
}

export default AddNewModuleForm;
