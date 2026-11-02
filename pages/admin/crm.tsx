import { withPageAuthRequired } from '../../lib/page-auth';
import { useMutation, useQuery } from '@tanstack/react-query';
import { GetServerSidePropsContext } from 'next';
import { useRouter } from 'next/router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Box,
  Button,
  FileInput,
  Group,
  SimpleGrid,
  Modal,
  NumberInput,
  Pagination,
  Select,
  Stack,
  Table,
  Textarea,
  Timeline,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import {
  IconCheck,
  IconChevronDown,
  IconClock,
  IconDownload,
  IconEdit,
  IconFileText,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import CRMOnboarding from '../../components/CRMOnboarding';
import AdminLayout from '../../layouts/admin-layout';
import ui from '../../components/admin/comms/workspace.module.css';
import styles from '../../components/admin/comms/Crm.module.css';
import { EmptyState } from '../../components/ui/Patterns';
import useUnsavedChangesGuard from '../../lib/use-unsaved-changes';
import { confirmAction } from '../../lib/confirm-action';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';

type TrainingProgram = { id: number; title: string };
type PaymentFilter = 'all' | 'outstanding' | 'paid' | 'overdue';
type CRMStatus = 'LEAD' | 'ENROLLED' | 'ACTIVE' | 'COMPLETED' | 'DROPPED';
type StatusFilter = CRMStatus | 'all';
type FollowUpFilter = 'all' | 'due' | 'upcoming' | 'pending' | 'completed';
type CRMRecord = {
  userId?: string | null;
  traineeId?: string | null;
  enrollmentId?: number | null;
  enrollmentStatus?: string | null;
  trainingBatchId?: number | null;
  id: number;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string;
  totalFee: string;
  paid: string;
  due: string;
  dueDate: string | null;
  proofOfPayment: boolean;
  trainingProgramId: number;
  trainingProgramTitle: string;
  assignedTrainer: string;
  status: CRMStatus;
  followUpDate: string | null;
  followUpCompletedAt: string | null;
  followUpCompletedBy: string | null;
  notes: string | null;
  lastActivityAt: string | null;
};
type CRMActivity = {
  id: number;
  type: string;
  message: string;
  actorEmail: string | null;
  createdAt: string;
};
type Props = {
  records: CRMRecord[];
  trainingPrograms: TrainingProgram[];
  trainers: { value: string; label: string }[];
  metrics: {
    totalFee: number;
    paid: number;
    outstanding: number;
    overdue: number;
    statusCounts: Record<CRMStatus, number>;
    followUpDue: number;
    followUpUpcoming: number;
    followUpCompleted: number;
  };
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  filters: {
    search: string;
    paymentFilter: PaymentFilter;
    statusFilter: StatusFilter;
    followUpFilter: FollowUpFilter;
  };
};

type FormState = {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string;
  totalFee: number | '';
  paid: number | '';
  dueDate: string;
  trainingProgramId: string | null;
  assignedTrainer: string;
  status: CRMStatus;
  followUpDate: string;
  notes: string;
  proof: File | null;
};
const emptyForm: FormState = {
  firstName: '',
  lastName: '',
  phoneNumber: '',
  email: '',
  totalFee: '',
  paid: '',
  dueDate: '',
  trainingProgramId: null,
  assignedTrainer: '',
  status: 'ENROLLED',
  followUpDate: '',
  notes: '',
  proof: null,
};

const statusOptions: Array<{ value: CRMStatus; label: string }> = [
  { value: 'LEAD', label: 'Lead' },
  { value: 'ENROLLED', label: 'Enrolled' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'DROPPED', label: 'Dropped' },
];

// Dot-pill tone for each lifecycle status.
const statusTones: Record<CRMStatus, string | undefined> = {
  LEAD: 'amber',
  ENROLLED: 'navy',
  ACTIVE: 'green',
  COMPLETED: 'navy',
  DROPPED: 'red',
};

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

// Filter selects show a single down chevron, as in the design.
const filterChevron = {
  rightSection: <IconChevronDown size={16} aria-hidden="true" />,
  styles: { rightSection: { pointerEvents: 'none' as const } },
};

function statusLabel(status: CRMStatus) {
  return statusOptions.find((option) => option.value === status)?.label ?? status;
}

function formatAmount(value: string) {
  const amount = Number(value);
  // Whole rupees read as in the design (₹6,000); keep paise when there are any.
  const digits = Number.isInteger(amount) ? 0 : 2;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

// Date-only form values are stored at UTC midnight; keep their calendar date.
// Explicit locale/time zones also keep SSR and browser hydration identical.
function formatCRMDate(value: string) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatCRMActivityDate(value: string) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function formatCRMActivityClock(value: string) {
  const time = new Date(value).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
  return `${time} IST`;
}

function formatCRMActivityTime(value: string) {
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
    timeZoneName: 'short',
  });
}

