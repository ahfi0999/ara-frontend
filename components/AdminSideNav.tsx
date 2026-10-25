import { useEffect, useState } from 'react';
import { Drawer, Menu, UnstyledButton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import {
  IconAddressBook,
  IconBook2,
  IconBrandSlack,
  IconChartBar,
  IconChevronDown,
  IconLayoutDashboard,
  IconMail,
  IconMailbox,
  IconMenu2,
  IconSettings,
  IconStack2,
  IconTemplate,
  IconUserShield,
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
        icon: IconAddressBook,
        href: '/admin/lead-management/leads',
        activePaths: ['/admin/lead-management'],
      },
      { label: 'CRM', icon: IconAddressBook, href: '/admin/crm' },
      { label: 'Trainers', icon: IconUsers, href: '/admin/trainers' },
      {
        label: 'Trainee',
        icon: IconUsers,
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
      { label: 'Email Logs', icon: IconMailbox, href: '/admin/email-logs' },
      { label: 'Slack', icon: IconBrandSlack, href: '/admin/slack' },
    ],
  },
  {
    label: 'Integrations',
    items: [{ label: 'Zoom Accounts', icon: IconVideo, href: '/admin/zoom' }],
  },
  {
    label: 'Settings',
    items: [
      { label: 'Users & Roles', icon: IconUserShield, href: '/admin/users-roles' },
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
  const holdsActive = group.sections.some((s) => s.items.some((i) => isNavItemActive(i, pathname)));
  return (
    <Menu
      opened={opened}
      onChange={setOpened}
      position="bottom"
      offset={12}
      width={group.sections.length > 1 ? 420 : 380}
      withinPortal
      transitionProps={{ transition: 'pop-top-left', duration: 220 }}
      radius={22}
      shadow="lg"
    >
      <Menu.Target>
        <UnstyledButton
          className={holdsActive ? styles.dockGroupActive : styles.dockItem}
          aria-expanded={opened}
          data-dock-active={holdsActive || undefined}
        >
          {group.label}
          <IconChevronDown
            size={14}
            stroke={2}
            aria-hidden
            className={styles.chevron}
            data-open={opened || undefined}
          />
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown className={styles.dockPanel}>
        {group.sections.map((section) => (
          <nav aria-label={section.label} key={section.label} className={styles.dockPanelSection}>
            {group.sections.length > 1 && (
              <span className={styles.dockPanelLabel}>{section.label}</span>
            )}
            <div className={styles.dockPanelGrid}>
              {section.items.map((item) => {
                const active = isNavItemActive(item, pathname);
                return (
                  <Menu.Item
                    key={item.href}
                    component={Link}
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    className={styles.dockPanelItem}
                    data-active={active || undefined}
                    icon={
                      <span className={styles.dockPanelIcon}>
                        <item.icon size={18} stroke={1.8} aria-hidden />
                      </span>
                    }
                  >
                    {item.label}
                  </Menu.Item>
                );
              })}
            </div>
          </nav>
        ))}
      </Menu.Dropdown>
    </Menu>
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
        radius={28}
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
