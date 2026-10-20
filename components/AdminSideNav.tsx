import { useEffect, useState } from 'react';
import { useMediaQuery } from '@mantine/hooks';
import {
  ScrollArea,
  createStyles,
  Text,
  Box,
  UnstyledButton,
  Collapse,
  Tooltip,
  rem,
  Indicator,
  ActionIcon,
  Drawer,
} from '@mantine/core';
import {
  IconLayoutDashboard,
  IconBook2,
  IconUsers,
  IconStack2,
  IconMail,
  IconBrandSlack,
  IconTemplate,
  IconMailbox,
  IconRefreshAlert,
  IconChartBar,
  IconUserShield,
  IconAddressBook,
  IconSettings,
  IconChevronLeft,
  IconChevronRight,
  IconChevronDown,
  IconMenu2,
} from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Layers,
  CalendarDays,
  BookOpen,
  BarChart3,
  Contact,
  Users,
  GraduationCap,
  Mail,
  FileText,
  MailCheck,
  Slack,
  Video,
  ShieldCheck,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import Logo from './Logo';
import { sidebarPalette } from '../theme/sidebar';

const EXPANDED_W = 224;
const COLLAPSED_W = 72;

const dashboardIcons: Record<string, LucideIcon> = {
  Dashboard: LayoutDashboard,
  'Batch Management': Layers,
  Batches: CalendarDays,
  Courses: BookOpen,
  Reports: BarChart3,
  Leads: Contact,
  Trainers: Users,
  Trainee: GraduationCap,
  'Email Center': Mail,
  Templates: FileText,
  'Email Logs': MailCheck,
  Slack,
  'Zoom Accounts': Video,
  'Users & Roles': ShieldCheck,
  Settings,
};

const useStyles = createStyles((theme, { dashboard = false }: { dashboard?: boolean }) => ({
  sectionLabel: {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: rem(12),
    fontWeight: 700,
    letterSpacing: rem(1),
    color: sidebarPalette.muted,
    textTransform: 'uppercase' as const,
    marginBottom: theme.spacing.xs,
    paddingLeft: rem(8),
    whiteSpace: 'nowrap' as const,
  },
  navItem: {
    fontFamily: dashboard
      ? 'var(--ui-font), sans-serif'
      : "var(--fiona-display, 'Fiona Display'), serif",
    '& .mantine-Text-root': {
      fontFamily: 'inherit',
      fontSize: 'inherit',
      fontWeight: 'inherit',
      lineHeight: 1.25,
    },
    display: 'flex',
    minHeight: 40,
    alignItems: 'center',
    width: '100%',
    padding: `${rem(8)} ${rem(8)}`,
    borderRadius: theme.radius.md,
    fontSize: rem(14),
    fontWeight: 500,
    color: sidebarPalette.text,
    transition: 'background-color 160ms, color 160ms',
    '&:focus-visible': {
      outline: `3px solid ${sidebarPalette.focus}`,
      outlineOffset: -2,
    },
    '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    cursor: 'pointer',
    marginBottom: rem(2),
    whiteSpace: 'nowrap' as const,
    '&:hover': {
      backgroundColor: sidebarPalette.hover,
      color: sidebarPalette.text,
    },
  },
  navItemActive: {
    boxShadow: `inset 3px 0 0 ${sidebarPalette.accent}`,
    backgroundColor: sidebarPalette.active,
    color: sidebarPalette.accent,
    fontWeight: 400,
    '&:hover': {
      backgroundColor: sidebarPalette.active,
      color: sidebarPalette.accent,
    },
  },
  subItem: {
    fontFamily: "var(--fiona-display, 'Fiona Display'), serif !important",
    display: 'block',
    width: '100%',
    padding: `${rem(7)} ${rem(8)} ${rem(7)} ${rem(38)}`,
    borderRadius: theme.radius.md,
    fontSize: rem(15),
    fontWeight: 400,
    color: sidebarPalette.muted,
    textDecoration: 'none',
    marginBottom: rem(2),
    whiteSpace: 'nowrap' as const,
    '&:hover': {
      backgroundColor: sidebarPalette.hover,
      color: sidebarPalette.text,
    },
  },
  subItemActive: {
    backgroundColor: sidebarPalette.active,
    color: sidebarPalette.accent,
    fontWeight: 400,
  },
  collapseBtn: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    padding: `${rem(8)} ${rem(8)}`,
    borderRadius: theme.radius.md,
    fontSize: theme.fontSizes.sm,
    fontWeight: 500,
    color: sidebarPalette.muted,
    '&:focus-visible': {
      outline: `3px solid ${sidebarPalette.focus}`,
      outlineOffset: -2,
    },
    cursor: 'pointer',
    whiteSpace: 'nowrap' as const,
    '&:hover': {
      backgroundColor: sidebarPalette.hover,
      color: sidebarPalette.text,
    },
  },
}));

