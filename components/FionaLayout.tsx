import React, { ReactNode } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { useUser } from '@auth0/nextjs-auth0/client';
import { Text, UnstyledButton, Avatar, Menu, Box } from '@mantine/core';
import { IconBook, IconUser, IconSearch, IconLogout, IconShieldCheck } from '@tabler/icons-react';
import useRABC from '../hooks/useRABC';
import { getPortalHome } from '../lib/auth0/access-policy';
import PageHeader from './ui/PageHeader';
import NavigationLoading from './ui/NavigationLoading';
import Logo from './Logo';
import LearnerNotifications from './LearnerNotifications';
import useGlassHeader from './ui/useGlassHeader';
import SlidingDock from './ui/SlidingDock';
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
 * Trainee, trainer and reporter shell, Timeline design: the same floating dock
 * as the admin portal. Destinations, the admin-portal shortcut and the account
 * menu are unchanged; only their presentation moved from a sidebar to the top bar.
 */
export default function FionaLayout({ children, title, subtitle, eyebrow, back, breadcrumbs, actions }: FionaLayoutProps) {
  const header = useGlassHeader();
  const rabc = useRABC();
  const canSeeAdminPortal = rabc.check('admin:dashboards');

  const router = useRouter();
  const { user } = useUser();

  // Identity comes from the Auth0 session, never a placeholder person.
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
  const navItems = staffPortal
    ? [
        { label: home === '/reports' ? 'Reports & Analytics' : 'Assigned Training', href: home },
        { label: 'My Profile', href: '/profile' },
      ]
    : [
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'My Training', href: '/my-training' },
        { label: 'Settings', href: '/profile' },
      ];

  return (
    <Box className={`${styles.shell} ${learnerStyles.shell}`}>
      <a href="#portal-content" className="ui-skip-link">
        Skip to content
      </a>
      <header ref={header} className={styles.topBar}>
        <span className={styles.brand}>
          <Logo width={92} height={46} />
        </span>
        <SlidingDock className={styles.dock} route={router.pathname} label="Portal navigation">
          <nav aria-label="Main Menu" className={styles.dockInline}>
            {navItems.map((item) => {
              const isActive =
                router.pathname === item.href ||
                (item.href === '/my-training' &&
                  router.pathname.startsWith('/training-program/')) ||
                (item.href !== '/dashboard' && router.pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={isActive ? styles.dockItemActive : styles.dockItem}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {canSeeAdminPortal ? (
            <>
              <span aria-hidden className={styles.dockDivider} />
              <nav aria-label="Portals" className={styles.dockInline}>
                <Link href="/admin" className={styles.dockItem}>
                  <IconShieldCheck size={17} aria-hidden />
                  Admin Portal
                </Link>
              </nav>
            </>
          ) : null}
        </SlidingDock>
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
    </Box>
  );
}
