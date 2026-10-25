import React, { ReactNode } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { useUser } from '@auth0/nextjs-auth0/client';
import { Text, UnstyledButton, TextInput, Avatar, Menu, ActionIcon, Box } from '@mantine/core';
import {
  IconBook,
  IconUser,
  IconSearch,
  IconBell,
  IconLogout,
  IconShieldCheck,
} from '@tabler/icons-react';
import useRABC from '../hooks/useRABC';
import { getPortalHome } from '../lib/auth0/access-policy';
import PageHeader from './ui/PageHeader';
import Logo from './Logo';
import useGlassHeader from './ui/useGlassHeader';
import SlidingDock from './ui/SlidingDock';
import styles from '../styles/admin-shell.module.css';

interface FionaLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
}

/**
 * Trainee, trainer and reporter shell, Timeline design: the same floating dock
 * as the admin portal. Destinations, the admin-portal shortcut and the account
 * menu are unchanged; only their presentation moved from a sidebar to the top bar.
 */
export default function FionaLayout({ children, title, subtitle }: FionaLayoutProps) {
  const header = useGlassHeader();
  const rabc = useRABC();
  const canSeeAdminPortal = rabc.check('admin:dashboards');

  const router = useRouter();
  const { user } = useUser();

  // Identity comes from the Auth0 session, never a placeholder person.
  const displayName = user?.name ?? user?.nickname ?? user?.email ?? '';
  const displayEmail = user?.email ?? '';
  const avatarSrc = user?.picture ?? null;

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
    <Box className={styles.shell}>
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
          <TextInput
            aria-label="Search training programs, lessons and resources"
            placeholder="Search programs, lessons, resources"
            icon={<IconSearch size={17} />}
            radius="xl"
            sx={{
              width: 320,
              maxWidth: '100%',
              '& input': { background: '#ffffff', borderColor: 'rgba(17,19,34,.14)' },
              '@media (max-width: 48em)': { width: '100%' },
            }}
          />
          <ActionIcon
            aria-label="Notifications"
            size={44}
            radius="xl"
            variant="default"
            sx={{ background: '#ffffff', borderColor: 'rgba(17,19,34,.12)', color: '#4a5068' }}
          >
            {/* No notification source exists yet, so no unread dot is shown. */}
            <IconBell size={19} />
          </ActionIcon>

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
                      background: 'var(--ui-signal)',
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
        <div className={styles.content} key={router.asPath.split('?')[0]}>
          {title && <PageHeader title={title} subtitle={subtitle} />}
          {children}
        </div>
      </div>
    </Box>
  );
}
