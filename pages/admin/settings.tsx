import { useState, useEffect } from 'react';
import { withPageAuthRequired } from '../../lib/page-auth';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  createStyles,
  Divider,
  Group,
  Loader,
  Center,
  Modal,
  NumberInput,
  Paper,
  PasswordInput,
  rem,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
  Textarea,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconBell,
  IconCertificate,
  IconCheck,
  IconCircleCheck,
  IconGlobe,
  IconInfoCircle,
  IconLock,
  IconMail,
  IconPlus,
  IconRefreshAlert,
  IconSettings,
  IconShieldCheck,
  IconTrash,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { GetServerSidePropsContext } from 'next';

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

const useStyles = createStyles((theme) => ({
  sidebar: {
    width: rem(240),
    flexShrink: 0,
    position: 'sticky',
    top: 0,
    alignSelf: 'flex-start',
  },
  sideItem: {
    display: 'flex',
    alignItems: 'center',
    gap: rem(10),
    padding: `${rem(9)} ${rem(12)}`,
    borderRadius: theme.radius.md,
    cursor: 'pointer',
    fontSize: theme.fontSizes.sm,
    fontWeight: 500,
    color: theme.colors.gray[7],
    transition: 'background 120ms',
    '&:hover': { backgroundColor: theme.colors.gray[0] },
  },
  sideItemActive: {
    backgroundColor: theme.colors.blue[0],
    color: theme.colors.blue[7],
    '&:hover': { backgroundColor: theme.colors.blue[0] },
  },
  section: {
    padding: `${rem(28)} ${rem(32)}`,
    borderBottom: `1px solid ${theme.colors.gray[2]}`,
    '&:last-of-type': { borderBottom: 'none' },
  },
  sectionTitle: {
    fontSize: theme.fontSizes.md,
    fontWeight: 700,
    color: theme.colors.gray[8],
    marginBottom: rem(4),
  },
  sectionDesc: {
    fontSize: theme.fontSizes.sm,
    color: theme.colors.gray[5],
    marginBottom: rem(20),
  },
  fieldRow: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: rem(24),
    padding: `${rem(14)} 0`,
    borderBottom: `1px solid ${theme.colors.gray[1]}`,
    '&:last-of-type': { borderBottom: 'none' },
  },
  fieldLabel: {
    fontSize: theme.fontSizes.sm,
    fontWeight: 600,
    color: theme.colors.gray[8],
  },
  fieldHint: {
    fontSize: theme.fontSizes.xs,
    color: theme.colors.gray[5],
    marginTop: rem(2),
  },
  dangerZone: {
    border: `1px solid ${theme.colors.red[3]}`,
    borderRadius: theme.radius.md,
    padding: `${rem(20)} ${rem(24)}`,
    backgroundColor: theme.colors.red[0],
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

const NAV: { id: SectionId; label: string; icon: React.FC<any> }[] = [
  { id: 'general', label: 'General', icon: IconSettings },
  { id: 'enrollment', label: 'Enrollment', icon: IconUsers },
  { id: 'notifications', label: 'Notifications', icon: IconBell },
  { id: 'trainingCertificates', label: 'Training Certificates', icon: IconCertificate },
  { id: 'security', label: 'Security', icon: IconShieldCheck },
  { id: 'accounts', label: 'Email Accounts', icon: IconMail },
  { id: 'danger', label: 'Danger Zone', icon: IconAlertTriangle },
];

// ─── Field helpers ────────────────────────────────────────────────────────────

function FieldRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  const { classes } = useStyles();
  return (
    <Box className={classes.fieldRow}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Text className={classes.fieldLabel}>{label}</Text>
        {hint && <Text className={classes.fieldHint}>{hint}</Text>}
      </Box>
      <Box sx={{ flexShrink: 0, width: rem(380) }}>{children}</Box>
    </Box>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

function SettingsPage() {
  const { classes, cx } = useStyles();
  const qc = useQueryClient();
  const [active, setActive] = useState<SectionId>('general');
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
      <AdminLayout title="Settings">
        <Center py={80}>
          <Loader size="sm" />
        </Center>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Settings">
      <Box sx={{ maxWidth: 1400, margin: '0 auto', padding: `${rem(28)} ${rem(32)}` }}>
        {/* Header */}
        <Group position="apart" mb="xl" align="flex-end">
          <Box>
            <Title order={3} sx={{ fontWeight: 700, color: '#1a1b1e' }}>
              Settings
            </Title>
            <Text size="sm" color="dimmed" mt={4}>
              Manage platform configuration and preferences
            </Text>
          </Box>
          <Button
            leftIcon={<IconCheck size={15} />}
            onClick={save}
            loading={mutation.isPending}
            size="sm"
          >
            Save changes
          </Button>
        </Group>

        <Group align="flex-start" spacing="xl" noWrap>
          {/* Sidebar nav */}
          <Box className={classes.sidebar}>
            <Paper withBorder radius="md" p="xs">
              {NAV.map(({ id, label, icon: Icon }) => (
                <Box
                  key={id}
                  className={cx(classes.sideItem, { [classes.sideItemActive]: active === id })}
                  onClick={() => setActive(id)}
                >
                  <Icon size={16} stroke={1.8} />
                  <Text size="sm">{label}</Text>
                  {id === 'danger' && (
                    <Box sx={{ marginLeft: 'auto' }}>
                      <Badge color="red" variant="filled" size="xs">
                        !
                      </Badge>
                    </Box>
                  )}
                </Box>
              ))}
            </Paper>
          </Box>

          {/* Content */}
          <Paper withBorder radius="md" sx={{ flex: 1, overflow: 'hidden' }}>
            {/* ── General ────────────────────────────────────── */}
            {active === 'general' && (
              <Box>
                <Box className={classes.section}>
                  <Text className={classes.sectionTitle}>General</Text>
                  <Text className={classes.sectionDesc}>
                    Basic platform identity and behaviour.
                  </Text>
                  <FieldRow label="Platform name" hint="Shown in emails and the trainee portal.">
                    <TextInput
                      value={form.platformName}
                      onChange={(e) => patch({ platformName: e.currentTarget.value })}
                      placeholder="LMS Platform"
                    />
                  </FieldRow>
                  <FieldRow
                    label="Support email"
                    hint="Trainees see this address for help requests."
                  >
                    <TextInput
                      value={form.supportEmail}
                      onChange={(e) => patch({ supportEmail: e.currentTarget.value })}
                      placeholder="support@yourcompany.com"
                    />
                  </FieldRow>
                  <FieldRow label="Timezone" hint="Default timezone for scheduling and display.">
                    <Select
                      value={form.timezone}
                      onChange={(v) => patch({ timezone: v ?? 'UTC' })}
                      data={TIMEZONES}
                      searchable
                    />
                  </FieldRow>
                </Box>

                <Box className={classes.section}>
                  <Text className={classes.sectionTitle}>Maintenance mode</Text>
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
                    />
                  </FieldRow>
                  {form.maintenanceMode && (
                    <FieldRow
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
                <Text className={classes.sectionTitle}>Enrollment</Text>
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
                <Text className={classes.sectionTitle}>Notifications</Text>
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
                <Text className={classes.sectionTitle}>Training Certificates</Text>
                <Text className={classes.sectionDesc}>
                  Configure training certificate issuance behaviour.
                </Text>
                <FieldRow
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
                  <Text className={classes.sectionTitle}>Allowed signup domains</Text>
                  <Text className={classes.sectionDesc}>
                    Restrict new signups to specific email domains. Leave empty to allow all.
                  </Text>

                  <Group spacing="xs" mb="md" noWrap>
                    <TextInput
                      placeholder="company.com"
                      value={domainInput}
                      onChange={(e) => setDomainInput(e.currentTarget.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addDomain()}
                      sx={{ flex: 1 }}
                    />
                    <Button
                      leftIcon={<IconPlus size={14} />}
                      variant="default"
                      onClick={addDomain}
                      size="sm"
                    >
                      Add
                    </Button>
                  </Group>

                  {form.allowedDomains.length === 0 ? (
                    <Alert icon={<IconInfoCircle size={16} />} color="blue" variant="light">
                      No domain restrictions — all email addresses are allowed to sign up.
                    </Alert>
                  ) : (
                    <Stack spacing={6}>
                      {form.allowedDomains.map((d) => (
                        <Group
                          key={d}
                          position="apart"
                          sx={{
                            background: '#F5FAFD',
                            borderRadius: 8,
                            padding: `${rem(8)} ${rem(12)}`,
                          }}
                        >
                          <Group spacing={8}>
                            <IconGlobe size={14} color="#868e96" />
                            <Text size="sm" weight={500}>
                              @{d}
                            </Text>
                          </Group>
                          <ActionIcon
                            size="sm"
                            color="red"
                            variant="subtle"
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
                  <Text className={classes.sectionTitle}>Session</Text>
                  <Text className={classes.sectionDesc}>
                    Control how long authenticated sessions remain valid.
                  </Text>
                  <FieldRow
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
                <Text className={classes.sectionTitle} sx={{ color: '#c92a2a !important' }}>
                  Danger Zone
                </Text>
                <Text className={classes.sectionDesc}>
                  These actions are irreversible. Proceed with caution.
                </Text>

                <Stack spacing="md" mt="md">
                  <Box className={classes.dangerZone}>
                    <Group position="apart" noWrap>
                      <Box>
                        <Text size="sm" weight={600} color="red.8">
                          Purge email logs
                        </Text>
                        <Text size="xs" color="dimmed" mt={2}>
                          Delete all email log records older than 30 days.
                        </Text>
                      </Box>
                      <Button
                        color="red"
                        variant="outline"
                        size="sm"
                        leftIcon={<IconTrash size={14} />}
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
                        <Text size="sm" weight={600} color="red.8">
                          Enable maintenance mode
                        </Text>
                        <Text size="xs" color="dimmed" mt={2}>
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
                      />
                    </Group>
                  </Box>
                </Stack>
              </Box>
            )}

            {/* ── Email Accounts ─────────────────────────────── */}
            {active === 'accounts' && (
              <Box className={classes.section}>
                <Group position="apart" mb="xs">
                  <Box>
                    <Text className={classes.sectionTitle}>Connected Email Accounts</Text>
                    <Text className={classes.sectionDesc}>
                      Google Workspace mailboxes used by the Email Centre. The default account is
                      used for sending and reading emails.
                    </Text>
                  </Box>
                  <Button
                    leftIcon={<IconPlus size={14} />}
                    size="sm"
                    onClick={() => setAddAccountOpen(true)}
                  >
                    Add account
                  </Button>
                </Group>

                {accountsLoading ? (
                  <Center py="md">
                    <Loader size="sm" />
                  </Center>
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
                        sx={(t) => ({
                          border: `1px solid ${
                            acct.isDefault ? t.colors.blue[3] : t.colors.gray[2]
                          }`,
                          borderRadius: t.radius.md,
                          padding: `${rem(14)} ${rem(16)}`,
                          backgroundColor: acct.isDefault ? t.colors.blue[0] : 'white',
                        })}
                      >
                        <Group position="apart" noWrap>
                          <Group spacing="sm" noWrap>
                            <ThemeIcon
                              color={acct.isDefault ? 'blue' : 'gray'}
                              variant="light"
                              size="md"
                              radius="xl"
                            >
                              <IconMail size={14} />
                            </ThemeIcon>
                            <Box>
                              <Group spacing={6}>
                                <Text size="sm" weight={600}>
                                  {acct.label}
                                </Text>
                                {acct.isDefault && (
                                  <Badge size="xs" color="blue" variant="filled">
                                    Default
                                  </Badge>
                                )}
                              </Group>
                              <Text size="xs" color="dimmed">
                                {acct.email}
                              </Text>
                              <Text size="xs" color="dimmed">
                                {acct.imapHost}:{acct.imapPort} · {acct.smtpHost}:{acct.smtpPort}
                              </Text>
                            </Box>
                          </Group>
                          <Group spacing={6} noWrap>
                            {!acct.isDefault && (
                              <Tooltip label="Set as default">
                                <Button
                                  size="xs"
                                  variant="subtle"
                                  color="blue"
                                  onClick={() => setDefaultMutation.mutate(acct.id)}
                                >
                                  Set default
                                </Button>
                              </Tooltip>
                            )}
                            <Tooltip label="Remove account">
                              <ActionIcon
                                color="red"
                                variant="subtle"
                                size="sm"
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

                <Alert icon={<IconInfoCircle size={16} />} color="gray" variant="light" mt="xl">
                  <Text size="xs">
                    <strong>Setup required:</strong> In Gmail → Settings → Forwarding and POP/IMAP →
                    enable IMAP. Then generate an App Password at{' '}
                    <strong>myaccount.google.com/security</strong> (requires 2-Step Verification).
                  </Text>
                </Alert>
              </Box>
            )}
          </Paper>
        </Group>
      </Box>

      {/* ── Add Account Modal ─────────────────────────────────── */}
      <Modal
        opened={addAccountOpen}
        onClose={() => setAddAccountOpen(false)}
        title={<Text weight={600}>Connect Google Workspace Account</Text>}
        size="md"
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
          <Switch
            label="Set as default account"
            checked={acctDefault}
            onChange={(e) => setAcctDefault(e.currentTarget.checked)}
          />
          <Group position="right" mt="sm">
            <Button variant="subtle" onClick={() => setAddAccountOpen(false)}>
              Cancel
            </Button>
            <Button
              leftIcon={<IconCircleCheck size={15} />}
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
