import { Center, Tooltip, ActionIcon } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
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
          <IconX size="1.2rem" />
        </ActionIcon>
      </Tooltip>
    </Center>
  );
}

export default UnenrollButton;
