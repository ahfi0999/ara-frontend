import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  createStyles,
  Group,
  Modal,
  Pagination,
  rem,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import { IconChevronDown, IconInbox, IconMail, IconSend, IconX } from '@tabler/icons-react';
import { RotateCw } from 'lucide-react';
import AdminLayout from '../../layouts/admin-layout';
import ui from '../../components/admin/comms/workspace.module.css';
import usePersistentState from '../../lib/use-persistent-state';
import { withPageAuthRequired } from '../../lib/page-auth';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import {
  DataTable,
  EmptyState,
  ErrorState,
  LoadingState,
  SearchField,
} from '../../components/ui/Patterns';

// ─── Types ───────────────────────────────────────────────────────────────────

type EmailLog = {
  id: number;
  to: string;
  subject: string;
  body: string;
  template: string | null;
  sentBy: string;
  status: 'SENT' | 'FAILED';
  error: string | null;
  createdAt: string;
};

type LogsResponse = {
  result: string;
  logs: EmailLog[];
  total: number;
  sentCount: number;
  failedCount: number;
  page: number;
  limit: number;
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const useStyles = createStyles(() => ({
  // The table already sits in a white card: drop the table's own frame and caption.
  logCard: {
    '& .ui-table-region': { border: 0, borderRadius: 0, boxShadow: 'none' },
    '& .ui-table-region caption': {
      position: 'absolute',
      width: 1,
      height: 1,
      overflow: 'hidden',
      clipPath: 'inset(50%)',
      whiteSpace: 'nowrap',
    },
  },
  filters: {
    flex: '1 1 520px',
    justifyContent: 'flex-end',
  },
  search: {
    flex: '1 1 260px',
    maxWidth: rem(340),
  },
  tableRow: {
    cursor: 'pointer',
  },
  tag: {
    display: 'inline-flex',
    alignItems: 'center',
    height: rem(26),
    padding: `0 ${rem(10)}`,
    borderRadius: rem(8),
    border: '1px solid var(--ui-border)',
    backgroundColor: 'var(--ui-canvas)',
    fontSize: 12.5,
    fontWeight: 600,
    color: 'var(--ui-text-2)',
    whiteSpace: 'nowrap',
  },
  label: {
    marginBottom: 2,
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: '0.07em',
    textTransform: 'uppercase' as const,
    color: 'var(--ui-muted)',
  },
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ─── Detail Modal ─────────────────────────────────────────────────────────────

function LogDetailModal({
  log,
  opened,
  onClose,
  onResent,
}: {
  log: EmailLog | null;
  opened: boolean;
  onClose: () => void;
  onResent: () => void;
}) {
  const { classes } = useStyles();
  const resendMutation = useMutation({
    mutationFn: async () => {
      const res = await http.post(`/api/email-logs/${log!.id}/resend`, {});
      return res.data;
    },
    onSuccess: () => {
      notify({ type: 'success', message: 'Email resent successfully' });
      onResent();
      onClose();
    },
    onError: () => notify({ type: 'error', message: 'Failed to resend email' }),
  });

  if (!log) return null;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Group spacing="xs">
          <IconMail size={20} color="var(--ui-primary)" />
          <span>Email Details</span>
        </Group>
      }
      size="lg"
      centered
    >
      <Stack spacing="sm">
        <Group position="apart">
          <span className={ui.pill} data-tone={log.status === 'SENT' ? 'green' : 'red'}>
            {log.status === 'SENT' ? 'Sent' : 'Failed'}
          </span>
          <Text size="sm" color="dimmed">
            {formatDate(log.createdAt)}
          </Text>
        </Group>

        <Box>
          <Text className={classes.label}>TO</Text>
          <Text size="sm">{log.to}</Text>
        </Box>

        <Box>
          <Text className={classes.label}>SUBJECT</Text>
          <Text size="sm" weight={500}>
            {log.subject}
          </Text>
        </Box>

        {log.template && (
          <Box>
            <Text className={classes.label}>TEMPLATE</Text>
            <span className={classes.tag}>{log.template}</span>
          </Box>
        )}

        <Box>
          <Text className={classes.label}>SENT BY</Text>
          <Text size="sm">{log.sentBy}</Text>
        </Box>

        {log.error && (
          <Box
            sx={{
              backgroundColor: '#ffe9ec',
              border: '1px solid #ffc9d0',
              borderRadius: 14,
              padding: '12px 14px',
            }}
          >
            <Text size="xs" color="red" weight={600} mb={4}>
              ERROR
            </Text>
            <Text size="xs" color="red">
              {log.error}
            </Text>
          </Box>
        )}

        <Box>
          <Text className={classes.label} mb={6}>
            EMAIL BODY
          </Text>
          <Box
            sx={{
              backgroundColor: 'var(--ui-canvas)',
              border: '1px solid var(--ui-border)',
              borderRadius: 18,
              padding: '16px 18px',
              fontSize: 14,
              lineHeight: 1.7,
              whiteSpace: 'pre-wrap',
              maxHeight: 260,
              overflowY: 'auto',
              color: 'var(--ui-text-2)',
            }}
          >
            {log.body}
          </Box>
        </Box>
      </Stack>

      <Group position="right" mt="xl">
        <Button variant="default" onClick={onClose}>
          Close
        </Button>
        <Button
          leftIcon={<IconSend size={14} />}
          loading={resendMutation.isPending}
          onClick={() => resendMutation.mutate()}
        >
          Resend Email
        </Button>
      </Group>
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function EmailLogsPage() {
  const { classes } = useStyles();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = usePersistentState('email-logs:search', '');
  const [statusFilter, setStatusFilter] = usePersistentState<string>('email-logs:status', 'ALL');
  const [templateFilter, setTemplateFilter] = usePersistentState<string>('email-logs:template', '');
  const [selectedLog, setSelectedLog] = useState<EmailLog | null>(null);

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ['email-logs', page, search, statusFilter, templateFilter],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: '20',
        status: statusFilter,
        ...(search ? { search } : {}),
        ...(templateFilter ? { template: templateFilter } : {}),
      });
      const res = await http.get<LogsResponse>(`/api/email-logs?${params}`);
      return res.data;
    },
    placeholderData: keepPreviousData,
  });

  const logs = data?.logs ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  const handleSearch = (val: string) => {
    setSearch(val);
    setPage(1);
  };

  const handleStatusFilter = (val: string | null) => {
    setStatusFilter(val ?? 'ALL');
    setPage(1);
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setTemplateFilter('');
    setPage(1);
  };

  const hasFilters = search || statusFilter !== 'ALL' || templateFilter;

  const attempted = (data?.sentCount ?? 0) + (data?.failedCount ?? 0);

  return (
    <AdminLayout
      eyebrow="Communication"
      title="Email Logs"
      subtitle="Delivery history, recipient details and errors. Open a message to inspect or resend it."
      actionButton={
        <Button
          variant="default"
          aria-label="Refresh email logs"
          leftIcon={<RotateCw size={16} aria-hidden="true" />}
          loading={isFetching}
          onClick={() => queryClient.invalidateQueries({ queryKey: ['email-logs'] })}
        >
          Refresh
        </Button>
      }
    >
      {isError && (
        <Box mb="lg">
          <ErrorState
            message="Email logs could not be refreshed. Any visible records are from the last successful request."
            onRetry={() => refetch()}
          />
        </Box>
      )}

      {/* Stat cards */}
      <section className={ui.statRow} aria-label="Email delivery summary">
        <div className={ui.statCard}>
          <div className={ui.statLabel}>Total sent</div>
          <div className={ui.statValue}>{isLoading ? '—' : data?.sentCount ?? 0}</div>
        </div>
        <div className={ui.statCard}>
          <div className={ui.statLabel}>Failed</div>
          <div className={`${ui.statValue} ${(data?.failedCount ?? 0) > 0 ? ui.danger : ''}`}>
            {isLoading ? '—' : data?.failedCount ?? 0}
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={ui.statLabel}>Total emails</div>
          <div className={ui.statValue}>{isLoading ? '—' : attempted}</div>
        </div>
        <div className={ui.statCard}>
          <div className={ui.statLabel}>Delivery rate</div>
          <div className={ui.statValue}>
            {isLoading || !data
              ? '—'
              : attempted === 0
              ? '—'
              : `${Math.round((data.sentCount / attempted) * 100)}%`}
          </div>
        </div>
      </section>

      <section
        className={`${ui.card} ${ui.cardPad} ${classes.logCard}`}
        aria-labelledby="log-title"
      >
        <div className={ui.cardHead}>
          <h2 id="log-title" className={ui.cardTitle}>
            Email delivery history
          </h2>
          <Group spacing={10} className={classes.filters}>
            <SearchField
              aria-label="Search email logs"
              placeholder="Search recipient, subject or sender"
              value={search}
              onChange={(e) => handleSearch(e.currentTarget.value)}
              className={classes.search}
            />
            <Select
              aria-label="Delivery status"
              placeholder="All statuses"
              radius="xl"
              rightSection={<IconChevronDown size={16} aria-hidden="true" />}
              styles={{ rightSection: { pointerEvents: 'none' } }}
              value={statusFilter}
              onChange={handleStatusFilter}
              data={[
                { value: 'ALL', label: 'All statuses' },
                { value: 'SENT', label: 'Sent' },
                { value: 'FAILED', label: 'Failed' },
              ]}
              sx={{ width: 170 }}
              clearable={false}
            />
            <Select
              aria-label="Email template"
              placeholder="All templates"
              radius="xl"
              rightSection={
                templateFilter ? undefined : <IconChevronDown size={16} aria-hidden="true" />
              }
              styles={templateFilter ? undefined : { rightSection: { pointerEvents: 'none' } }}
              value={templateFilter || null}
              onChange={(v) => {
                setTemplateFilter(v ?? '');
                setPage(1);
              }}
              data={[
                { value: 'Welcome / Account Created', label: 'Welcome' },
                { value: 'Enrollment Confirmation', label: 'Enrollment Confirmation' },
                { value: 'Issue Acknowledged', label: 'Issue Acknowledged' },
              ]}
              sx={{ width: 210 }}
              clearable
            />
            {hasFilters && (
              <Button
                variant="subtle"
                color="gray"
                leftIcon={<IconX size={14} />}
                onClick={clearFilters}
              >
                Clear
              </Button>
            )}
          </Group>
        </div>

        <DataTable label="Email delivery history" highlightOnHover verticalSpacing="md">
          <thead>
            <tr>
              <th>Recipient</th>
              <th>Subject</th>
              <th>Template</th>
              <th>Sent By</th>
              <th>Date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6}>
                  <LoadingState label="Loading email history" />
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    icon={<IconInbox size={26} stroke={1.6} />}
                    title={isError ? 'Email history is unavailable' : 'No email logs found'}
                    description={
                      isError
                        ? 'Try again in a moment.'
                        : 'Sent emails, their recipients and any delivery errors will appear here.'
                    }
                    action={
                      hasFilters ? (
                        <Button size="xs" variant="subtle" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : undefined
                    }
                  />
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className={classes.tableRow} onClick={() => setSelectedLog(log)}>
                  <td>
                    <span className={ui.cellTitle}>{log.to}</span>
                  </td>
                  <td>
                    <Button
                      variant="subtle"
                      onClick={() => setSelectedLog(log)}
                      aria-label={`View email: ${log.subject}`}
                      styles={{
                        label: { whiteSpace: 'normal', textAlign: 'left' },
                        root: { height: 'auto', minHeight: 40, maxWidth: 280, paddingLeft: 0 },
                      }}
                    >
                      {log.subject || '(No subject)'}
                    </Button>
                  </td>
                  <td>
                    {log.template ? (
                      <span className={classes.tag}>{log.template}</span>
                    ) : (
                      <span className={ui.cellSub}>—</span>
                    )}
                  </td>
                  <td>
                    <span className={ui.cellSub}>{log.sentBy}</span>
                  </td>
                  <td>
                    <Text size="sm" sx={{ whiteSpace: 'nowrap' }}>
                      {formatDate(log.createdAt)}
                    </Text>
                  </td>
                  <td>
                    <span className={ui.pill} data-tone={log.status === 'SENT' ? 'green' : 'red'}>
                      {log.status === 'SENT' ? 'Sent' : 'Failed'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </DataTable>

        {/* Pagination */}
        {totalPages > 1 && (
          <Group position="apart" pt="md" mt="sm" sx={{ borderTop: '1px solid var(--ui-border)' }}>
            <Text size="sm" color="dimmed" weight={600}>
              Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total} emails
            </Text>
            <Pagination total={totalPages} value={page} onChange={setPage} />
          </Group>
        )}
      </section>

      {/* Detail modal */}
      <LogDetailModal
        log={selectedLog}
        opened={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        onResent={() => queryClient.invalidateQueries({ queryKey: ['email-logs'] })}
      />
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: any) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return { props: {} };
  },
});
