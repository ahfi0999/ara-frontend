import { useState } from 'react';
import { useRouter } from 'next/router';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { withPageAuthRequired } from '../../lib/page-auth';
import AdminLayout from '../../layouts/admin-layout';
import { GetServerSidePropsContext } from 'next';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import type { DashboardStats } from '../../types/backend';
import {
  Text,
  Group,
  Title,
  Badge,
  Box,
  Button,
  TextInput,
  Paper,
  Tabs,
  Avatar,
  ActionIcon,
  Checkbox,
  SimpleGrid,
  Divider,
  createStyles,
  rem,
  Menu,
} from '@mantine/core';
import {
  IconUsers,
  IconAlertTriangle,
  IconLock,
  IconLockOpen,
  IconSearch,
  IconFilter,
  IconDownload,
  IconPlus,
  IconEye,
  IconMail,
  IconDotsVertical,
  IconCalendar,
  IconUserCheck,
  IconUserPlus,
  IconTrendingUp,
  IconTrendingDown,
  IconCertificate,
  IconBook2,
  IconRefreshAlert,
  IconChevronLeft,
  IconChevronRight,
  IconCircleCheck,
  IconPlayerPlay,
} from '@tabler/icons-react';
import { openConfirmModal } from '@mantine/modals';

type ExpiringUser = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  /** Formatted Enrollment.expiresAt, or "No expiry set" when none is recorded. */
  expirationDate: string;
  /** Null when the learner has no enrollment expiry recorded. */
  daysRemaining: number | null;
  isExpired: boolean;
  enrolledTrainingPrograms: string[];
  isBlocked: boolean;
};

type RecentEnrollment = {
  id: number;
  name: string | null;
  email: string | null;
  userId: string;
  trainingProgramTitle: string;
  enrolledAt: string;
};

type AdminPageProps = {
  totalTrainingPrograms: number;
  stats: DashboardStats;
  expiringUsers: ExpiringUser[];
  recentEnrollments: RecentEnrollment[];
};

