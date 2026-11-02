import { useState, useEffect } from 'react';
import { withPageAuthRequired } from '../../lib/page-auth';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Alert,
  Box,
  Button,
  Checkbox,
  createStyles,
  Divider,
  Group,
  Modal,
  NumberInput,
  PasswordInput,
  rem,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
  Tooltip,
} from '@mantine/core';
import { IconChevronDown, IconGlobe, IconInfoCircle, IconTrash, IconX } from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import ui from '../../components/admin/comms/workspace.module.css';
import usePersistentState from '../../lib/use-persistent-state';
import useUnsavedChangesGuard from '../../lib/use-unsaved-changes';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { GetServerSidePropsContext } from 'next';
import ModuleLoading from '../../components/ui/ModuleLoading';
import { LoadingState } from '../../components/ui/Patterns';

// ─── Types ────────────────────────────────────────────────────────────────────

type Settings = {
  platformName: string;
  supportEmail: string;
  timezone: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  selfEnrollment: boolean;
  defaultTrainingBatchCapacity: number;
  waitlistEnabled: boolean;
  notifyOnEnrollment: boolean;
  notifyOnCompletion: boolean;
  notifyOnTrainingCertificate: boolean;
  adminAlertEmail: string;
  trainingCertificateIssuer: string;
  autoIssueTrainingCertificate: boolean;
  allowedDomains: string[];
  sessionTimeoutMinutes: number;
};

const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Pacific/Auckland',
];

// ─── Styles ───────────────────────────────────────────────────────────────────

// Side menu + one white card per section, as in the design.
const useStyles = createStyles(() => ({
  sidebar: {
    position: 'sticky',
    top: rem(96),
    alignSelf: 'flex-start',
    '@media (max-width: 900px)': { position: 'static' },
  },
  sideItem: {
    display: 'flex',
    alignItems: 'center',
    gap: rem(10),
    width: '100%',
    padding: `${rem(10)} ${rem(14)}`,
    border: 0,
    borderRadius: rem(12),
    background: 'none',
    font: 'inherit',
    textAlign: 'left' as const,
    cursor: 'pointer',
    fontSize: 14.5,
    fontWeight: 600,
    color: 'var(--ui-text-2)',
    transition: 'background-color 150ms ease, color 150ms ease',
    '&:hover': { backgroundColor: 'var(--ui-canvas)', color: 'var(--ui-primary)' },
    '&:focus-visible': { outline: '2px solid var(--ui-focus)', outlineOffset: 2 },
  },
  sideItemActive: {
    backgroundColor: 'var(--ui-primary-soft)',
    color: 'var(--ui-primary)',
    '&:hover': { backgroundColor: 'var(--ui-primary-soft)' },
  },
  sideItemDanger: {
    color: '#c2132a',
    '&:hover': { color: '#c2132a' },
  },
  sideItemDangerActive: {
    backgroundColor: '#ffe9ec',
    '&:hover': { backgroundColor: '#ffe9ec' },
  },
  content: {
    padding: rem(28),
  },
  dangerCard: {
    borderColor: '#f7c4cb',
  },
  section: {
    '& + &': {
      marginTop: rem(24),
      paddingTop: rem(24),
      borderTop: '1px solid var(--ui-border)',
    },
  },
  sectionTitle: {
    margin: 0,
    fontSize: 21,
    fontWeight: 700,
    letterSpacing: '-0.01em',
    color: 'var(--ui-text)',
  },
  subTitle: {
    margin: 0,
    fontSize: 17,
    fontWeight: 700,
    color: 'var(--ui-text)',
  },
  sectionDesc: {
    marginTop: rem(4),
    marginBottom: rem(12),
    fontSize: 14.5,
    color: 'var(--ui-muted)',
  },
  fieldRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: `${rem(12)} ${rem(24)}`,
    padding: `${rem(16)} 0`,
    borderBottom: '1px solid var(--ui-border)',
    '&:last-of-type': { borderBottom: 'none' },
  },
  fieldLabel: {
    fontSize: 15,
    fontWeight: 700,
    color: 'var(--ui-text)',
  },
  fieldHint: {
    fontSize: 13.5,
    color: 'var(--ui-muted)',
    marginTop: rem(2),
  },
  dangerZone: {
    padding: `${rem(16)} 0`,
    borderBottom: '1px solid var(--ui-border)',
    '&:last-of-type': { borderBottom: 'none' },
  },
  stackedField: {
    display: 'grid',
    gap: rem(8),
    padding: `${rem(8)} 0 ${rem(14)}`,
  },
  stackedLabel: {
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--ui-text)',
  },
  setupNote: {
    padding: `${rem(18)} ${rem(22)}`,
    borderRadius: rem(18),
    color: 'var(--ui-primary)',
  },
  dangerMark: {
    fontWeight: 800,
    color: '#c2132a',
  },
  tile: {
    border: '1px solid var(--ui-border)',
    borderRadius: rem(18),
    padding: `${rem(16)} ${rem(18)}`,
    backgroundColor: 'var(--ui-canvas)',
  },
}));