type NavItemDef = {
  label: string;
  icon: React.FC<any>;
  href?: string;
  activePaths?: string[];
  sub?: { label: string; href: string }[];
  dot?: boolean;
  external?: boolean;
};

type NavSection = {
  label: string;
  items: NavItemDef[];
};

const sections: NavSection[] = [
  {
    label: 'Main',
    items: [
      { label: 'Dashboard', icon: IconLayoutDashboard, href: '/admin' },
      { label: 'Batch Management', icon: IconStack2, href: '/admin/training-batches' },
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
        activePaths: ['/admin/lead-management', '/admin/crm'],
      },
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
      {
        label: 'Slack',
        icon: IconBrandSlack,
        href: '/admin/slack',
      },
    ],
  },
  {
    label: 'Integrations',
    items: [{ label: 'Zoom Accounts', icon: IconRefreshAlert, href: '/admin/zoom' }],
  },
  {
    label: 'Settings',
    items: [
      { label: 'Users & Roles', icon: IconUserShield, href: '/admin/users-roles' },
      { label: 'Settings', icon: IconSettings, href: '/admin/settings' },
    ],
  },
];

function NavItem({
  item,
  collapsed,
  dashboard,
}: {
  item: NavItemDef;
  collapsed: boolean;
  dashboard?: boolean;
}) {
  const { classes, cx } = useStyles({ dashboard });
  const pathname = usePathname();
  const [open, setOpen] = useState(item.sub?.some((s) => pathname === s.href) ?? false);

  const isActive = (item.activePaths || (item.href ? [item.href] : [])).some(
    (path) => pathname === path || (path !== '/admin' && pathname?.startsWith(`${path}/`))
  );
  const hasSub = Array.isArray(item.sub) && item.sub.length > 0;

  const DashboardIcon = dashboardIcons[item.label];
  const iconEl =
    dashboard && DashboardIcon ? (
      <DashboardIcon size={18} strokeWidth={1.7} aria-hidden="true" />
    ) : item.dot ? (
      <Indicator color="green" size={7} offset={-1} zIndex={1}>
        <item.icon size={18} stroke={1.8} />
      </Indicator>
    ) : (
      <item.icon size={18} stroke={1.8} />
    );

  if (hasSub) {
    return (
      <>
        <Tooltip label={item.label} position="right" disabled={!collapsed} withArrow withinPortal>
          <UnstyledButton
            className={cx(classes.navItem, { [classes.navItemActive]: isActive })}
            onClick={() => !collapsed && setOpen((o) => !o)}
            sx={collapsed ? { justifyContent: 'center', padding: `${rem(8)} 0` } : undefined}
          >
            {/* icon — always visible */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: rem(22),
                flexShrink: 0,
              }}
            >
              {iconEl}
            </Box>
            {/* label + chevron — hidden when collapsed */}
            {!collapsed && (
              <>
                <Text size="sm" ml={10} sx={{ flex: 1 }}>
                  {item.label}
                </Text>
                <Box sx={{ display: 'flex', alignItems: 'center', ml: 4 }}>
                  {open ? <IconChevronDown size={13} /> : <IconChevronRight size={13} />}
                </Box>
              </>
            )}
          </UnstyledButton>
        </Tooltip>
        {!collapsed && (
          <Collapse in={open}>
            {item.sub!.map((s) => {
              const subActive = pathname === s.href;
              return (
                <Text
                  component={Link}
                  href={s.href}
                  key={s.href}
                  className={cx(classes.subItem, { [classes.subItemActive]: subActive })}
                >
                  {s.label}
                </Text>
              );
            })}
          </Collapse>
        )}
      </>
    );
  }

  return (
    <Tooltip label={item.label} position="right" disabled={!collapsed} withArrow withinPortal>
      <UnstyledButton
        component={Link}
        href={item.href!}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        target={item.external ? '_blank' : undefined}
        rel={item.external ? 'noopener noreferrer' : undefined}
        className={cx(classes.navItem, { [classes.navItemActive]: isActive })}
        sx={collapsed ? { justifyContent: 'center', padding: `${rem(8)} 0` } : undefined}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: rem(22),
            flexShrink: 0,
          }}
        >
          {iconEl}
        </Box>
        {!collapsed && (
          <Text size="sm" ml={10}>
            {item.label}
          </Text>
        )}
      </UnstyledButton>
    </Tooltip>
  );
}