/** Human-readable age of a real timestamp. */
function relativeTime(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

const TRAINING_PROGRAM_COLORS: Record<string, string> = {
  Python: 'blue',
  'Data Science': 'cyan',
  'AI/ML': 'blue',
  'Full Stack': 'teal',
  'Web Development': 'orange',
};

function trainingProgramColor(name: string) {
  return TRAINING_PROGRAM_COLORS[name] || 'blue';
}

const useStyles = createStyles((theme) => ({
  statCard: {
    backgroundColor: theme.white,
    border: '1px solid #dceaf2',
    borderRadius: 16,
    padding: 16,
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    boxShadow: '0 5px 20px rgba(16,59,84,.025)',
    minWidth: 0,
  },
  statIconBox: {
    width: rem(34),
    height: rem(34),
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statValue: {
    fontSize: rem(28),
    fontWeight: 400,
    fontFamily: "'Instrument Serif', serif",
    lineHeight: 1,
    color: theme.colors.gray[9],
  },
  statLabel: {
    fontSize: theme.fontSizes.sm,
    color: '#526174',
    fontWeight: 500,
    marginBottom: rem(4),
  },
  statTrend: {
    fontSize: rem(11),
    fontWeight: 600,
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: rem(2),
    marginTop: rem(4),
    lineHeight: 1.4,
  },
  mainPanel: {
    flex: 1,
    minWidth: 0,
  },
  sectionCard: {
    backgroundColor: theme.white,
    border: '1px solid #dceaf2',
    borderRadius: 18,
    boxShadow: '0 6px 24px rgba(16,59,84,.025)',
    overflow: 'hidden',
  },
  sectionHeader: {
    padding: '16px 20px',
    borderBottom: `${rem(1)} solid ${theme.colors.gray[2]}`,
  },
  tableRow: {
    '&:hover td': {
      backgroundColor: theme.colors.gray[0],
    },
    '& td': {
      fontSize: theme.fontSizes.sm,
      color: theme.colors.gray[8],
      padding: `${rem(10)} ${rem(16)}`,
      borderBottom: `${rem(1)} solid ${theme.colors.gray[1]}`,
      verticalAlign: 'middle',
    },
    '& th': {
      fontSize: rem(12),
      color: theme.colors.gray[5],
      fontWeight: 600,
      padding: `${rem(10)} ${rem(16)}`,
      backgroundColor: theme.colors.gray[0],
      borderBottom: `${rem(1)} solid ${theme.colors.gray[2]}`,
      textTransform: 'uppercase',
      letterSpacing: rem(0.5),
    },
  },
  tab: {
    fontSize: theme.fontSizes.sm,
    fontWeight: 500,
    padding: `${rem(8)} ${rem(14)}`,
    color: theme.colors.gray[6],
    borderBottom: `${rem(2)} solid transparent`,
    '&[data-active]': {
      color: theme.colors.blue[7],
      borderBottomColor: theme.colors.blue[6],
    },
  },
  activityItem: {
    padding: `${rem(8)} ${theme.spacing.lg}`,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottom: `${rem(1)} solid ${theme.colors.gray[1]}`,
    '&:last-child': {
      borderBottom: 'none',
    },
  },
}));

const STAT_CARDS = (stats: DashboardStats) => [
  {
    label: 'Total Trainees',
    value: stats.totalTrainees,
    suffix: 'trainees',
    icon: IconUsers,
    iconBg: '#e3f2fd',
    iconColor: '#1976d2',
    trend: stats.trends.totalTrainees,
    trendLabel: 'vs last 30 days',
  },
  {
    label: 'Active Trainees',
    value: stats.activeTrainees,
    suffix: 'opened a training program',
    icon: IconUserCheck,
    iconBg: '#e8f5e9',
    iconColor: '#388e3c',
    trend: stats.trends.activeTrainees,
    trendLabel: 'vs last 30 days',
  },
  {
    label: 'Enrolled This Week',
    value: stats.enrolledThisWeek,
    icon: IconUserPlus,
    iconBg: '#f3e5f5',
    iconColor: '#7b1fa2',
    trend: stats.trends.enrolledThisWeek,
    trendLabel: 'vs previous 7 days',
  },
  {
    label: 'Training Program Completions',
    value: stats.completions,
    icon: IconCircleCheck,
    iconBg: '#e0f2f1',
    iconColor: '#00796b',
    trend: stats.trends.completions,
    trendLabel: 'vs previous 7 days',
  },
  {
    label: 'Training Certificates Issued',
    value: stats.trainingCertificatesIssued,
    icon: IconCertificate,
    iconBg: '#fff3e0',
    iconColor: '#e65100',
    trend: stats.trends.trainingCertificatesIssued,
    trendLabel: 'vs previous 7 days',
  },
  {
    label: 'Expiring Soon',
    value: stats.expiringSoon,
    icon: IconAlertTriangle,
    iconBg: '#fff8e1',
    iconColor: '#f57f17',
    trend: null,
    trendLabel: 'in next 7 days',
  },
];

function formatRelative(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function StatusBadge({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    Active: 'green',
    Inactive: 'gray',
    Completed: 'blue',
    Blocked: 'red',
  };
  return (
    <Badge color={colorMap[status] || 'gray'} variant="light" size="sm" radius="xl">
      {status}
    </Badge>
  );
}

export default function AdminPage(props: AdminPageProps) {
  const { totalTrainingPrograms, stats, expiringUsers, recentEnrollments } = props;
  const router = useRouter();
  const { classes, cx } = useStyles();
  const [loadingActionId, setLoadingActionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<string | null>('all-trainees');

  const filteredUsers = expiringUsers.filter(
    (u) =>
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const statCards = STAT_CARDS(stats);

  const toggleBlockStatus = async (userId: string, currentlyBlocked: boolean) => {
    setLoadingActionId(userId);
    try {
      await http.post('/api/users/block', { userId, blocked: !currentlyBlocked });
      notify({
        title: 'Success',
        message: `User has been ${currentlyBlocked ? 'unblocked' : 'blocked'} successfully.`,
        type: 'success',
      });
      router.replace(router.asPath);
    } catch (err: any) {
      notify({
        title: 'Error',
        message: err?.response?.data?.message || 'Failed to update user status.',
        type: 'error',
      });
    } finally {
      setLoadingActionId(null);
    }
  };

  const confirmToggleBlock = (user: ExpiringUser) => {
    openConfirmModal({
      title: user.isBlocked ? 'Unblock User' : 'Block User',
      children: (
        <Text size="sm">
          Are you sure you want to {user.isBlocked ? 'unblock' : 'block'}{' '}
          <strong>{user.email}</strong>?
          {user.isBlocked
            ? ' They will regain access to the LMS.'
            : ' They will immediately lose access to the LMS and will not be able to log in.'}
        </Text>
      ),
      labels: { confirm: user.isBlocked ? 'Yes, Unblock' : 'Yes, Block', cancel: 'Cancel' },
      confirmProps: { color: user.isBlocked ? 'blue' : 'red' },
      onConfirm: () => toggleBlockStatus(user.id, user.isBlocked),
    });
  };

  // Derive display rows: use expiringUsers as "all learners" data source
  const displayRows = filteredUsers.slice(0, 5);

  const today = new Date();
  const weekAgo = new Date(today);
  weekAgo.setDate(today.getDate() - 6);
  const dateRange = `${weekAgo.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })} – ${today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  return (
    <AdminLayout>
      {/* Welcome bar */}
      <Group position="apart" mb="lg" align="flex-start">
        <Box>
          <Title order={2} weight={400}>
            Welcome back, Admin!
          </Title>
          <Text size="sm" color="dimmed" mt={4}>
            Here&apos;s what&apos;s happening with your trainees and training programs today.
          </Text>
        </Box>
        <Badge
          leftSection={<IconCalendar size={13} style={{ marginTop: 1 }} />}
          size="lg"
          radius="md"
          variant="outline"
          color="gray"
          styles={{
            root: { fontWeight: 500, fontSize: 13, color: '#495057', borderColor: '#dee2e6' },
          }}
        >
          {dateRange}
        </Badge>
      </Group>

      {/* Stat cards */}
      <SimpleGrid
        mb="lg"
        spacing="md"
        cols={6}
        breakpoints={[
          { maxWidth: 1400, cols: 3 },
          { maxWidth: 980, cols: 2 },
          { maxWidth: 600, cols: 1 },
        ]}
      >
        {statCards.map((card) => (
          <Box key={card.label} className={classes.statCard}>
            <Box className={classes.statIconBox} sx={{ backgroundColor: '#E4F5FD' }}>
              <card.icon size={22} color="#007CB5" stroke={1.5} />
            </Box>
            <Box>
              <Text className={classes.statLabel}>{card.label}</Text>
              <Text className={classes.statValue}>{card.value.toLocaleString()}</Text>
              {card.suffix && (
                <Text size={11} color="dimmed">
                  {card.suffix}
                </Text>
              )}
              <Text
                className={classes.statTrend}
                sx={{ color: card.trend ? (card.trend.up ? '#2e7d32' : '#c62828') : '#868e96' }}
              >
                {card.trend ? (
                  <>
                    {card.trend.up ? <IconTrendingUp size={12} /> : <IconTrendingDown size={12} />}
                    {card.trend.up ? '+' : '-'}
                    {card.trend.pct}%
                  </>
                ) : null}
                {card.trendLabel && (
                  <Text component="span" sx={{ color: '#868e96', fontWeight: 400 }}>
                    {card.trend ? <>&nbsp;</> : null}
                    {card.trendLabel}
                  </Text>
                )}
              </Text>
            </Box>
          </Box>
        ))}
      </SimpleGrid>

      {/* Content */}
      <Box className={classes.mainPanel}>
        {/* Learners section */}
        <Box className={classes.sectionCard} mb="md">
          <Box className={classes.sectionHeader}>
            <Group position="apart">
              <Title order={4} weight={600}>
                Trainees
              </Title>
              <Group spacing="xs">
                <Button
                  variant="default"
                  size="xs"
                  leftIcon={<IconFilter size={14} />}
                  styles={{ root: { fontWeight: 500 } }}
                >
                  Filters
                </Button>
                <Button
                  variant="default"
                  size="xs"
                  leftIcon={<IconDownload size={14} />}
                  styles={{ root: { fontWeight: 500 } }}
                >
                  Export
                </Button>
                <Button size="xs" leftIcon={<IconPlus size={14} />} color="blue">
                  Add Trainee
                </Button>
              </Group>
            </Group>
          </Box>

          {/* Tabs */}
          <Tabs
            value={activeTab}
            onTabChange={setActiveTab}
            styles={{
              tabsList: {
                borderBottom: '1px solid #f1f3f5',
                padding: '0 16px',
                gap: 4,
              },
              tab: {
                fontSize: 13,
                fontWeight: 500,
                color: '#868e96',
                borderBottom: '2px solid transparent',
                paddingTop: 10,
                paddingBottom: 10,
                '&[data-active]': {
                  color: '#1971c2',
                  borderBottomColor: '#1971c2',
                },
              },
            }}
          >
            <Tabs.List>
              {['All Trainees', 'Active', 'Inactive', 'Completed', 'Expiring Soon', 'Blocked'].map(
                (t) => (
                  <Tabs.Tab key={t} value={t.toLowerCase().replace(' ', '-')}>
                    {t}
                  </Tabs.Tab>
                )
              )}
            </Tabs.List>
          </Tabs>

          {/* Search */}
          <Box px="md" py="sm">
            <TextInput
              placeholder="Search by name, email or phone..."
              icon={<IconSearch size={14} />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.currentTarget.value)}
              sx={{ maxWidth: 360 }}
              size="sm"
              styles={{ input: { borderRadius: 8 } }}
            />
          </Box>

          {/* Table */}
          <Box sx={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr className={classes.tableRow}>
                  <th style={{ width: 40, paddingLeft: 16 }}>
                    <Checkbox size="xs" />
                  </th>
                  <th>Trainee</th>
                  <th>Training Programs Enrolled</th>
                  <th>Enrollment Date</th>
                  <th>Expiration Date</th>
                  <th>Status</th>
                  <th>Last Activity</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayRows.length > 0 ? (
                  displayRows.map((user) => (
                    <tr key={user.id} className={classes.tableRow}>
                      <td style={{ paddingLeft: 16 }}>
                        <Checkbox size="xs" />
                      </td>
                      <td>
                        <Group spacing="sm" noWrap>
                          <Avatar size={32} radius="xl" color="blue" src={undefined}>
                            {user.name
                              .split(' ')
                              .map((n) => n[0])
                              .join('')
                              .toUpperCase()
                              .slice(0, 2)}
                          </Avatar>
                          <Box>
                            <Text size="sm" weight={500} sx={{ lineHeight: 1.3 }}>
                              {user.name}
                            </Text>
                            <Text size={11} color="dimmed">
                              {user.email}
                            </Text>
                          </Box>
                        </Group>
                      </td>
                      <td>
                        <Group spacing={4} noWrap>
                          {user.enrolledTrainingPrograms.slice(0, 2).map((c) => (
                            <Badge
                              key={c}
                              size="xs"
                              radius="sm"
                              color={trainingProgramColor(c)}
                              variant="light"
                            >
                              {c}
                            </Badge>
                          ))}
                          {user.enrolledTrainingPrograms.length > 2 && (
                            <Text size={11} color="dimmed">
                              +{user.enrolledTrainingPrograms.length - 2}
                            </Text>
                          )}
                        </Group>
                      </td>
                      <td>{user.createdAt}</td>
                      <td>{user.expirationDate}</td>
                      <td>
                        <StatusBadge
                          status={
                            user.isBlocked ? 'Blocked' : user.isExpired ? 'Inactive' : 'Active'
                          }
                        />
                      </td>
                      <td>
                        <Text size="sm" color="dimmed">
                          {user.daysRemaining === null
                            ? '—'
                            : user.daysRemaining > 0
                            ? `${user.daysRemaining} days left`
                            : `${Math.abs(user.daysRemaining)} days ago`}
                        </Text>
                      </td>
                      <td>
                        <Group spacing={4} noWrap>
                          <ActionIcon size="sm" variant="subtle" color="gray">
                            <IconEye size={15} />
                          </ActionIcon>
                          <ActionIcon size="sm" variant="subtle" color="gray">
                            <IconMail size={15} />
                          </ActionIcon>
                          <Menu withinPortal position="bottom-end">
                            <Menu.Target>
                              <ActionIcon size="sm" variant="subtle" color="gray">
                                <IconDotsVertical size={15} />
                              </ActionIcon>
                            </Menu.Target>
                            <Menu.Dropdown>
                              <Menu.Item
                                icon={
                                  user.isBlocked ? (
                                    <IconLockOpen size={14} />
                                  ) : (
                                    <IconLock size={14} />
                                  )
                                }
                                color={user.isBlocked ? 'blue' : 'red'}
                                onClick={() => confirmToggleBlock(user)}
                              >
                                {user.isBlocked ? 'Unblock' : 'Block'}
                              </Menu.Item>
                            </Menu.Dropdown>
                          </Menu>
                        </Group>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} style={{ padding: '24px 16px', textAlign: 'center' }}>
                      <Text color="dimmed" size="sm">
                        No trainees found.
                      </Text>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Box>

          {/* Showing count - the Auth0 fetch is capped at 50, so there is
                no second page to offer yet. */}
          <Group position="apart" px="md" py="sm" sx={{ borderTop: '1px solid #f1f3f5' }}>
            <Text size="sm" color="dimmed">
              Showing {displayRows.length} of {filteredUsers.length} trainees
            </Text>
          </Group>
        </Box>

        {/* Bottom: Recent Enrollments + Expiring Learners */}
        <SimpleGrid cols={2} spacing="md">
          {/* Recent Enrollments */}
          <Box className={classes.sectionCard}>
            <Box className={classes.sectionHeader}>
              <Group position="apart">
                <Title order={5} weight={600}>
                  Recent Enrollments
                </Title>
                <Text size="xs" color="blue" weight={500} sx={{ cursor: 'pointer' }}>
                  View All
                </Text>
              </Group>
            </Box>
            {/*
                These rows are real Enrollment records ordered by enrolledAt.
                They used to be the expiring-learners list re-purposed, with a
                timestamp picked from a rotating [10, 60, 180, 300] array.
              */}
            {recentEnrollments.length === 0 && (
              <Box className={classes.activityItem}>
                <Text size="sm" color="dimmed">
                  No enrollments recorded yet.
                </Text>
              </Box>
            )}
            {recentEnrollments.slice(0, 4).map((row) => {
              const label = row.name || row.email || row.userId;
              return (
                <Box key={row.id} className={classes.activityItem}>
                  <Group spacing="sm" noWrap>
                    <Avatar size={28} radius="xl" color="blue">
                      {label
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase()
                        .slice(0, 2)}
                    </Avatar>
                    <Text size="sm">
                      <Text component="span" weight={500}>
                        {label}
                      </Text>{' '}
                      <Text component="span" color="dimmed">
                        enrolled in{' '}
                      </Text>
                      <Text component="span" color="blue" weight={500}>
                        {row.trainingProgramTitle}
                      </Text>
                    </Text>
                  </Group>
                  <Text
                    size={11}
                    color="dimmed"
                    sx={{ whiteSpace: 'nowrap', marginLeft: 8 }}
                    suppressHydrationWarning
                  >
                    {relativeTime(row.enrolledAt)}
                  </Text>
                </Box>
              );
            })}
          </Box>

          {/* Expiring Learners */}
          <Box className={classes.sectionCard}>
            <Box className={classes.sectionHeader}>
              <Group position="apart">
                <Title order={5} weight={600}>
                  Expiring Trainees
                </Title>
                <Text size="xs" color="blue" weight={500} sx={{ cursor: 'pointer' }}>
                  View All
                </Text>
              </Group>
            </Box>
            {expiringUsers
              .filter(
                (u): u is ExpiringUser & { daysRemaining: number } =>
                  !u.isExpired && u.daysRemaining !== null && u.daysRemaining <= 30
              )
              .slice(0, 4)
              .map((user) => {
                const daysLeft = user.daysRemaining;
                const urgentColor = daysLeft <= 3 ? 'red' : daysLeft <= 5 ? 'orange' : 'yellow';
                return (
                  <Box key={user.id} className={classes.activityItem}>
                    <Box>
                      <Text size="sm" weight={500}>
                        {user.name}
                      </Text>
                      <Text size={11} color="dimmed">
                        {user.enrolledTrainingPrograms[0] || 'No training program'}
                      </Text>
                    </Box>
                    <Group spacing={6} noWrap>
                      <Text size="sm" color="dimmed">
                        {user.expirationDate}
                      </Text>
                      <Badge size="xs" color={urgentColor} variant="light" radius="xl">
                        {daysLeft} days left
                      </Badge>
                    </Group>
                  </Box>
                );
              })}
            {expiringUsers.filter(
              (u) => !u.isExpired && u.daysRemaining !== null && u.daysRemaining <= 30
            ).length === 0 && (
              <Box p="md">
                <Text size="sm" color="dimmed" align="center">
                  No trainees expiring soon.
                </Text>
              </Box>
            )}
          </Box>
        </SimpleGrid>
      </Box>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');

    return { props: await backendForPage<AdminPageProps>(context, '/api/lms/admin/home') };
  },
});
