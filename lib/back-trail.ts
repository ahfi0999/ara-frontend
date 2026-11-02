/**
 * Back navigation trail for this browser tab.
 *
 * Opening a page from inside another page records where the user came from,
 * so inner pages can offer "← {previous page}". Main menu pages start a fresh
 * trail. Coming back to a page that is on the trail removes it again.
 */
import type { NextRouter } from 'next/router';

export type TrailEntry = { url: string; title: string };

const KEY = 'back-trail';
export const TRAIL_EVENT = 'back-trail-change';

/** Pages reached from the main menus; each starts a new trail. */
const MENU_PAGES = new Set([
  '/admin',
  '/admin/batches',
  '/admin/training-programs',
  '/admin/analytics',
  '/admin/lead-management/leads',
  '/admin/crm',
  '/admin/trainers',
  '/admin/trainee-directory',
  '/admin/email-center',
  '/admin/templates',
  '/admin/email-logs',
  '/admin/slack',
  '/admin/zoom',
  '/admin/users-roles',
  '/admin/settings',
  '/dashboard',
  '/my-training',
  '/profile',
  '/trainer',
  '/reports',
]);

const pathOf = (url: string) => url.split(/[?#]/)[0];

export function readTrail(): TrailEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

function writeTrail(trail: TrailEntry[]) {
  sessionStorage.setItem(KEY, JSON.stringify(trail.slice(-12)));
  window.dispatchEvent(new Event(TRAIL_EVENT));
}

function currentTitle() {
  const heading = document.querySelector('main h1, [data-shell-scroll] h1');
  return (heading?.textContent || document.title.split('|')[0]).trim().replace(/\s+/g, ' ');
}

/** Wire the trail to the router once, from pages/_app. */
export function trackBackTrail(router: NextRouter) {
  let leaving: TrailEntry | null = null;

  const onStart = (url: string) => {
    if (pathOf(url) === pathOf(router.asPath)) return; // same page, e.g. a filter change
    leaving = { url: router.asPath, title: currentTitle() };
  };
  const onComplete = (url: string) => {
    let trail = readTrail();
    if (MENU_PAGES.has(pathOf(url))) {
      trail = [];
    } else if (trail.length && pathOf(trail[trail.length - 1].url) === pathOf(url)) {
      trail.pop(); // came back
    } else if (leaving && pathOf(leaving.url) !== pathOf(url)) {
      trail.push(leaving);
    }
    leaving = null;
    writeTrail(trail);
  };

  router.events.on('routeChangeStart', onStart);
  router.events.on('routeChangeComplete', onComplete);
  return () => {
    router.events.off('routeChangeStart', onStart);
    router.events.off('routeChangeComplete', onComplete);
  };
}
