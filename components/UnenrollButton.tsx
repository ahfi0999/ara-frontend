import { Center, Tooltip, ActionIcon } from '@mantine/core';
import { IconUserMinus } from '@tabler/icons-react';
import styles from './admin/courses/Courses.module.css';
import useUnenrollMutation from '../hooks/useUnenrollMutation';

type UnenrollButtonProps = {
  trainingProgramId: number;
  userId: string;
  onUnenroll?: () => void;
};

function UnenrollButton(props: UnenrollButtonProps) {
  const unenrollMutation = useUnenrollMutation(props.onUnenroll);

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
          onClick={() =>
            unenrollMutation.mutate({
              userId: props.userId,
              trainingProgramId: props.trainingProgramId,
            })
          }
        >
          <IconUserMinus size={18} />
        </ActionIcon>
      </Tooltip>
    </Center>
  );
}

export default UnenrollButton;
