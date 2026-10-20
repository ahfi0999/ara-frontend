import React, { ReactNode } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { useUser } from '@auth0/nextjs-auth0/client';
import {
  Group,
  Text,
  UnstyledButton,
  TextInput,
  Avatar,
  Menu,
  ActionIcon,
  Box,
  Stack,
  Divider,
} from '@mantine/core';
import {
  IconLayoutDashboard,
  IconBook,
  IconSettings,
  IconUser,
  IconSearch,
  IconBell,
  IconLogout,
  IconChevronRight,
  IconShieldCheck,
} from '@tabler/icons-react';
import useRABC from '../hooks/useRABC';
import { getPortalHome } from '../lib/auth0/access-policy';
import PageHeader from './ui/PageHeader';
import Logo from './Logo';
import { sidebarPalette } from '../theme/sidebar';

interface FionaLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
}

export default function FionaLayout({ children, title, subtitle }: FionaLayoutProps) {
  const rabc = useRABC();
  const canSeeAdminPortal = rabc.check('admin:dashboards');

  const router = useRouter();
  const { user } = useUser();

  // Identity comes from the Auth0 session. Previously this shell rendered a
  // hardcoded "Alex Morgan / alex.m@fionasolutions.com" with a stock photo, so
  // every signed-in learner saw somebody else's name on every page.
  const displayName = user?.name ?? user?.nickname ?? user?.email ?? '';
  const displayEmail = user?.email ?? '';
  const avatarSrc = user?.picture ?? null;
  // "Alex M." style short form, derived from the real name.
  const shortName = (() => {
    if (!displayName) return '';
    const [first, ...rest] = displayName.split(' ').filter(Boolean);
    return rest.length > 0 ? `${first} ${rest[rest.length - 1][0]}.` : first;
  })();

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
        {
          label: home === '/reports' ? 'Reports & Analytics' : 'Assigned Training',
          icon: IconLayoutDashboard,
          href: home,
        },
        { label: 'My Profile', icon: IconSettings, href: '/profile' },
      ]
    : [
        { label: 'Dashboard', icon: IconLayoutDashboard, href: '/dashboard' },
        { label: 'My Training', icon: IconBook, href: '/my-training' },
        { label: 'Settings', icon: IconSettings, href: '/profile' },
      ];

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        backgroundColor: 'var(--ui-canvas)',
        '@media (max-width: 48em)': { flexDirection: 'column' },
      }}
    >
      <a href="#portal-content" className="ui-skip-link">
        Skip to content
      </a>
      {/* Sidebar Navigation */}
      <Box
        sx={{
          width: 260,
          backgroundColor: sidebarPalette.background,
          color: sidebarPalette.text,
          display: 'flex',
          flexDirection: 'column',
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: 0,
          zIndex: 100,
          borderRight: `1px solid ${sidebarPalette.border}`,
          boxShadow: '4px 0 24px rgba(38,54,83,0.03)',
          '& a:focus-visible': {
            outline: `3px solid ${sidebarPalette.focus}`,
            outlineOffset: -2,
          },
          '@media (max-width: 48em)': { position: 'static', width: '100%' },
        }}
      >
        {/* Brand Header */}
        <Box p="lg" sx={{ borderBottom: `1px solid ${sidebarPalette.border}` }}>
          <Box sx={{ display: 'inline-block' }}>
            <Logo width={176} height={88} />
          </Box>
        </Box>

        {/* Navigation Items */}
        <Stack p="md" spacing={6} sx={{ flex: 1 }}>
          <Text
            size="xs"
            weight={700}
            color={sidebarPalette.muted}
            px="sm"
            py="xs"
            sx={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}
          >
            Main Menu
          </Text>
          {navItems.map((item) => {
            const isActive =
              router.pathname === item.href ||
              (item.href !== '/dashboard' && router.pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <UnstyledButton
                key={item.href}
                component={Link}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 14px',
                  borderRadius: 8,
                  color: isActive ? sidebarPalette.accent : sidebarPalette.text,
                  backgroundColor: isActive ? sidebarPalette.active : 'transparent',
                  borderLeft: `3px solid ${isActive ? sidebarPalette.accent : 'transparent'}`,
                  fontFamily: 'var(--fiona-display)',
                  fontSize: 16,
                  fontWeight: 400,
                  '& .mantine-Text-root': {
                    fontFamily: 'inherit',
                    fontSize: 'inherit',
                    fontWeight: 'inherit',
                  },
                  transition: 'background-color 0.15s ease, color 0.15s ease',
                  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                  '&:hover': {
                    backgroundColor: isActive ? sidebarPalette.active : sidebarPalette.hover,
                    color: sidebarPalette.accent,
                  },
                }}
              >
                <Icon size={20} />
                <Text size="sm">{item.label}</Text>
              </UnstyledButton>
            );
          })}

          {canSeeAdminPortal ? (
            <>
              <Divider my="sm" color={sidebarPalette.border} />

              <Text
                size="xs"
                weight={700}
                color={sidebarPalette.muted}
                px="sm"
                py="xs"
                sx={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}
              >
                Portals
              </Text>

              <UnstyledButton
                component={Link}
                href="/admin"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: 8,
                  color: sidebarPalette.text,
                  backgroundColor: 'transparent',
                  border: `1px solid ${sidebarPalette.border}`,
                  transition: 'background-color 0.15s ease, color 0.15s ease',
                  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                  '&:hover': {
                    backgroundColor: sidebarPalette.hover,
                    color: sidebarPalette.accent,
                  },
                }}
              >
                <Group spacing="xs">
                  <IconShieldCheck size={18} color={sidebarPalette.accent} />
                  <Text size="sm" weight={600}>
                    Admin Portal
                  </Text>
                </Group>
                <IconChevronRight size={14} color={sidebarPalette.muted} />
              </UnstyledButton>
            </>
          ) : null}
        </Stack>

        {/* User Card Footer */}
        <Box p="md" sx={{ borderTop: `1px solid ${sidebarPalette.border}` }}>
          <Group spacing="sm">
            <Avatar src={avatarSrc} radius="xl" size="md">
              {displayName ? displayName.charAt(0).toUpperCase() : null}
            </Avatar>
            <Stack spacing={0} sx={{ flex: 1, minWidth: 0 }}>
              <Text size="sm" weight={600} color={sidebarPalette.text} truncate>
                {displayName}
              </Text>
              <Text size="xs" color={sidebarPalette.muted} truncate>
                {displayEmail}
              </Text>
            </Stack>
          </Group>
        </Box>
      </Box>

      {/* Main Content Area */}
      <Box
        sx={{
          flex: 1,
          marginLeft: 260,
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100vh',
          minWidth: 0,
          '@media (max-width: 48em)': { marginLeft: 0 },
        }}
      >
        {/* Top Header */}
        <Box
          sx={{
            height: 70,
            backgroundColor: '#FFFFFF',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 32px',
            position: 'sticky',
            top: 0,
            zIndex: 90,
            gap: 12,
            '@media (max-width: 48em)': { padding: 16, height: 'auto', flexWrap: 'wrap' },
          }}
        >
          <Group spacing="lg">
            <TextInput
              aria-label="Search training programs, lessons and resources"
              placeholder="Search training programs, lessons, resources..."
              icon={<IconSearch size={18} color="#94A3B8" />}
              variant="filled"
              radius="md"
              sx={{
                width: 340,
                maxWidth: '100%',
                '& input': {
                  backgroundColor: '#F1F5F9',
                  border: '1px solid transparent',
                  '&:focus': {
                    backgroundColor: '#FFFFFF',
                    borderColor: '#00AEEF',
                  },
                },
              }}
            />
          </Group>

          <Group spacing="md">
            <ActionIcon
              aria-label="Notifications"
              size="lg"
              radius="md"
              variant="subtle"
              color="gray"
              sx={{ position: 'relative' }}
            >
              {/* No notification source exists yet, so no unread dot is shown. */}
              <IconBell size={20} color="#475569" />
            </ActionIcon>

            <Menu shadow="md" width={200} position="bottom-end">
              <Menu.Target>
                <UnstyledButton>
                  <Group spacing="xs">
                    <Avatar src={avatarSrc} radius="xl" size="sm">
                      {displayName ? displayName.charAt(0).toUpperCase() : null}
                    </Avatar>
                    <Text size="sm" weight={600} color="slate.8">
                      {shortName}
                    </Text>
                  </Group>
                </UnstyledButton>
              </Menu.Target>

              <Menu.Dropdown>
                <Menu.Label>User Account</Menu.Label>
                <Menu.Item icon={<IconUser size={14} />} component={Link} href="/profile">
                  Profile Settings
                </Menu.Item>
                <Menu.Item
                  icon={<IconBook size={14} />}
                  component={Link}
                  href={staffPortal ? home : '/my-training'}
                >
                  {staffPortal ? 'My Dashboard' : 'My Training'}
                </Menu.Item>
                <Menu.Divider />
                <Menu.Item
                  color="red"
                  icon={<IconLogout size={14} />}
                  component={Link}
                  href="/api/auth/logout"
                >
                  Sign Out
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Box>

        {/* Page Header (if title specified) */}
        {title && (
          <Box px="lg" pt="lg" pb={0}>
            <PageHeader title={title} subtitle={subtitle} />
          </Box>
        )}

        {/* Dynamic Page Children */}
        <Box
          id="portal-content"
          tabIndex={-1}
          p="lg"
          sx={{ flex: 1, minWidth: 0, '@media (max-width: 48em)': { padding: 16 } }}
        >
          {children}
        </Box>
      </Box>
    </Box>
  );
}
