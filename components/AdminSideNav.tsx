import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Drawer, UnstyledButton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import {
  IconFilter,
  IconInbox,
  IconBook2,
  IconBrandSlack,
  IconBrandVimeo,
  IconChartBar,
  IconChevronDown,
  IconLayoutDashboard,
  IconMail,
  IconMenu2,
  IconSettings,
  IconStack2,
  IconTemplate,
  IconShieldCheck,
  IconUser,
  IconUserSquare,
  IconUsers,
  IconVideo,
} from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from '../styles/admin-shell.module.css';
import SlidingDock from './ui/SlidingDock';

/*
 * Admin navigation, Timeline design: a floating dock instead of a left sidebar.
 * The 15 destinations, their order, hrefs and active rules are unchanged.
 * "Main" shows inline; the other sections open as menus from the dock.
 * On phones the dock becomes a bottom bar, and every section is in a drawer.
 */

type NavItemDef = {
  label: string;
  icon: React.FC<any>;
  href: string;
  activePaths?: string[];
};

type NavSection = { label: string; items: NavItemDef[] };

export const adminSections: NavSection[] = [
  {
    label: 'Main',
    items: [
      { label: 'Dashboard', icon: IconLayoutDashboard, href: '/admin' },
      { label: 'Batches', icon: IconStack2, href: '/admin/batches' },
      { label: 'Courses', icon: IconBook2, href: '/admin/training-programs' },
      { label: 'Reports', icon: IconChartBar, href: '/admin/analytics' },
    ],
  },
  {
    label: 'Management',
    items: [
      {
        label: 'Leads',
        icon: IconFilter,
        href: '/admin/lead-management/leads',
        activePaths: ['/admin/lead-management'],
      },
      { label: 'CRM', icon: IconUserSquare, href: '/admin/crm' },
      { label: 'Trainers', icon: IconUsers, href: '/admin/trainers' },
      {
        label: 'Trainee',
        icon: IconUser,
        href: '/admin/trainee-directory',
        activePaths: ['/admin/trainee-directory', '/admin/trainees'],
      },
    ],
  },
  {
    label: 'Communication',
    items: [
      { label: 'Email Center', icon: IconMail, href: '/admin/email-center' },
      { label: 'Templates', icon: IconTemplate, href: '/admin/templates' },
      { label: 'Email Logs', icon: IconInbox, href: '/admin/email-logs' },
      { label: 'Slack', icon: IconBrandSlack, href: '/admin/slack' },
    ],
  },
  {
    label: 'Integrations',
    items: [
      { label: 'Zoom Accounts', icon: IconVideo, href: '/admin/zoom' },
      { label: 'Vimeo', icon: IconBrandVimeo, href: '/admin/vimeo' },
    ],
  },
  {
    label: 'Settings',
    items: [
      { label: 'Users & Roles', icon: IconShieldCheck, href: '/admin/users-roles' },
      { label: 'Settings', icon: IconSettings, href: '/admin/settings' },
    ],
  },
];

// Integrations and Settings share one dock menu ("Setup"); each keeps its own
// labelled section inside it, so no destination moves or disappears.
const dockGroups: { label: string; sections: NavSection[] }[] = [
  { label: 'Management', sections: [adminSections[1]] },
  { label: 'Communication', sections: [adminSections[2]] },
  { label: 'Setup', sections: [adminSections[3], adminSections[4]] },
];

export function isNavItemActive(item: NavItemDef, pathname: string | null) {
  return (item.activePaths || [item.href]).some(
    (path) => pathname === path || (path !== '/admin' && !!pathname?.startsWith(`${path}/`))
  );
}

function DockLink({ item, pathname }: { item: NavItemDef; pathname: string | null }) {
  const active = isNavItemActive(item, pathname);
  return (
    <Link
      href={item.href}
      aria-label={item.label}
      aria-current={active ? 'page' : undefined}
      className={active ? styles.dockItemActive : styles.dockItem}
    >
      {item.label}
    </Link>
  );
}