type AdminSideNavProps = {
  collapsed: boolean;
  onToggle: () => void;
  dashboard?: boolean;
};

function SidebarContent({ collapsed, onToggle, dashboard }: AdminSideNavProps) {
  const { classes } = useStyles({ dashboard });

  return (
    <Box
      sx={{
        width: collapsed ? COLLAPSED_W : EXPANDED_W,
        minWidth: collapsed ? COLLAPSED_W : EXPANDED_W,
        height: '100%',
        backgroundColor: sidebarPalette.background,
        borderRight: `1px solid ${sidebarPalette.border}`,
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        transition: 'width 180ms ease, min-width 180ms ease',
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
        '& a:focus-visible': { outlineColor: sidebarPalette.focus },
        overflow: 'hidden',
        zIndex: 100,
      }}
    >
      {/* Give the supplied stacked logo room; retain a compact collapsed rail. */}
      <Box
        sx={{
          height: collapsed ? 64 : 112,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-start',
          padding: '0 12px',
          borderBottom: `1px solid ${sidebarPalette.border}`,
          flexShrink: 0,
        }}
      >
        <Box sx={{ width: collapsed ? 48 : 176, flexShrink: 0 }}>
          <Logo width={collapsed ? 48 : 176} height={collapsed ? 48 : 88} />
        </Box>
      </Box>

      {/* Scrollable nav sections */}
      <ScrollArea sx={{ flex: 1 }} type="never" px="xs" py="xs">
        {sections.map((section) => (
          <Box component="nav" aria-label={section.label} key={section.label} mb="sm">
            {!collapsed && <Text className={classes.sectionLabel}>{section.label}</Text>}
            {collapsed && <Box mb={rem(4)} />}
            {section.items.map((item) => (
              <NavItem key={item.label} item={item} collapsed={collapsed} dashboard={dashboard} />
            ))}
          </Box>
        ))}
      </ScrollArea>

      {/* Collapse / expand button */}
      <Box
        sx={{
          borderTop: `1px solid ${sidebarPalette.border}`,
          padding: '8px',
          flexShrink: 0,
        }}
      >
        <Tooltip label="Expand" position="right" disabled={!collapsed} withArrow withinPortal>
          <UnstyledButton
            className={classes.collapseBtn}
            onClick={onToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            sx={collapsed ? { justifyContent: 'center', padding: `${rem(8)} 0` } : undefined}
          >
            {collapsed ? (
              <IconChevronRight size={18} />
            ) : (
              <>
                <IconChevronLeft size={16} style={{ marginRight: 8, flexShrink: 0 }} />
                Collapse
              </>
            )}
          </UnstyledButton>
        </Tooltip>
      </Box>
    </Box>
  );
}

export default function AdminSideNav(props: AdminSideNavProps) {
  const mobile = useMediaQuery('(max-width: 48em)', false);
  const [opened, setOpened] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    setOpened(false);
  }, [pathname]);
  if (!mobile) return <SidebarContent {...props} />;
  return (
    <Box
      sx={{
        width: 48,
        flexShrink: 0,
        paddingTop: 12,
        background: sidebarPalette.background,
      }}
    >
      <ActionIcon
        aria-label="Open navigation"
        aria-expanded={opened}
        onClick={() => setOpened(true)}
        variant="subtle"
        sx={{
          color: sidebarPalette.text,
          '&:hover': { background: sidebarPalette.hover },
          '&:focus-visible': { outline: `3px solid ${sidebarPalette.focus}` },
        }}
      >
        <IconMenu2 size={22} />
      </ActionIcon>
      <Drawer
        opened={opened}
        onClose={() => setOpened(false)}
        title="Navigation"
        size={224}
        styles={{
          content: { backgroundColor: sidebarPalette.background, color: sidebarPalette.text },
          header: { backgroundColor: sidebarPalette.background },
          close: { color: sidebarPalette.text },
          body: { height: 'calc(100dvh - 88px)', padding: 0 },
        }}
      >
        <SidebarContent
          collapsed={false}
          onToggle={() => setOpened(false)}
          dashboard={props.dashboard}
        />
      </Drawer>
    </Box>
  );
}
