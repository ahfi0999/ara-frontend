import TraineeList from '../../components/admin/TraineeList';
import { useRouter } from 'next/router';
import { withPageAuthRequired } from '../../lib/page-auth';
import AdminLayout from '../../layouts/admin-layout';
import { GetServerSidePropsContext } from 'next';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import DashboardOverview from '../../components/admin/DashboardOverview';
import type { DashboardOverview as Overview } from '../../types/backend';
import type { DashboardStats } from '../../types/backend';
import {
  Text,
  Group,
  Title,
  Badge,
  Box,
  Avatar,
  SimpleGrid,
  createStyles,
  rem,
} from '@mantine/core';
import { IconCalendar } from '@tabler/icons-react';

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
  overview: Overview;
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

export default function AdminPage(props: AdminPageProps) {
  const { expiringUsers, recentEnrollments } = props;
  const router = useRouter();
  const { classes } = useStyles();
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
          {props.overview.month}
        </Badge>
      </Group>

      <DashboardOverview data={props.overview} />

      {/* Content */}
      <Box className={classes.mainPanel}>
        <Box mb="md">
          <TraineeList onStatusChanged={() => router.replace(router.asPath)} />
        </Box>

        {/* Bottom: Recent Enrollments + Expiring Learners */}
        <SimpleGrid cols={2} spacing="md" breakpoints={[{ maxWidth: 800, cols: 1 }]}>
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