function DockGroup({
  group,
  pathname,
}: {
  group: (typeof dockGroups)[number];
  pathname: string | null;
}) {
  const [opened, setOpened] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const holdsActive = group.sections.some((s) => s.items.some((i) => isNavItemActive(i, pathname)));
  useEffect(() => setOpened(false), [pathname]);
  useEffect(() => {
    if (!opened) return;
    const position = () => {
      const anchor = trigger.current?.getBoundingClientRect();
      const element = panel.current;
      if (!anchor || !element) return;
      const width = Math.min(240, window.innerWidth - 24);
      element.style.width = `${width}px`;
      element.style.left = `${Math.max(12, Math.min(anchor.left + anchor.width / 2 - width / 2, window.innerWidth - width - 12))}px`;
      element.style.top = `${anchor.bottom + 10}px`;
      element.style.maxHeight = `${Math.max(80, window.innerHeight - anchor.bottom - 24)}px`;
    };
    const outside = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpened(false);
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpened(false);
        trigger.current?.focus();
      }
    };
    const focusOutside = (event: FocusEvent) => {
      if (!panel.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpened(false);
    };
    position();
    panel.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', keyboard);
    document.addEventListener('focusin', focusOutside);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', keyboard);
      document.removeEventListener('focusin', focusOutside);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [opened, group.sections.length]);
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className={holdsActive ? styles.dockGroupActive : styles.dockItem}
        aria-expanded={opened}
        aria-controls={panelId}
        data-dock-active={holdsActive || undefined}
        onClick={() => setOpened((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (opened) panel.current?.querySelector<HTMLAnchorElement>('a')?.focus();
            else setOpened(true);
          }
        }}
      >
        {group.label}
        <IconChevronDown size={14} stroke={2} aria-hidden className={styles.chevron} data-open={opened || undefined} />
      </button>
      {opened && createPortal(
        <div ref={panel} id={panelId} className={`${styles.dockPanel} ${styles.dockDisclosure}`}>
          {group.sections.map((section) => (
            <nav aria-label={section.label} key={section.label} className={styles.dockPanelSection}>
              {group.sections.length > 1 && <span className={styles.dockPanelLabel}>{section.label}</span>}
              <div className={styles.dockPanelGrid}>
                {section.items.map((item) => {
                  const active = isNavItemActive(item, pathname);
                  return (
                    <Link key={item.href} href={item.href} aria-label={item.label}
                      aria-current={active ? 'page' : undefined} className={styles.dockPanelItem}
                      data-active={active || undefined} onClick={() => setOpened(false)}>
                      <span className={styles.dockPanelIcon}><item.icon size={17} stroke={1.8} aria-hidden /></span>
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </nav>
          ))}
        </div>, document.body
      )}
    </>
  );
}

/** Desktop and tablet: the floating dock that sits in the top bar. */
export function AdminDock() {
  const pathname = usePathname();
  return (
    <SlidingDock className={styles.dock} route={pathname}>
      <nav aria-label="Main" className={styles.dockInline}>
        {adminSections[0].items.map((item) => (
          <DockLink key={item.href} item={item} pathname={pathname} />
        ))}
      </nav>
      <span aria-hidden className={styles.dockDivider} />
      {dockGroups.map((group) => (
        <DockGroup key={group.label} group={group} pathname={pathname} />
      ))}
    </SlidingDock>
  );
}

/** Every section, as plain lists; used inside the phone drawer. */
function AllSections({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  return (
    <div className={styles.drawerSections}>
      {adminSections.map((section) => (
        <nav aria-label={section.label} key={section.label}>
          <span className={styles.dockPanelLabel}>{section.label}</span>
          <div className={styles.drawerList}>
            {section.items.map((item) => {
              const active = isNavItemActive(item, pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={styles.drawerItem}
                  data-active={active || undefined}
                  onClick={onNavigate}
                >
                  <span className={styles.dockPanelIcon}>
                    <item.icon size={18} stroke={1.8} aria-hidden />
                  </span>
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      ))}
    </div>
  );
}

/** Phones: a floating bottom bar with the main pages and a drawer for everything. */
export function AdminBottomBar() {
  const pathname = usePathname();
  const [opened, setOpened] = useState(false);
  useEffect(() => setOpened(false), [pathname]);
  const quick = adminSections[0].items.slice(0, 3);
  return (
    <>
      <SlidingDock label="Quick links" className={styles.bottomBar} route={pathname}>
        {quick.map((item) => {
          const active = isNavItemActive(item, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={active ? styles.bottomItemActive : styles.bottomItem}
            >
              {item.label}
            </Link>
          );
        })}
        <UnstyledButton
          aria-label="Open navigation"
          aria-expanded={opened}
          onClick={() => setOpened(true)}
          className={styles.bottomMore}
        >
          <IconMenu2 size={20} aria-hidden />
        </UnstyledButton>
      </SlidingDock>
      <Drawer
        opened={opened}
        onClose={() => setOpened(false)}
        title="Navigation"
        position="bottom"
        size="85%"
        styles={{ content: { borderTopLeftRadius: 28, borderTopRightRadius: 28 } }}
      >
        <AllSections onNavigate={() => setOpened(false)} />
      </Drawer>
    </>
  );
}

/** Chooses the dock or the bottom bar for the current screen width. */
export default function AdminSideNav() {
  const phone = useMediaQuery('(max-width: 48em)', false);
  return phone ? <AdminBottomBar /> : <AdminDock />;
}
