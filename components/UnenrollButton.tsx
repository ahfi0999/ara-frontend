import { Center, Tooltip, ActionIcon, Text } from '@mantine/core';
import { IconUserMinus } from '@tabler/icons-react';
import { modals } from '@mantine/modals';
import styles from './admin/courses/Courses.module.css';
import { DIALOG_WIDTH, confirmClassNames, confirmDanger } from './admin/admin-dialog';
import useUnenrollMutation from '../hooks/useUnenrollMutation';

type UnenrollButtonProps = {
  trainingProgramId: number;
  userId: string;
  /** Shown in the confirmation, so the admin sees exactly who loses access. */
  userName?: string;
  onUnenroll?: () => void;
};

function UnenrollButton(props: UnenrollButtonProps) {
  const unenrollMutation = useUnenrollMutation(props.onUnenroll);
  const confirmUnenroll = () =>
    modals.openConfirmModal({
      title: 'Unenroll this trainee?',
      withCloseButton: false,
      size: DIALOG_WIDTH,
      classNames: confirmClassNames,
      children: (
        <Text size="sm" color="dimmed">
          {props.userName || 'This trainee'} will lose access to this course right away. Their
          progress is kept, so you can enroll them again later.
        </Text>
      ),
      labels: { confirm: 'Unenroll', cancel: 'Cancel' },
      confirmProps: { className: confirmDanger },
      cancelProps: { variant: 'default' },
      onConfirm: () =>
        unenrollMutation.mutate({
          userId: props.userId,
          trainingProgramId: props.trainingProgramId,
        }),
    });

  return (
    <Center>
      <Tooltip label="Unenroll user from training program">
        <ActionIcon
          aria-label="Unenroll user from training program"
          color="red"
          size={40}
          radius="xl"
          className={styles.iconButton}
          loading={
            unenrollMutation.isPending &&
            unenrollMutation.variables?.trainingProgramId === props.trainingProgramId
          }
          disabled={
            unenrollMutation.isPending &&
            unenrollMutation.variables?.trainingProgramId === props.trainingProgramId
          }
          onClick={confirmUnenroll}
        >
          <IconUserMinus size={18} />
        </ActionIcon>
      </Tooltip>
    </Center>
  );
}

export default UnenrollButton;
