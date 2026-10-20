import { Text } from '@mantine/core';
import { modals } from '@mantine/modals';

/** Same decision as a browser confirm, with Mantine focus trapping/restoration. */
export function confirmAction(message: string, label = 'Confirm'): Promise<boolean> {
  return new Promise((resolve) => {
    modals.openConfirmModal({
      title: 'Confirm change',
      children: <Text size="sm">{message}</Text>,
      labels: { confirm: label, cancel: 'Cancel' },
      confirmProps: { color: 'red' },
      cancelProps: { variant: 'default', ...{ 'data-autofocus': true } },
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false),
      onClose: () => resolve(false),
    });
  });
}
