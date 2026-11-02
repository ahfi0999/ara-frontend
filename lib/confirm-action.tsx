import { Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { DIALOG_WIDTH, confirmClassNames, confirmDanger } from '../components/admin/admin-dialog';

/** Same decision as a browser confirm, with Mantine focus trapping/restoration. */
export function confirmAction(
  message: string,
  label = 'Confirm',
  title = 'Confirm change'
): Promise<boolean> {
  return new Promise((resolve) => {
    modals.openConfirmModal({
      title,
      // Design confirm dialog: title and muted message, no close button, actions on the right.
      withCloseButton: false,
      size: DIALOG_WIDTH,
      classNames: confirmClassNames,
      children: (
        <Text size="sm" color="dimmed">
          {message}
        </Text>
      ),
      labels: { confirm: label, cancel: 'Cancel' },
      // Design danger red (#c2132a) for the destructive action.
      confirmProps: { color: 'red', className: confirmDanger },
      cancelProps: { variant: 'default', ...{ 'data-autofocus': true } },
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false),
      onClose: () => resolve(false),
    });
  });
}
