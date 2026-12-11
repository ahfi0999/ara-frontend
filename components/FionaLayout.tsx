import React, { ReactNode } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { useUser } from '../lib/auth/client';
import { Text, UnstyledButton, Avatar, Menu, Box } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import {
  IconBook,
  IconBook2,
  IconChartBar,
  IconLayoutDashboard,
  IconSettings,
  IconStack2,
  IconUser,
  IconSearch,
  IconLogout,
  IconShieldCheck,
} from '@tabler/icons-react';
import useRABC from '../hooks/useRABC';
import { getPortalHome } from '../lib/access/access-policy';
import PageHeader from './ui/PageHeader';
import NavigationLoading from './ui/NavigationLoading';
import Logo from './Logo';
import LearnerNotifications from './LearnerNotifications';
import useGlassHeader from './ui/useGlassHeader';
import PortalSidebar, { PortalBottomBar } from './ui/PortalSidebar';
import { profilePicture } from '../lib/avatar';
import styles from '../styles/admin-shell.module.css';
import learnerStyles from '../styles/learner-typography.module.css';

interface FionaLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  /** Small uppercase label above the title. */
  eyebrow?: string;
  /** Inner pages: back button target when the user has no previous page. */
  back?: { href: string; label: string };
  breadcrumbs?: { title: string; href: string }[];
  /** Page actions shown at the right of the title. */
  actions?: ReactNode;
}

/**
 * Trainee, trainer and reporter shell: the same sidebar as the admin portal.
 * Destinations, the admin-portal shortcut and the account menu are unchanged;
 * on phones the pages move to a bottom bar.
 */
export default function FionaLayout({ children, title, subtitle, eyebrow, back, breadcrumbs, actions }: FionaLayoutProps) {
  const header = useGlassHeader();
  const rabc = useRABC();
  const canSeeAdminPortal = rabc.check('admin:dashboards');

  const router = useRouter();
  const { user } = useUser();

  // Identity comes from the sign-in session, never a placeholder person.
  const displayName = user?.name ?? user?.nickname ?? user?.email ?? '';
  const displayEmail = user?.email ?? '';
  const avatarSrc = profilePicture(user?.picture);

  const portalHome = getPortalHome(rabc.permissions);
  const staffPortal =
    router.pathname === '/reports' ||
    router.pathname.startsWith('/trainer') ||
    ['/reports', '/trainer'].includes(portalHome);
  const home =
    router.pathname === '/reports'
      ? '/reports'
      : router.pathname.startsWith('/trainer')
      ? '/trainer'
      : portalHome;
  const navItems = (
    staffPortal
      ? [
          home === '/reports'
            ? { label: 'Reports & Analytics', icon: IconChartBar, href: home }
            : { label: 'Assigned Training', icon: IconStack2, href: home },
          { label: 'My Profile', icon: IconUser, href: '/profile' },
        ]
      : [
          { label: 'Dashboard', icon: IconLayoutDashboard, href: '/dashboard' },
          { label: 'My Training', icon: IconBook2, href: '/my-training' },
          { label: 'Settings', icon: IconSettings, href: '/profile' },
        ]
  ).map((item) => ({
    ...item,
    active:
      router.pathname === item.href ||
      (item.href === '/my-training' && router.pathname.startsWith('/training-program/')) ||
      (item.href !== '/dashboard' && router.pathname.startsWith(item.href)),
  }));
  const sections = [
    { items: navItems },
    ...(canSeeAdminPortal
      ? [
          {
            label: 'Portals',
            items: [{ label: 'Admin Portal', icon: IconShieldCheck, href: '/admin', active: false }],
          },
        ]
      : []),
  ];
  const phone = useMediaQuery('(max-width: 48em)', false);

  return (
    <Box className={`${styles.shell} ${learnerStyles.shell}`}>
      <a href="#portal-content" className="ui-skip-link">
        Skip to content
      </a>
      {!phone && <PortalSidebar sections={sections} home={home} route={router.pathname} />}
      <div className={styles.main}>
        <header ref={header} className={styles.topBar}>
          <span className={styles.topBrand}>
            <Logo width={92} height={46} href={home} />
          </span>
          <div className={styles.topActions}>
            <Link
              href={staffPortal ? home : '/dashboard#my-training-title'}
              aria-label="Find training programs"
              className={`${styles.dockItem} ${styles.portalSearch}`}
            >
              <IconSearch size={19} aria-hidden />
              <span>Find training</span>
            </Link>
            <LearnerNotifications />

            <Menu shadow="lg" width={240} position="bottom-end" withinPortal>
              <Menu.Target>
                <UnstyledButton
                  aria-label="Account menu"
                  sx={{
                    borderRadius: 999,
                    transition: 'transform var(--ui-dur-fast) var(--ui-ease-spring)',
                    '&:active': { transform: 'scale(0.96)' },
                  }}
                >
                  <Avatar
                    src={avatarSrc}
                    radius="xl"
                    size={44}
                    styles={{
                      placeholder: {
                        background: 'var(--ui-primary)',
                        color: '#ffffff',
                        fontWeight: 600,
                      },
                    }}
                  >
                    {displayName ? displayName.charAt(0).toUpperCase() : null}
                  </Avatar>
                </UnstyledButton>
              </Menu.Target>

              <Menu.Dropdown>
                <Box px="sm" py={8}>
                  <Text size="sm" weight={600} lineClamp={1}>
                    {displayName}
                  </Text>
                  {displayEmail && (
                    <Text size="xs" color="dimmed" lineClamp={1}>
                      {displayEmail}
                    </Text>
                  )}
                </Box>
                <Menu.Divider />
                <Menu.Item icon={<IconUser size={16} />} component={Link} href="/profile">
                  Profile Settings
                </Menu.Item>
                <Menu.Item
                  icon={<IconBook size={16} />}
                  component={Link}
                  href={staffPortal ? home : '/my-training'}
                >
                  {staffPortal ? 'My Dashboard' : 'My Training'}
                </Menu.Item>
                {!staffPortal && (
                  <Menu.Item component={Link} href="/training-certificate-request">
                    Request training certificate
                  </Menu.Item>
                )}
                <Menu.Divider />
                <Menu.Item
                  color="red"
                  icon={<IconLogout size={16} />}
                  component={Link}
                  href="/api/auth/logout"
                >
                  Sign Out
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </div>
        </header>

        <div id="portal-content" data-shell-scroll tabIndex={-1} className={styles.scroll}>
          <NavigationLoading scrollId="portal-content">
          <div className={styles.content} key={router.asPath.split('?')[0]}>
            {(title || back) && (
              <PageHeader title={title} subtitle={subtitle} eyebrow={eyebrow} back={back} breadcrumbs={breadcrumbs} actions={actions} />
            )}
            {children}
          </div>
          </NavigationLoading>
        </div>
      </div>
      {phone && (
        <PortalBottomBar
          route={router.pathname}
          items={[
            // Short names so every page fits one row of the phone bar.
            ...navItems.map((item) => ({
              ...item,
              label: item.label === 'Assigned Training' ? 'Training' : item.label === 'Reports & Analytics' ? 'Reports' : item.label,
            })),
            ...(canSeeAdminPortal
              ? [{ label: 'Admin', icon: IconShieldCheck, href: '/admin', active: false }]
              : []),
          ]}
        />
      )}
    </Box>
  );
}
