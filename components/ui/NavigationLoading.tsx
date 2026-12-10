import { ReactNode, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import ModuleLoading, { moduleName } from './ModuleLoading';

export default function NavigationLoading({ children, scrollId }: { children: ReactNode; scrollId?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState<{ url: string; updating: boolean } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // Read the current path through a ref so the router listeners stay subscribed
  // across query-only URL changes; re-subscribing there lost the pending target
  // and left the "Updating…" banner on screen.
  const currentPath = useRef(router.asPath);
  currentPath.current = router.asPath;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let target: string | null = null;
    const start = (url: string) => {
      clearTimeout(timer);
      target = url;
      setFailed(null);
      setPending(null);
      if (url.split('#')[0] === currentPath.current.split('#')[0]) return;
      const updating = url.split(/[?#]/)[0] === currentPath.current.split(/[?#]/)[0];
      timer = setTimeout(() => {
        setPending({ url, updating });
        if (!updating) document.getElementById(scrollId || '')?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }, 150);
    };
    const complete = (url: string) => {
      if (target !== url) return;
      clearTimeout(timer);
      target = null;
      setPending(null);
    };
    const error = (err: { cancelled?: boolean }, url: string) => {
      if (target !== url) return;
      complete(url);
      if (!err.cancelled) setFailed(url);
    };
    router.events.on('routeChangeStart', start);
    router.events.on('routeChangeComplete', complete);
    router.events.on('routeChangeError', error);
    return () => {
      clearTimeout(timer);
      router.events.off('routeChangeStart', start);
      router.events.off('routeChangeComplete', complete);
      router.events.off('routeChangeError', error);
    };
  }, [router.events, scrollId]);
  return <>
    {failed && <div role="alert" style={{ padding: '20px 40px' }}>
      Could not open {moduleName(failed)}. Your current page is still available.{' '}
      <button type="button" onClick={() => { void router.push(failed); }}>Retry</button>
    </div>}
    {pending && <div style={{ maxWidth: 1920, margin: '0 auto', padding: '28px clamp(16px, 2.5vw, 48px)' }}>
      <ModuleLoading name={moduleName(pending.url)} updating={pending.updating} />
    </div>}
    <div hidden={Boolean(pending && !pending.updating)} aria-busy={Boolean(pending)} style={{ height: '100%' }}>{children}</div>
  </>;
}
