import { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { modals } from '@mantine/modals';

/**
 * Warn before leaving a page with unsaved form changes: an in-app dialog for
 * links inside the app, the browser's own prompt for closing or reloading.
 */
export default function useUnsavedChangesGuard(dirty: boolean) {
  const router = useRouter();
  const allowed = useRef(false);

  useEffect(() => {
    allowed.current = false;
    if (!dirty) return undefined;

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    const onRouteStart = (url: string) => {
      if (allowed.current || url.split(/[?#]/)[0] === router.asPath.split(/[?#]/)[0]) return;
      modals.openConfirmModal({
        title: 'Leave without saving?',
        children: 'You have unsaved changes on this page. If you leave now, they will be lost.',
        labels: { confirm: 'Leave page', cancel: 'Stay on this page' },
        confirmProps: { color: 'red' },
        onConfirm: () => {
          allowed.current = true;
          void router.push(url);
        },
      });
      // "cancelled" tells the page loader this is not a failed navigation.
      const paused = Object.assign(new Error('Navigation paused for unsaved changes'), { cancelled: true });
      router.events.emit('routeChangeError', paused, url);
      // Next.js stops a route change only when a handler throws.
      // eslint-disable-next-line no-throw-literal
      throw 'Navigation paused for unsaved changes';
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    router.events.on('routeChangeStart', onRouteStart);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      router.events.off('routeChangeStart', onRouteStart);
    };
  }, [dirty, router]);
}