function CRMFormModal({
  record,
  courses,
  trainers,
  opened,
  onClose,
  onSaved,
}: {
  record: CRMRecord | null;
  courses: TrainingProgram[];
  trainers: Props['trainers'];
  opened: boolean;
  onClose: () => void;
  onSaved: (record: CRMRecord) => void;
}) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  useUnsavedChangesGuard(opened && dirty);
  const trainerOptions =
    record?.assignedTrainer && !trainers.some((trainer) => trainer.value === record.assignedTrainer)
      ? [
          ...trainers,
          { value: record.assignedTrainer, label: `${record.assignedTrainer} (saved value)` },
        ]
      : trainers;
  const activityQuery = useQuery<CRMActivity[]>({
    queryKey: ['crm-activity', record?.id],
    queryFn: () => http.get(`/api/crm/${record!.id}/activity`).then((response) => response.data),
    enabled: opened && Boolean(record),
  });

  useEffect(() => {
    setErrors([]);
    setDirty(false);
    setForm(
      record
        ? {
            firstName: record.firstName,
            lastName: record.lastName,
            phoneNumber: record.phoneNumber,
            email: record.email,
            totalFee: Number(record.totalFee),
            paid: Number(record.paid),
            dueDate: record.dueDate?.slice(0, 10) ?? '',
            trainingProgramId: String(record.trainingProgramId),
            assignedTrainer: record.assignedTrainer,
            status: record.status,
            followUpDate: record.followUpDate?.slice(0, 10) ?? '',
            notes: record.notes ?? '',
            proof: null,
          }
        : emptyForm
    );
  }, [record, opened]);

  const mutation = useMutation({
    mutationFn: async () => {
      const required = [
        form.firstName,
        form.lastName,
        form.phoneNumber,
        form.email,
        form.trainingProgramId,
        form.assignedTrainer,
      ];
      if (required.some((value) => !value) || form.totalFee === '' || form.paid === '') {
        throw new Error('Complete all required fields');
      }
      const body = new FormData();
      body.append('firstName', form.firstName);
      body.append('lastName', form.lastName);
      body.append('phoneNumber', form.phoneNumber);
      body.append('email', form.email);
      body.append('totalFee', String(form.totalFee));
      body.append('paid', String(form.paid));
      body.append('dueDate', form.dueDate);
      body.append('trainingProgramId', form.trainingProgramId!);
      body.append('assignedTrainer', form.assignedTrainer);
      body.append('status', form.status);
      body.append('followUpDate', form.followUpDate);
      body.append('notes', form.notes);
      if (form.proof) body.append('proofOfPayment', form.proof);
      if (record) return http.put(`/api/crm/${record.id}`, body);
      return http.post('/api/crm', body);
    },
    onSuccess: (response) => {
      const saved = response.data;
      const trainingProgramTitle =
        courses.find((course) => course.id === saved.trainingProgramId)?.title ?? 'Unknown program';
      onSaved({
        id: saved.id,
        userId: saved.userId,
        traineeId: record?.traineeId ?? null,
        enrollmentId: saved.enrollmentId,
        enrollmentStatus: record?.enrollmentStatus ?? null,
        trainingBatchId: record?.trainingBatchId ?? null,
        firstName: saved.firstName,
        lastName: saved.lastName,
        phoneNumber: saved.phoneNumber,
        email: saved.email,
        totalFee: String(saved.totalFee),
        paid: String(saved.paid),
        due: String(saved.due),
        dueDate: saved.dueDate ?? null,
        proofOfPayment: Boolean(saved.proofOfPayment),
        trainingProgramId: saved.trainingProgramId,
        trainingProgramTitle,
        assignedTrainer: saved.assignedTrainer,
        status: saved.status,
        followUpDate: saved.followUpDate ?? null,
        followUpCompletedAt: saved.followUpCompletedAt ?? null,
        followUpCompletedBy: saved.followUpCompletedBy ?? null,
        notes: saved.notes ?? null,
        lastActivityAt: new Date().toISOString(),
      });
      notify({ type: 'success', message: record ? 'CRM record updated' : 'CRM record created' });
      setDirty(false);
      onClose();
    },
    onError: (error: any) => {
      const message =
        error?.response?.data?.message || error.message || 'Unable to save CRM record';
      setErrors([message]);
    },
  });

  const due = useMemo(() => {
    if (form.totalFee === '' || form.paid === '') return null;
    return Number(form.totalFee) - Number(form.paid);
  }, [form.totalFee, form.paid]);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setDirty(true);
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={record ? 'Edit CRM record' : 'Add CRM record'}
      size={880}
      centered
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate();
        }}
      >
        <Stack>
          {errors.map((message) => (
            <Text key={message} color="red" size="sm">
              {message}
            </Text>
          ))}
          {record && (
            <Box className={styles.history}>
              <Text weight={700} size="sm" mb="xs">
                Activity history
              </Text>
              {activityQuery.isLoading ? (
                <Text size="sm" color="dimmed">
                  Loading activity…
                </Text>
              ) : activityQuery.data?.length ? (
                <Timeline active={activityQuery.data.length - 1} bulletSize={20} lineWidth={2}>
                  {activityQuery.data.map((activity) => (
                    <Timeline.Item key={activity.id} title={activity.message}>
                      <Text size="xs" color="dimmed">
                        {formatCRMActivityTime(activity.createdAt)}
                        {activity.actorEmail ? ` · ${activity.actorEmail}` : ''}
                      </Text>
                    </Timeline.Item>
                  ))}
                </Timeline>
              ) : (
                <Text size="sm" color="dimmed">
                  No activity recorded yet.
                </Text>
              )}
            </Box>
          )}
          <SimpleGrid cols={2} spacing="md" breakpoints={[{ maxWidth: 600, cols: 1 }]}>
            <TextInput
              required
              label="First name"
              value={form.firstName}
              onChange={(e) => set('firstName', e.currentTarget.value)}
            />
            <TextInput
              required
              label="Last name"
              value={form.lastName}
              onChange={(e) => set('lastName', e.currentTarget.value)}
            />
            <TextInput
              required
              label="Phone number"
              value={form.phoneNumber}
              onChange={(e) => set('phoneNumber', e.currentTarget.value)}
            />
            <TextInput
              required
              type="email"
              label="Email"
              disabled={!!record?.userId}
              value={form.email}
              onChange={(e) => set('email', e.currentTarget.value)}
            />
            <Select
              required
              searchable
              label="Training program enrolled"
              {...filterChevron}
              disabled={!!record?.userId}
              placeholder="Select a training program"
              data={courses.map((course) => ({ value: String(course.id), label: course.title }))}
              value={form.trainingProgramId}
              onChange={(value) => set('trainingProgramId', value)}
            />
            <Select
              required
              label="Assigned trainer"
              {...filterChevron}
              searchable
              data={trainerOptions}
              placeholder="Select a trainer"
              nothingFound="No trainers found"
              description={
                trainers.length === 0
                  ? 'Assign a user the Trainer role in Users & Roles first.'
                  : undefined
              }
              value={form.assignedTrainer}
              onChange={(value) => set('assignedTrainer', value ?? '')}
            />
            <Select
              required
              label="Lifecycle status"
              {...filterChevron}
              data={statusOptions}
              value={form.status}
              onChange={(value) => set('status', (value as CRMStatus) || 'ENROLLED')}
            />
            <TextInput
              type="date"
              label="Follow-up date"
              value={form.followUpDate}
              onChange={(e) => set('followUpDate', e.currentTarget.value)}
            />
          </SimpleGrid>
          <Textarea
            label="Notes"
            placeholder="Add context for the next follow-up"
            minRows={3}
            maxRows={4}
            value={form.notes}
            onChange={(e) => set('notes', e.currentTarget.value)}
          />
          <SimpleGrid cols={4} spacing="md" breakpoints={[{ maxWidth: 600, cols: 2 }]}>
            <NumberInput
              required
              min={0}
              precision={2}
              hideControls
              label="Total fee"
              value={form.totalFee}
              onChange={(value) => set('totalFee', value)}
            />
            <NumberInput
              required
              min={0}
              precision={2}
              hideControls
              label="Paid"
              value={form.paid}
              onChange={(value) => set('paid', value)}
            />
            <TextInput
              label="Due"
              value={due === null ? '' : formatAmount(String(due))}
              readOnly
              styles={{ input: { background: 'var(--ui-canvas)' } }}
            />
            <TextInput
              type="date"
              label="Due date"
              value={form.dueDate}
              onChange={(e) => set('dueDate', e.currentTarget.value)}
            />
          </SimpleGrid>
          <FileInput
            label="Proof of payment"
            description="JPG or PDF, max. 10 MB"
            accept="image/jpeg,application/pdf,.jpg,.jpeg,.pdf"
            value={form.proof}
            onChange={(value) => set('proof', value)}
            className={form.proof ? undefined : styles.proofEmpty}
            classNames={{ input: styles.dropzone }}
            clearable
          />
          <Group position="right" mt="sm">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              {record ? 'Save changes' : 'Create record'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

export default function CRMPage({
  records: initialRecords,
  trainingPrograms,
  trainers,
  metrics,
  pagination,
  filters,
}: Props) {
  const router = useRouter();
  const [records, setRecords] = useState(initialRecords);
  const [search, setSearch] = useState(filters.search);
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>(filters.paymentFilter);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(filters.statusFilter);
  const [followUpFilter, setFollowUpFilter] = useState<FollowUpFilter>(filters.followUpFilter);
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<CRMRecord | null>(null);

  useEffect(() => {
    setRecords(initialRecords);
    setSearch(filters.search);
    setPaymentFilter(filters.paymentFilter);
    setStatusFilter(filters.statusFilter);
    setFollowUpFilter(filters.followUpFilter);
  }, [
    filters.followUpFilter,
    filters.paymentFilter,
    filters.search,
    filters.statusFilter,
    initialRecords,
  ]);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => http.delete(`/api/crm/${id}`),
    onSuccess: (_, id) => {
      setRecords((current) => current.filter((record) => record.id !== id));
      notify({ type: 'success', message: 'CRM record deleted' });
    },
    onError: () => notify({ type: 'error', message: 'Unable to delete CRM record' }),
  });

  const followUpMutation = useMutation({
    mutationFn: ({ id, completed }: { id: number; completed: boolean }) =>
      completed ? http.delete(`/api/crm/${id}/follow-up`) : http.post(`/api/crm/${id}/follow-up`),
    onSuccess: (response, variables) => {
      const completedAt = response.data?.followUpCompletedAt ?? null;
      setRecords((current) =>
        current.map((record) =>
          record.id === variables.id
            ? {
                ...record,
                followUpCompletedAt: completedAt,
                followUpCompletedBy: response.data?.followUpCompletedBy ?? null,
                lastActivityAt: new Date().toISOString(),
              }
            : record
        )
      );
      notify({
        type: 'success',
        message: variables.completed ? 'Follow-up reopened' : 'Follow-up marked complete',
      });
    },
    onError: () => notify({ type: 'error', message: 'Unable to update follow-up status' }),
  });

  const applyFilters = (
    nextSearch: string,
    nextPaymentFilter: PaymentFilter,
    nextStatusFilter: StatusFilter,
    nextFollowUpFilter: FollowUpFilter,
    page = 1
  ) => {
    const query = {
      ...(nextSearch.trim() ? { search: nextSearch.trim() } : {}),
      ...(nextPaymentFilter !== 'all' ? { paymentStatus: nextPaymentFilter } : {}),
      ...(nextStatusFilter !== 'all' ? { status: nextStatusFilter } : {}),
      ...(nextFollowUpFilter !== 'all' ? { followUp: nextFollowUpFilter } : {}),
      ...(page > 1 ? { page: String(page) } : {}),
    };
    void router.push({ pathname: router.pathname, query });
  };
  const openCreate = () => {
    setEditing(null);
    setOpened(true);
  };
  const openEdit = (record: CRMRecord) => {
    setEditing(record);
    setOpened(true);
  };
  const handleSaved = (saved: CRMRecord) => {
    setRecords((current) => {
      const existingIndex = current.findIndex((record) => record.id === saved.id);
      if (existingIndex === -1) return [saved, ...current];
      return current.map((record) => (record.id === saved.id ? saved : record));
    });
  };
  const exportParams = new URLSearchParams();
  if (search.trim()) exportParams.set('search', search.trim());
  if (paymentFilter !== 'all') exportParams.set('paymentStatus', paymentFilter);
  if (statusFilter !== 'all') exportParams.set('status', statusFilter);
  if (followUpFilter !== 'all') exportParams.set('followUp', followUpFilter);
  const exportHref = `/api/crm/export?${exportParams.toString()}`;

  return (
    <AdminLayout
      eyebrow="Management"
      title="CRM"
      subtitle="Manage trainee enrolment, fees, payment status and proof of payment."
      actionButton={
        <Group spacing="sm">
          <Button
            component="a"
            href={exportHref}
            variant="default"
            leftIcon={<IconDownload size={16} />}
          >
            Export CSV
          </Button>
          <Button
            onClick={openCreate}
            rightIcon={<IconPlus size={15} stroke={2.4} aria-hidden="true" />}
          >
            Add trainee
          </Button>
        </Group>
      }
    >
      <section className={ui.statRow} aria-label="CRM summary">
        <div className={ui.statCard}>
          <div className={ui.statLabel}>Trainees</div>
          <div className={ui.statValue}>{pagination.total}</div>
          <div className={ui.statNote}>
            {metrics.statusCounts.ACTIVE} active · {metrics.statusCounts.LEAD} leads
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={ui.statLabel}>Collected</div>
          <div className={ui.statValue}>{formatAmount(String(metrics.paid))}</div>
          <div className={ui.statNote}>of {formatAmount(String(metrics.totalFee))} total fees</div>
        </div>
        <div className={ui.statCard}>
          <div className={ui.statLabel}>Outstanding</div>
          <div className={`${ui.statValue} ${metrics.outstanding > 0 ? ui.amber : ''}`}>
            {formatAmount(String(metrics.outstanding))}
          </div>
          <div className={ui.statNote}>
            {metrics.outstanding > 0 ? 'Fees still to collect' : 'Everything collected'}
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={ui.statLabel}>Overdue accounts</div>
          <div className={`${ui.statValue} ${metrics.overdue > 0 ? ui.danger : ''}`}>
            {metrics.overdue}
          </div>
          <div className={ui.statNote}>
            {metrics.overdue > 0 ? 'Past their due date' : 'Nothing past due'}
          </div>
        </div>
        <div className={ui.statCard}>
          <div className={ui.statLabel}>Follow-ups</div>
          <div className={`${ui.statValue} ${metrics.followUpDue > 0 ? ui.danger : ''}`}>
            {metrics.followUpDue}
          </div>
          <div className={ui.statNote}>
            {metrics.followUpUpcoming} upcoming · {metrics.followUpCompleted} completed
          </div>
        </div>
      </section>
      <section
        className={`${ui.card} ${ui.cardPad} ${styles.records}`}
        aria-labelledby="crm-records-title"
      >
        <div className={ui.cardHead}>
          <h2 id="crm-records-title" className={ui.cardTitle}>
            Trainee records ({records.length}
            {pagination.total !== records.length ? ` of ${pagination.total}` : ''})
          </h2>
          <div className={styles.filters}>
            <form
              className={styles.search}
              onSubmit={(event) => {
                event.preventDefault();
                applyFilters(search, paymentFilter, statusFilter, followUpFilter);
              }}
            >
              <TextInput
                aria-label="Search trainee records"
                placeholder="Search name, email or phone"
                radius="xl"
                icon={<IconSearch size={16} aria-hidden="true" />}
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
              />
            </form>
            <Select
              aria-label="Filter by payment status"
              radius="xl"
              {...filterChevron}
              value={paymentFilter}
              onChange={(value) => {
                const next = (value as PaymentFilter) || 'all';
                setPaymentFilter(next);
                applyFilters(search, next, statusFilter, followUpFilter);
              }}
              data={[
                { value: 'all', label: 'All payment statuses' },
                { value: 'outstanding', label: 'Outstanding balance' },
                { value: 'paid', label: 'Paid in full' },
                { value: 'overdue', label: 'Overdue' },
              ]}
            />
            <Select
              aria-label="Filter by lifecycle status"
              radius="xl"
              {...filterChevron}
              value={statusFilter}
              onChange={(value) => {
                const next = (value as StatusFilter) || 'all';
                setStatusFilter(next);
                applyFilters(search, paymentFilter, next, followUpFilter);
              }}
              data={[{ value: 'all', label: 'All lifecycle statuses' }, ...statusOptions]}
            />
            <Select
              aria-label="Filter by follow-up"
              radius="xl"
              {...filterChevron}
              value={followUpFilter}
              onChange={(value) => {
                const next = (value as FollowUpFilter) || 'all';
                setFollowUpFilter(next);
                applyFilters(search, paymentFilter, statusFilter, next);
              }}
              data={[
                { value: 'all', label: 'All follow-ups' },
                { value: 'due', label: 'Due follow-ups' },
                { value: 'upcoming', label: 'Upcoming follow-ups' },
                { value: 'pending', label: 'Pending follow-ups' },
                { value: 'completed', label: 'Completed follow-ups' },
              ]}
            />
          </div>
        </div>
        <div className={ui.tableWrap}>
          <Table highlightOnHover verticalSpacing="md" sx={{ minWidth: 1280 }}>
            <thead>
              <tr>
                <th>Trainee name</th>
                <th>Contact</th>
                <th>Course enrolled</th>
                <th>Trainer</th>
                <th>Status</th>
                <th>Follow-up</th>
                <th>Last activity</th>
                <th>Total fee</th>
                <th>Paid</th>
                <th>Due</th>
                <th>Due date</th>
                <th>Proof</th>
                <th>
                  <span className="ui-sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr>
                  <td colSpan={13}>
                    <EmptyState
                      icon={<IconUsers size={24} stroke={1.6} />}
                      title="No CRM records found."
                      description="Try another filter or search, or add a trainee."
                    />
                  </td>
                </tr>
              ) : (
                records.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <div className={ui.cellTitle}>
                        {record.firstName} {record.lastName}
                      </div>
                      {record.traineeId ? (
                        <a
                          className={styles.idLink}
                          href={`/admin/trainee-directory?search=${encodeURIComponent(
                            record.traineeId
                          )}`}
                        >
                          {record.traineeId}
                        </a>
                      ) : (
                        <div className={ui.cellSub}>Login not linked</div>
                      )}
                      <div className={ui.cellSub}>
                        {record.enrollmentStatus
                          ? `Enrollment: ${titleCase(record.enrollmentStatus)}`
                          : 'Not enrolled through CRM'}
                      </div>
                    </td>
                    <td>
                      <div>{record.email}</div>
                      <div className={ui.cellSub}>{record.phoneNumber || 'Not provided'}</div>
                    </td>
                    <td>{record.trainingProgramTitle}</td>
                    <td>{record.assignedTrainer}</td>
                    <td>
                      <span className={ui.pill} data-tone={statusTones[record.status]}>
                        {statusLabel(record.status)}
                      </span>
                    </td>
                    <td>
                      <div className={record.followUpDate ? undefined : styles.muted}>
                        {record.followUpDate ? formatCRMDate(record.followUpDate) : 'None'}
                      </div>
                      <Group spacing={4} mt={4} noWrap>
                        {record.followUpCompletedAt ? (
                          <span className={ui.pill} data-tone="green">
                            Complete
                          </span>
                        ) : record.followUpDate ? (
                          <Tooltip label="Mark follow-up complete">
                            <ActionIcon
                              size="sm"
                              color="green"
                              variant="light"
                              radius="xl"
                              aria-label="Mark follow-up complete"
                              loading={followUpMutation.isPending}
                              onClick={() =>
                                followUpMutation.mutate({ id: record.id, completed: false })
                              }
                            >
                              <IconCheck size={14} />
                            </ActionIcon>
                          </Tooltip>
                        ) : null}
                        {record.followUpCompletedAt && (
                          <Tooltip label="Reopen follow-up">
                            <ActionIcon
                              size="sm"
                              color="orange"
                              variant="subtle"
                              radius="xl"
                              aria-label="Reopen follow-up"
                              loading={followUpMutation.isPending}
                              onClick={() =>
                                followUpMutation.mutate({ id: record.id, completed: true })
                              }
                            >
                              <IconClock size={14} />
                            </ActionIcon>
                          </Tooltip>
                        )}
                      </Group>
                      {record.notes && (
                        <Tooltip label={record.notes} multiline width={280}>
                          <Text size="xs" color="dimmed" lineClamp={1}>
                            {record.notes}
                          </Text>
                        </Tooltip>
                      )}
                    </td>
                    <td className={styles.nowrap}>
                      {record.lastActivityAt ? (
                        <>
                          <div>{formatCRMActivityDate(record.lastActivityAt)}</div>
                          <div className={ui.cellSub}>
                            {formatCRMActivityClock(record.lastActivityAt)}
                          </div>
                        </>
                      ) : (
                        <span className={styles.muted}>None</span>
                      )}
                    </td>
                    <td>{formatAmount(record.totalFee)}</td>
                    <td>{formatAmount(record.paid)}</td>
                    <td>
                      <span className={Number(record.due) > 0 ? styles.dueAmount : undefined}>
                        {formatAmount(record.due)}
                      </span>
                    </td>
                    <td className={styles.nowrap}>
                      {record.dueDate ? (
                        formatCRMDate(record.dueDate)
                      ) : (
                        <span className={styles.muted}>—</span>
                      )}
                    </td>
                    <td>
                      {record.proofOfPayment ? (
                        <Tooltip label="Open private S3 proof">
                          <a
                            className={styles.receipt}
                            href={`/api/crm/${record.id}/proof`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <IconFileText size={14} aria-hidden="true" />
                            Receipt
                          </a>
                        </Tooltip>
                      ) : (
                        <span className={styles.muted}>None</span>
                      )}
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <CRMOnboarding
                          record={record}
                          onDone={() => {
                            void router.replace(router.asPath);
                          }}
                        />
                        <Group spacing={4} noWrap>
                          <Tooltip label="Edit">
                            <ActionIcon
                              aria-label={`Edit ${record.firstName} ${record.lastName}`}
                              variant="default"
                              radius="xl"
                              onClick={() => openEdit(record)}
                            >
                              <IconEdit size={16} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip label="Delete">
                            <ActionIcon
                              aria-label={`Delete ${record.firstName} ${record.lastName}`}
                              variant="default"
                              radius="xl"
                              className={styles.deleteIcon}
                              loading={deleteMutation.isPending}
                              onClick={async () => {
                                if (
                                  await confirmAction(
                                    `Delete CRM record for ${record.firstName} ${record.lastName}? The login and enrollment will remain.`,
                                    'Delete',
                                    'Delete CRM record?'
                                  )
                                )
                                  deleteMutation.mutate(record.id);
                              }}
                            >
                              <IconTrash size={16} />
                            </ActionIcon>
                          </Tooltip>
                        </Group>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
        {pagination.totalPages > 1 && (
          <Group position="right" mt="lg">
            <Pagination
              value={pagination.page}
              total={pagination.totalPages}
              onChange={(page) =>
                applyFilters(search, paymentFilter, statusFilter, followUpFilter, page)
              }
            />
          </Group>
        )}
      </section>
      <CRMFormModal
        record={editing}
        courses={trainingPrograms}
        trainers={trainers}
        opened={opened}
        onClose={() => setOpened(false)}
        onSaved={handleSaved}
      />
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: GetServerSidePropsContext) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    const query = new URLSearchParams({
      page: String(Math.max(1, Math.floor(Number(context.query.page) || 1))),
      search: String(context.query.search || ''),
      paymentStatus: String(context.query.paymentStatus || 'all'),
      status: String(context.query.status || 'all'),
      followUp: String(context.query.followUp || 'all'),
    });
    const props = await backendForPage<Props>(context, '/api/lms/crm/overview?' + query);
    return { props };
  },
});
