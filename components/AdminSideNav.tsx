import { useEffect, useState } from 'react';
import { Drawer, UnstyledButton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import {
  IconFilter,
  IconInbox,
  IconBook2,
  IconBrandSlack,
  IconBrandVimeo,
  IconCalendarCheck,
  IconChartBar,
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
import PortalSidebar from './ui/PortalSidebar';

/*
 * Admin navigation: a left sidebar in the dock's design.
 * The destinations, their order, hrefs and active rules are unchanged.
 * Every page is listed, under the same four headings the dock used.
 * On phones it becomes a bottom bar, and every section is in a drawer.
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
      { label: 'Attendance', icon: IconCalendarCheck, href: '/admin/attendance' },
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

// The sidebar keeps the dock's four headings: Integrations and Settings share "Setup".
const sidebarGroups: { label?: string; sections: NavSection[] }[] = [
  { sections: [adminSections[0]] },
  { label: 'Management', sections: [adminSections[1]] },
  { label: 'Communication', sections: [adminSections[2]] },
  { label: 'Setup', sections: [adminSections[3], adminSections[4]] },
];

export function isNavItemActive(item: NavItemDef, pathname: string | null) {
  return (item.activePaths || [item.href]).some(
    (path) => pathname === path || (path !== '/admin' && !!pathname?.startsWith(`${path}/`))
  );
}

/** Desktop and tablet: every page in the sidebar, under its heading. */
export function AdminSidebar() {
  const pathname = usePathname();
  return (
    <PortalSidebar
      home="/admin"
      route={pathname}
      sections={sidebarGroups.map((group) => ({
        label: group.label,
        items: group.sections.flatMap((section) =>
          section.items.map((item) => ({ ...item, active: isNavItemActive(item, pathname) }))
        ),
      }))}
    />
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

/** Chooses the sidebar or the bottom bar for the current screen width. */
export default function AdminSideNav() {
  const phone = useMediaQuery('(max-width: 48em)', false);
  return phone ? <AdminBottomBar /> : <AdminSidebar />;
}
