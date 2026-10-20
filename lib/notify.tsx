import { notifications } from '@mantine/notifications';
import { IconCheck, IconExclamationCircle, IconInfoCircle } from '@tabler/icons-react';
import { ShowNotificationOptions } from '../types/utils';

export function notify(options: ShowNotificationOptions) {
  switch (options.type) {
    case 'success':
      notifications.show({
        icon: <IconCheck />,
        color: 'teal',
        title: 'Success',
        autoClose: 5000,
        role: 'status',
        ...options,
      });
      break;
    case 'error':
      notifications.show({
        icon: <IconExclamationCircle />,
        color: 'red',
        title: 'Error',
        autoClose: false,
        role: 'alert',
        ...options,
      });
      break;
    case 'info':
      notifications.show({
        icon: <IconInfoCircle />,
        color: 'blue',
        title: 'Info',
        autoClose: 5000,
        role: 'status',
        ...options,
      });
      break;
    case 'warning':
      notifications.show({
        icon: <IconExclamationCircle />,
        color: 'orange',
        title: 'Alert',
        autoClose: 8000,
        role: 'status',
        ...options,
      });
      break;
    default:
      {
        const _exhaustiveCheck: never = options.type;
        return _exhaustiveCheck;
      }
      break;
  }
}