// ─── Nav sections ─────────────────────────────────────────────────────────────

type SectionId =
  | 'general'
  | 'enrollment'
  | 'notifications'
  | 'trainingCertificates'
  | 'security'
  | 'accounts'
  | 'danger';

type EmailAccount = {
  id: number;
  label: string;
  email: string;
  isDefault: boolean;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
};

// Text-only section menu, as in the design.
const NAV: { id: SectionId; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'enrollment', label: 'Enrollment' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'trainingCertificates', label: 'Training Certificates' },
  { id: 'security', label: 'Security' },
  { id: 'accounts', label: 'Email Accounts' },
  { id: 'danger', label: 'Danger Zone' },
];

// ─── Field helpers ────────────────────────────────────────────────────────────

// Two layouts from the design: a row with the control on the right (switches,
// small numbers, buttons), or a stacked field with the label above and hint below.
function FieldRow({
  label,
  hint,
  children,
  stacked,
  maxWidth,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  stacked?: boolean;
  maxWidth?: number;
}) {
  const { classes } = useStyles();
  if (stacked)
    return (
      <Box className={classes.stackedField} sx={{ maxWidth }}>
        <Text component="div" className={classes.stackedLabel}>
          {label}
        </Text>
        {children}
        {hint && <Text className={classes.fieldHint}>{hint}</Text>}
      </Box>
    );
  return (
    <Box className={classes.fieldRow}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Text className={classes.fieldLabel}>{label}</Text>
        {hint && <Text className={classes.fieldHint}>{hint}</Text>}
      </Box>
      <Box sx={{ flex: '0 0 auto', minWidth: 0, maxWidth: '100%' }}>{children}</Box>
    </Box>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

function SettingsPage() {
  const { classes, cx } = useStyles();
  const qc = useQueryClient();
  const [active, setActive] = usePersistentState<SectionId>('settings:section', 'general');
  const [form, setForm] = useState<Settings | null>(null);
  const [domainInput, setDomainInput] = useState('');
  const [purging, setPurging] = useState(false);

  // Email accounts
  const [addAccountOpen, setAddAccountOpen] = useState(false);
  const [acctLabel, setAcctLabel] = useState('');
  const [acctEmail, setAcctEmail] = useState('');
  const [acctPassword, setAcctPassword] = useState('');
  const [acctDefault, setAcctDefault] = useState(false);

  const { data: settings, isLoading } = useQuery<Settings>({
    queryKey: ['settings'],
    queryFn: () => http.get('/api/settings').then((r) => r.data),
  });

  const { data: accounts = [], isLoading: accountsLoading } = useQuery<EmailAccount[]>({
    queryKey: ['email-accounts'],
    queryFn: () => http.get('/api/email-accounts').then((r) => r.data),
  });

  const addAccountMutation = useMutation({
    mutationFn: (data: object) => http.post('/api/email-accounts', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['email-accounts'] });
      notify({ type: 'success', message: 'Account connected successfully.' });
      setAddAccountOpen(false);
      setAcctLabel('');
      setAcctEmail('');
      setAcctPassword('');
      setAcctDefault(false);
    },
    onError: () => notify({ type: 'error', message: 'Failed to connect account.' }),
  });

  const deleteAccountMutation = useMutation({
    mutationFn: (id: number) => http.delete(`/api/email-accounts/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['email-accounts'] });
      notify({ type: 'success', message: 'Account removed.' });
    },
    onError: () => notify({ type: 'error', message: 'Failed to remove account.' }),
  });

  const setDefaultMutation = useMutation({
    mutationFn: (id: number) => http.patch(`/api/email-accounts/${id}`, { isDefault: true }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['email-accounts'] }),
  });

  useEffect(() => {
    if (settings && !form) setForm(settings);
  }, [settings]);

  const mutation = useMutation({
    mutationFn: (data: Partial<Settings>) => http.put('/api/settings', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      notify({ type: 'success', message: 'Settings saved successfully.' });
    },
    onError: () => notify({ type: 'error', message: 'Failed to save settings.' }),
  });

  // Unsaved edits: the form differs from the last saved settings.
  const dirty = !!form && !!settings && JSON.stringify(form) !== JSON.stringify(settings);
  useUnsavedChangesGuard(dirty);

  function patch(updates: Partial<Settings>) {
    if (!form) return;
    setForm((f) => ({ ...f!, ...updates }));
  }

  function save() {
    if (form) mutation.mutate(form);
  }

  function addDomain() {
    const d = domainInput.trim().toLowerCase().replace(/^@/, '');
    if (!d || !form) return;
    if (!form.allowedDomains.includes(d)) {
      patch({ allowedDomains: [...form.allowedDomains, d] });
    }
    setDomainInput('');
  }

  function removeDomain(d: string) {
    if (!form) return;
    patch({ allowedDomains: form.allowedDomains.filter((x) => x !== d) });
  }

  async function purgeEmailLogs() {
    setPurging(true);
    try {
      await http.delete('/api/email-logs?olderThanDays=30');
      notify({ type: 'success', message: 'Email logs older than 30 days purged.' });
    } catch {
      notify({ type: 'error', message: 'Failed to purge email logs.' });
    } finally {
      setPurging(false);
    }
  }

  if (isLoading || !form) {
    return (
      <AdminLayout
        eyebrow="Setup"
        title="Settings"
        subtitle="Manage platform configuration and preferences"
      >
        <ModuleLoading name="settings" />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      eyebrow="Setup"
      title="Settings"
      subtitle="Manage platform configuration and preferences"
      actionButton={
        <Button onClick={save} loading={mutation.isPending}>
          Save changes
        </Button>
      }
    >
      <Box>
        <div className={ui.split}>
          {/* Sidebar nav */}
          <Box
            component="nav"
            aria-label="Settings sections"
            className={cx(ui.card, ui.sideMenu, classes.sidebar)}
          >
            {NAV.map(({ id, label }) => (
              <Box
                component="button"
                type="button"
                key={id}
                aria-current={active === id ? 'true' : undefined}
                className={cx(classes.sideItem, {
                  [classes.sideItemActive]: active === id,
                  [classes.sideItemDanger]: id === 'danger',
                  [classes.sideItemDangerActive]: id === 'danger' && active === id,
                })}
                onClick={() => setActive(id)}
              >
                <Text component="span" inherit sx={{ flex: 1 }}>
                  {label}
                </Text>
                {id === 'danger' && (
                  <span className={classes.dangerMark} aria-hidden="true">
                    !
                  </span>
                )}
              </Box>
            ))}
          </Box>

          {/* Content */}
          <Box
            component="section"
            aria-label={NAV.find((item) => item.id === active)?.label}
            className={cx(ui.card, classes.content, { [classes.dangerCard]: active === 'danger' })}
          >
            {/* ── General ────────────────────────────────────── */}
            {active === 'general' && (
              <Box>
                <Box className={classes.section}>
                  <Text component="h2" className={classes.sectionTitle}>
                    General
                  </Text>
                  <Text className={classes.sectionDesc}>
                    Basic platform identity and behaviour.
                  </Text>
                  <SimpleGrid
                    cols={2}
                    spacing={20}
                    verticalSpacing={0}
                    breakpoints={[{ maxWidth: 'md', cols: 1 }]}
                  >
                    <FieldRow
                      stacked
                      label="Platform name"
                      hint="Shown in emails and the trainee portal."
                    >
                      <TextInput
                        value={form.platformName}
                        onChange={(e) => patch({ platformName: e.currentTarget.value })}
                        placeholder="LMS Platform"
                      />
                    </FieldRow>
                    <FieldRow
                      stacked
                      label="Support email"
                      hint="Trainees see this address for help requests."
                    >
                      <TextInput
                        value={form.supportEmail}
                        onChange={(e) => patch({ supportEmail: e.currentTarget.value })}
                        placeholder="support@yourcompany.com"
                      />
                    </FieldRow>
                    <FieldRow
                      stacked
                      label="Timezone"
                      hint="Default timezone for scheduling and display."
                    >
                      <Select
                        value={form.timezone}
                        onChange={(v) => patch({ timezone: v ?? 'UTC' })}
                        data={TIMEZONES}
                        searchable
                        rightSection={<IconChevronDown size={16} aria-hidden="true" />}
                        styles={{ rightSection: { pointerEvents: 'none' } }}
                      />
                    </FieldRow>
                  </SimpleGrid>
                </Box>

                <Box className={classes.section}>
                  <Text component="h3" className={classes.subTitle}>
                    Maintenance mode
                  </Text>
                  <Text className={classes.sectionDesc}>
                    When enabled, trainees see a maintenance banner instead of the platform.
                  </Text>
                  <FieldRow
                    label="Enable maintenance mode"
                    hint="Trainees will be blocked from accessing the platform."
                  >
                    <Switch
                      checked={form.maintenanceMode}
                      onChange={(e) => patch({ maintenanceMode: e.currentTarget.checked })}
                      color="red"
                      aria-label="Enable maintenance mode"
                    />
                  </FieldRow>
                  {form.maintenanceMode && (
                    <FieldRow
                      stacked
                      label="Maintenance message"
                      hint="Message shown to trainees during maintenance."
                    >
                      <Textarea
                        value={form.maintenanceMessage}
                        onChange={(e) => patch({ maintenanceMessage: e.currentTarget.value })}
                        minRows={2}
                        autosize
                      />
                    </FieldRow>
                  )}
                </Box>
              </Box>
            )}

            {/* ── Enrollment ─────────────────────────────────── */}
            {active === 'enrollment' && (
              <Box className={classes.section}>
                <Text component="h2" className={classes.sectionTitle}>
                  Enrollment
                </Text>
                <Text className={classes.sectionDesc}>
                  Control how trainees join training programs and training batches.
                </Text>
                <FieldRow
                  label="Self-enrollment"
                  hint="Allow trainees to enroll themselves into open training programs."
                >
                  <Switch
                    checked={form.selfEnrollment}
                    onChange={(e) => patch({ selfEnrollment: e.currentTarget.checked })}
                  />
                </FieldRow>
                <FieldRow
                  label="Default training batch capacity"
                  hint="Maximum trainees per training batch when no limit is set."
                >
                  <NumberInput
                    w={110}
                    value={form.defaultTrainingBatchCapacity}
                    onChange={(v) =>
                      patch({ defaultTrainingBatchCapacity: typeof v === 'number' ? v : 30 })
                    }
                    min={1}
                    max={1000}
                  />
                </FieldRow>
                <FieldRow
                  label="Enable waitlist"
                  hint="When a training batch is full, trainees can join a waitlist."
                >
                  <Switch
                    checked={form.waitlistEnabled}
                    onChange={(e) => patch({ waitlistEnabled: e.currentTarget.checked })}
                  />
                </FieldRow>
              </Box>
            )}

            {/* ── Notifications ──────────────────────────────── */}
            {active === 'notifications' && (
              <Box className={classes.section}>
                <Text component="h2" className={classes.sectionTitle}>
                  Notifications
                </Text>
                <Text className={classes.sectionDesc}>
                  Choose which events trigger automated emails.
                </Text>
                <FieldRow
                  label="Enrollment confirmation"
                  hint="Send email when a trainee is enrolled in a training program."
                >
                  <Switch
                    checked={form.notifyOnEnrollment}
                    onChange={(e) => patch({ notifyOnEnrollment: e.currentTarget.checked })}
                  />
                </FieldRow>
                <FieldRow
                  label="Training Program completion"
                  hint="Send email when a trainee completes a training program."
                >
                  <Switch
                    checked={form.notifyOnCompletion}
                    onChange={(e) => patch({ notifyOnCompletion: e.currentTarget.checked })}
                  />
                </FieldRow>
                <FieldRow
                  label="Training Certificate issued"
                  hint="Send email when a training certificate is issued to a trainee."
                >
                  <Switch
                    checked={form.notifyOnTrainingCertificate}
                    onChange={(e) =>
                      patch({ notifyOnTrainingCertificate: e.currentTarget.checked })
                    }
                  />
                </FieldRow>
                <Divider my="md" />
                <FieldRow
                  stacked
                  maxWidth={480}
                  label="Admin alert email"
                  hint="This address receives alerts for failed syncs and critical events."
                >
                  <TextInput
                    value={form.adminAlertEmail}
                    onChange={(e) => patch({ adminAlertEmail: e.currentTarget.value })}
                    placeholder="admin@yourcompany.com"
                  />
                </FieldRow>
              </Box>
            )}

            {/* ── Certificates ───────────────────────────────── */}
            {active === 'trainingCertificates' && (
              <Box className={classes.section}>
                <Text component="h2" className={classes.sectionTitle}>
                  Training Certificates
                </Text>
                <Text className={classes.sectionDesc}>
                  Configure training certificate issuance behaviour.
                </Text>
                <FieldRow
                  stacked
                  maxWidth={480}
                  label="Issuer name"
                  hint="Organisation name printed on all training certificates."
                >
                  <TextInput
                    value={form.trainingCertificateIssuer}
                    onChange={(e) => patch({ trainingCertificateIssuer: e.currentTarget.value })}
                    placeholder="Your Organisation"
                  />
                </FieldRow>
                <FieldRow
                  label="Auto-issue on completion"
                  hint="Automatically issue a training certificate when a trainee completes a training program."
                >
                  <Switch
                    checked={form.autoIssueTrainingCertificate}
                    onChange={(e) =>
                      patch({ autoIssueTrainingCertificate: e.currentTarget.checked })
                    }
                  />
                </FieldRow>
              </Box>
            )}

            {/* ── Security ───────────────────────────────────── */}
            {active === 'security' && (
              <Box>
                <Box className={classes.section}>
                  <Text component="h2" className={classes.sectionTitle}>
                    Allowed signup domains
                  </Text>
                  <Text className={classes.sectionDesc}>
                    Restrict new signups to specific email domains. Leave empty to allow all.
                  </Text>

                  <Group spacing="xs" mb="md" noWrap sx={{ maxWidth: 480 }}>
                    <TextInput
                      placeholder="company.com"
                      value={domainInput}
                      onChange={(e) => setDomainInput(e.currentTarget.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addDomain()}
                      sx={{ flex: 1 }}
                    />
                    <Button variant="default" onClick={addDomain} size="sm">
                      Add
                    </Button>
                  </Group>

                  {form.allowedDomains.length === 0 ? (
                    <Text size="sm" color="dimmed">
                      No domain restrictions — all email addresses are allowed to sign up.
                    </Text>
                  ) : (
                    <Stack spacing={6}>
                      {form.allowedDomains.map((d) => (
                        <Group
                          key={d}
                          position="apart"
                          sx={{
                            background: 'var(--ui-canvas)',
                            border: '1px solid var(--ui-border)',
                            borderRadius: 12,
                            padding: `${rem(8)} ${rem(14)}`,
                          }}
                        >
                          <Group spacing={8}>
                            <IconGlobe size={14} color="var(--ui-muted)" />
                            <Text size="sm" weight={500}>
                              @{d}
                            </Text>
                          </Group>
                          <ActionIcon
                            size="sm"
                            color="red"
                            variant="subtle"
                            aria-label={`Remove ${d}`}
                            onClick={() => removeDomain(d)}
                          >
                            <IconX size={14} />
                          </ActionIcon>
                        </Group>
                      ))}
                    </Stack>
                  )}
                </Box>

                <Box className={classes.section}>
                  <Text component="h3" className={classes.subTitle}>
                    Session
                  </Text>
                  <Text className={classes.sectionDesc}>
                    Control how long authenticated sessions remain valid.
                  </Text>
                  <FieldRow
                    stacked
                    maxWidth={300}
                    label="Session timeout"
                    hint="Minutes of inactivity before a trainee is logged out. (1440 = 24 hrs)"
                  >
                    <NumberInput
                      value={form.sessionTimeoutMinutes}
                      onChange={(v) =>
                        patch({ sessionTimeoutMinutes: typeof v === 'number' ? v : 1440 })
                      }
                      min={15}
                      max={43200}
                      step={15}
                      rightSection={
                        <Text size="xs" color="dimmed" pr={6}>
                          min
                        </Text>
                      }
                    />
                  </FieldRow>
                </Box>
              </Box>
            )}

            {/* ── Danger Zone ────────────────────────────────── */}
            {active === 'danger' && (
              <Box className={classes.section}>
                <Text
                  component="h2"
                  className={classes.sectionTitle}
                  sx={{ color: '#c2132a !important' }}
                >
                  Danger Zone
                </Text>
                <Text className={classes.sectionDesc}>
                  These actions are irreversible. Proceed with caution.
                </Text>

                <Stack spacing={0}>
                  <Box className={classes.dangerZone}>
                    <Group position="apart" noWrap>
                      <Box>
                        <Text className={classes.fieldLabel}>Purge email logs</Text>
                        <Text className={classes.fieldHint}>
                          Delete all email log records older than 30 days.
                        </Text>
                      </Box>
                      <Button
                        color="red"
                        variant="outline"
                        size="sm"
                        sx={{ borderColor: '#f7c4cb' }}
                        loading={purging}
                        onClick={purgeEmailLogs}
                      >
                        Purge
                      </Button>
                    </Group>
                  </Box>

                  <Box className={classes.dangerZone}>
                    <Group position="apart" noWrap>
                      <Box>
                        <Text className={classes.fieldLabel}>Enable maintenance mode</Text>
                        <Text className={classes.fieldHint}>
                          Block all trainee access immediately.
                        </Text>
                      </Box>
                      <Switch
                        checked={form.maintenanceMode}
                        onChange={(e) => {
                          patch({ maintenanceMode: e.currentTarget.checked });
                          mutation.mutate({ ...form, maintenanceMode: e.currentTarget.checked });
                        }}
                        color="red"
                        aria-label="Enable maintenance mode immediately"
                      />
                    </Group>
                  </Box>
                </Stack>
              </Box>
            )}

            {/* ── Email Accounts ─────────────────────────────── */}
            {active === 'accounts' && (
              <Box className={classes.section}>
                <Group position="apart" mb="xs" align="flex-start">
                  <Box sx={{ flex: '1 1 320px' }}>
                    <Text component="h2" className={classes.sectionTitle}>
                      Connected Email Accounts
                    </Text>
                    <Text className={classes.sectionDesc}>
                      Google Workspace mailboxes used by the Email Centre. The default account is
                      used for sending and reading emails.
                    </Text>
                  </Box>
                  <Button size="sm" onClick={() => setAddAccountOpen(true)}>
                    Add account
                  </Button>
                </Group>

                {accountsLoading ? (
                  <LoadingState label="Loading email accounts" rows={2} />
                ) : accounts.length === 0 ? (
                  <Alert icon={<IconInfoCircle size={16} />} color="blue" variant="light">
                    No accounts connected yet. Add a Google Workspace account to enable the Email
                    Centre.
                  </Alert>
                ) : (
                  <Stack spacing="sm" mt="md">
                    {accounts.map((acct) => (
                      <Box
                        key={acct.id}
                        className={classes.tile}
                        sx={{
                          borderColor: acct.isDefault ? 'var(--ui-navy-line)' : undefined,
                        }}
                      >
                        <Group position="apart" noWrap>
                          <Group spacing="sm" noWrap>
                            <Box>
                              <Group spacing={6}>
                                <Text size={15} weight={700}>
                                  {acct.label}
                                </Text>
                                {acct.isDefault && (
                                  <span className={ui.pill} data-tone="navy">
                                    Default
                                  </span>
                                )}
                              </Group>
                              <Text size={13} color="dimmed" mt={4}>
                                {acct.email} · {acct.imapHost}:{acct.imapPort} · {acct.smtpHost}:
                                {acct.smtpPort}
                              </Text>
                            </Box>
                          </Group>
                          <Group spacing={6} noWrap>
                            {!acct.isDefault && (
                              <Tooltip label="Set as default">
                                <Button
                                  size="xs"
                                  variant="default"
                                  onClick={() => setDefaultMutation.mutate(acct.id)}
                                >
                                  Set default
                                </Button>
                              </Tooltip>
                            )}
                            <Tooltip label="Remove account">
                              <ActionIcon
                                color="red"
                                variant="default"
                                radius="xl"
                                size="lg"
                                aria-label="Remove account"
                                sx={{ color: '#c2132a' }}
                                onClick={() => deleteAccountMutation.mutate(acct.id)}
                              >
                                <IconTrash size={14} />
                              </ActionIcon>
                            </Tooltip>
                          </Group>
                        </Group>
                      </Box>
                    ))}
                  </Stack>
                )}

                <Alert color="blue" variant="light" mt="lg" className={classes.setupNote}>
                  <Text size={14.5}>
                    <strong>Setup required:</strong> In Gmail → Settings → Forwarding and POP/IMAP →
                    enable IMAP. Then generate an App Password at{' '}
                    <strong>myaccount.google.com/security</strong> (requires 2-Step Verification).
                  </Text>
                </Alert>
              </Box>
            )}
          </Box>
        </div>
      </Box>

      {/* ── Add Account Modal ─────────────────────────────────── */}
      <Modal
        opened={addAccountOpen}
        onClose={() => setAddAccountOpen(false)}
        title="Connect Google Workspace Account"
        size={640}
      >
        <Stack spacing="sm">
          <TextInput
            label="Label"
            placeholder="e.g. Support, Sales"
            value={acctLabel}
            onChange={(e) => setAcctLabel(e.currentTarget.value)}
            required
          />
          <TextInput
            label="Email address"
            placeholder="support@yourcompany.com"
            value={acctEmail}
            onChange={(e) => setAcctEmail(e.currentTarget.value)}
            required
          />
          <PasswordInput
            label="App Password"
            description="16-character App Password from myaccount.google.com/security — not your regular Gmail password."
            placeholder="xxxx xxxx xxxx xxxx"
            value={acctPassword}
            onChange={(e) => setAcctPassword(e.currentTarget.value)}
            required
          />
          <Checkbox
            label="Set as default account"
            checked={acctDefault}
            onChange={(e) => setAcctDefault(e.currentTarget.checked)}
          />
          <Group position="right" mt="sm">
            <Button variant="default" onClick={() => setAddAccountOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={addAccountMutation.isPending}
              onClick={() => {
                if (!acctLabel || !acctEmail || !acctPassword) {
                  notify({ type: 'error', message: 'Please fill in all fields.' });
                  return;
                }
                addAccountMutation.mutate({
                  label: acctLabel,
                  email: acctEmail,
                  appPassword: acctPassword,
                  isDefault: acctDefault,
                });
              }}
            >
              Connect account
            </Button>
          </Group>
        </Stack>
      </Modal>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  async getServerSideProps(context: GetServerSidePropsContext) {
    try {
      await checkAuthorizationForPage(context, 'view:admin_page');
    } catch {
      return { redirect: { destination: '/dashboard', permanent: false } };
    }
    return { props: {} };
  },
});

export default SettingsPage;
