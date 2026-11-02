import { useState, useMemo } from 'react';
import { withPageAuthRequired } from '../../lib/page-auth';
import { useMutation } from '@tanstack/react-query';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  createStyles,
  Divider,
  Group,
  Modal,
  rem,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from '@mantine/core';
import {
  IconCheck,
  IconDeviceFloppy,
  IconEdit,
  IconEye,
  IconHeadset,
  IconMail,
  IconSend,
  IconUserPlus,
  IconX,
} from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import ui from '../../components/admin/comms/workspace.module.css';
import useUnsavedChangesGuard from '../../lib/use-unsaved-changes';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';

// ─── Types ───────────────────────────────────────────────────────────────────

type TemplateCategory = 'onboarding' | 'enrollment' | 'support';

type TemplateVariable = {
  key: string;
  label: string;
  placeholder: string;
  required: boolean;
};

type EmailTemplate = {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  subject: string;
  body: string;
  variables: TemplateVariable[];
};

// ─── Template Data ────────────────────────────────────────────────────────────

const DEFAULT_TEMPLATES: EmailTemplate[] = [
  {
    id: 'welcome',
    name: 'Welcome / Account Created',
    description: 'Sent when a new trainee account is created by the admin.',
    category: 'onboarding',
    subject: 'Welcome to {{platformName}} — Your account is ready',
    body: `Dear {{traineeName}},

Welcome to {{platformName}}! We're excited to have you on board.

Your account has been created and you're all set to begin your learning journey. To get started, please set up your password using the link below:

{{loginLink}}

Once logged in, you'll have access to your enrolled training programs and learning resources.

If you have any questions or need assistance, don't hesitate to reach out to our support team at {{supportEmail}}.

Happy learning!

Best regards,
The {{platformName}} Team`,
    variables: [
      { key: 'traineeName', label: 'Trainee Name', placeholder: 'e.g. John Doe', required: true },
      {
        key: 'platformName',
        label: 'Platform Name',
        placeholder: 'e.g. XaktiNow LMS',
        required: true,
      },
      {
        key: 'loginLink',
        label: 'Login / Setup Link',
        placeholder: 'e.g. https://lms.example.com/setup',
        required: true,
      },
      {
        key: 'supportEmail',
        label: 'Support Email',
        placeholder: 'e.g. support@example.com',
        required: false,
      },
    ],
  },
  {
    id: 'enrollment',
    name: 'Enrollment Confirmation',
    description: 'Confirms a trainee has been enrolled in a training program.',
    category: 'enrollment',
    subject: "You're now enrolled in {{trainingProgramName}}!",
    body: `Dear {{traineeName}},

Great news! You have been successfully enrolled in the following training program:

Training Program: {{trainingProgramName}}
Enrollment Date: {{enrollmentDate}}

You can access your training program at any time by logging into the platform:

{{trainingProgramLink}}

Here's what you can expect:
• Full access to all training program modules and materials
• Ability to track your progress and resume where you left off
• Access to any resources and attachments included in the training program

If you have any questions about the training program or your enrollment, please contact us at {{supportEmail}}.

We wish you the very best in your learning journey!

Best regards,
The {{platformName}} Team`,
    variables: [
      { key: 'traineeName', label: 'Trainee Name', placeholder: 'e.g. John Doe', required: true },
      {
        key: 'trainingProgramName',
        label: 'Training Program Name',
        placeholder: 'e.g. Python Programming',
        required: true,
      },
      {
        key: 'enrollmentDate',
        label: 'Enrollment Date',
        placeholder: 'e.g. 13 May 2026',
        required: true,
      },
      {
        key: 'trainingProgramLink',
        label: 'Training Program Link',
        placeholder: 'e.g. https://lms.example.com/training-program/1',
        required: true,
      },
      {
        key: 'platformName',
        label: 'Platform Name',
        placeholder: 'e.g. XaktiNow LMS',
        required: false,
      },
      {
        key: 'supportEmail',
        label: 'Support Email',
        placeholder: 'e.g. support@example.com',
        required: false,
      },
    ],
  },
  {
    id: 'issue-acknowledged',
    name: 'Issue Acknowledged',
    description: 'Auto-reply sent when a trainee contacts support.',
    category: 'support',
    subject: "We've received your message — {{platformName}} Support",
    body: `Dear {{traineeName}},

Thank you for reaching out to us. This is to confirm that we have received your message and our support team is looking into it.

Your issue summary:
"{{issueDescription}}"

What happens next:
• Our team will review your message within 24 hours
• You will receive a follow-up email with a resolution or further questions
• For urgent matters, you may reply directly to this email

We appreciate your patience and apologise for any inconvenience caused.

Best regards,
The {{platformName}} Support Team`,
    variables: [
      { key: 'traineeName', label: 'Trainee Name', placeholder: 'e.g. John Doe', required: true },
      {
        key: 'issueDescription',
        label: 'Issue Description',
        placeholder: 'e.g. Cannot access Module 3 videos',
        required: true,
      },
      {
        key: 'platformName',
        label: 'Platform Name',
        placeholder: 'e.g. XaktiNow LMS',
        required: false,
      },
    ],
  },
];

// ─── Styles ───────────────────────────────────────────────────────────────────

const CATEGORY_META: Record<
  TemplateCategory,
  { color: string; tone: string; label: string; icon: React.FC<any> }
> = {
  onboarding: { color: 'blue', tone: 'navy', label: 'Onboarding', icon: IconUserPlus },
  enrollment: { color: 'green', tone: 'green', label: 'Enrollment', icon: IconMail },
  support: { color: 'orange', tone: 'amber', label: 'Support', icon: IconHeadset },
};

// Two panes as in the design: template list on the left, editor card on the right.
const useStyles = createStyles(() => ({
  root: {
    display: 'grid',
    gridTemplateColumns: `${rem(258)} minmax(0, 1fr)`,
    gap: rem(24),
    alignItems: 'start',
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr' },
  },

  sidebar: {
    padding: rem(10),
    position: 'sticky' as const,
    top: rem(96),
    '@media (max-width: 900px)': { position: 'static' as const },
  },

  templateCard: {
    display: 'block',
    width: '100%',
    padding: `${rem(16)} ${rem(18)}`,
    border: '1px solid transparent',
    borderRadius: rem(14),
    background: 'none',
    font: 'inherit',
    textAlign: 'left' as const,
    color: 'var(--ui-text)',
    cursor: 'pointer',
    transition: 'background-color 150ms ease, border-color 150ms ease',
    '&:hover': { backgroundColor: 'var(--ui-canvas)' },
    '&:focus-visible': { outline: '2px solid var(--ui-focus)', outlineOffset: 2 },
  },

  templateCardActive: {
    backgroundColor: 'var(--ui-primary-soft)',
    borderColor: 'var(--ui-navy-line)',
    '&:hover': { backgroundColor: 'var(--ui-primary-soft)' },
  },

  editorPane: {
    padding: rem(28),
  },

  fieldLabel: {
    display: 'block',
    marginBottom: rem(8),
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: '0.07em',
    textTransform: 'uppercase' as const,
    color: 'var(--ui-muted)',
  },

  card: {
    marginBottom: rem(20),
  },

  variableChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 2,
    padding: `${rem(6)} ${rem(12)}`,
    border: 0,
    borderRadius: 999,
    backgroundColor: 'var(--ui-primary-soft)',
    cursor: 'pointer',
    fontSize: 13,
    fontFamily: "'Cascadia Code', Consolas, monospace",
    color: 'var(--ui-primary)',
    fontWeight: 600,
    transition: 'background-color 150ms ease',
    '&:hover': { backgroundColor: 'var(--ui-navy-line)' },
    '&:focus-visible': { outline: '2px solid var(--ui-focus)', outlineOffset: 2 },
  },

  code: {
    fontFamily: "'Cascadia Code', Consolas, monospace",
    fontSize: 13,
    color: 'var(--ui-primary)',
  },

  previewBox: {
    border: '1px solid var(--ui-border)',
    borderRadius: rem(18),
    overflow: 'hidden',
  },

  previewHead: {
    padding: `${rem(16)} ${rem(20)}`,
    backgroundColor: 'var(--ui-canvas)',
    borderBottom: '1px solid var(--ui-border)',
  },

  previewBody: {
    padding: `${rem(22)} ${rem(20)}`,
    fontSize: 15,
    lineHeight: 1.55,
    color: 'var(--ui-text-2)',
  },
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function renderWithVars(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] || `{{${key}}}`);
}

function highlightVarsForPreview(text: string, vars: Record<string, string>): React.ReactNode[] {
  const parts = text.split(/(\{\{\w+\}\})/g);
  return parts.map((part, i) => {
    const match = part.match(/^\{\{(\w+)\}\}$/);
    if (match) {
      const val = vars[match[1]];
      return val ? (
        <span
          key={i}
          style={{
            backgroundColor: '#e3f6ee',
            borderRadius: 6,
            padding: '0 5px',
            color: '#0e9f6e',
            fontWeight: 600,
          }}
        >
          {val}
        </span>
      ) : (
        <span
          key={i}
          style={{
            backgroundColor: '#fff3dc',
            borderRadius: 6,
            padding: '0 5px',
            color: '#b26a00',
            fontWeight: 600,
          }}
        >
          {part}
        </span>
      );
    }
    return part.split('\n').reduce((acc: React.ReactNode[], line, idx, arr) => {
      acc.push(line);
      if (idx < arr.length - 1) acc.push(<br key={`${i}-${idx}`} />);
      return acc;
    }, []);
  });
}

// ─── Send Modal ───────────────────────────────────────────────────────────────

function SendModal({
  template,
  opened,
  onClose,
}: {
  template: EmailTemplate;
  opened: boolean;
  onClose: () => void;
}) {
  const [recipientEmail, setRecipientEmail] = useState('');
  const [varValues, setVarValues] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<string | null>('fill');

  const setVar = (key: string, value: string) =>
    setVarValues((prev) => ({ ...prev, [key]: value }));

  const renderedSubject = renderWithVars(template.subject, varValues);
  const renderedBody = renderWithVars(template.body, varValues);

  const sendMutation = useMutation({
    mutationFn: async () => {
      const res = await http.post('/api/emails/send', {
        to: recipientEmail,
        subject: renderedSubject,
        body: renderedBody,
      });
      return res.data;
    },
    onSuccess: () => {
      notify({ type: 'success', message: 'Email sent successfully' });
      onClose();
      setRecipientEmail('');
      setVarValues({});
      setActiveTab('fill');
    },
    onError: () => notify({ type: 'error', message: 'Failed to send email' }),
  });

  const handleSend = () => {
    if (!recipientEmail) {
      notify({ type: 'error', message: 'Please enter a recipient email' });
      return;
    }
    const missing = template.variables.filter((v) => v.required && !varValues[v.key]);
    if (missing.length > 0) {
      notify({
        type: 'error',
        message: `Please fill in: ${missing.map((v) => v.label).join(', ')}`,
      });
      return;
    }
    sendMutation.mutate();
  };

  const meta = CATEGORY_META[template.category];

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Group spacing="xs">
          <IconSend size={18} color="var(--ui-primary)" />
          <span>Use Template: {template.name}</span>
        </Group>
      }
      size="xl"
      centered
    >
      <Tabs value={activeTab} onTabChange={setActiveTab}>
        <Tabs.List mb="md">
          <Tabs.Tab value="fill" icon={<IconEdit size={14} />}>
            Fill Variables
          </Tabs.Tab>
          <Tabs.Tab value="preview" icon={<IconEye size={14} />}>
            Preview
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="fill">
          <Stack spacing="sm">
            <TextInput
              label="Recipient Email"
              placeholder="trainee@example.com"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.currentTarget.value)}
              withAsterisk
              icon={<IconMail size={14} />}
            />

            <Divider label="Template Variables" labelPosition="center" />

            {template.variables.map((variable) => (
              <TextInput
                key={variable.key}
                label={
                  <Group spacing={4}>
                    <Text size="sm">{variable.label}</Text>
                    <Text
                      size="xs"
                      color="dimmed"
                      sx={{ fontFamily: 'monospace' }}
                    >{`{{${variable.key}}}`}</Text>
                    {variable.required && (
                      <Text color="red" size="xs">
                        *
                      </Text>
                    )}
                  </Group>
                }
                placeholder={variable.placeholder}
                value={varValues[variable.key] || ''}
                onChange={(e) => setVar(variable.key, e.currentTarget.value)}
              />
            ))}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="preview">
          <Stack spacing="sm">
            <Box>
              <Text size="xs" color="dimmed" weight={600} mb={4}>
                TO
              </Text>
              <Text size="sm">
                {recipientEmail || <em style={{ color: 'var(--ui-muted)' }}>Not filled</em>}
              </Text>
            </Box>
            <Box>
              <Text size="xs" color="dimmed" weight={600} mb={4}>
                SUBJECT
              </Text>
              <Text size="sm" weight={500}>
                {highlightVarsForPreview(template.subject, varValues)}
              </Text>
            </Box>
            <Divider />
            <Box
              sx={{
                backgroundColor: 'var(--ui-canvas)',
                border: '1px solid var(--ui-border)',
                borderRadius: 18,
                padding: '18px 20px',
                fontSize: 14.5,
                lineHeight: 1.7,
                color: 'var(--ui-text-2)',
              }}
            >
              {highlightVarsForPreview(template.body, varValues)}
            </Box>
          </Stack>
        </Tabs.Panel>
      </Tabs>

      <Group position="right" mt="xl">
        <Button variant="default" onClick={onClose}>
          Cancel
        </Button>
        <Button
          leftIcon={<IconSend size={14} />}
          loading={sendMutation.isPending}
          onClick={handleSend}
        >
          Send Email
        </Button>
      </Group>
    </Modal>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function TemplatesPage() {
  const { classes, cx } = useStyles();

  const [templates, setTemplates] = useState<EmailTemplate[]>(DEFAULT_TEMPLATES);
  const [selectedId, setSelectedId] = useState<string>('welcome');
  const [activeTab, setActiveTab] = useState<string | null>('edit');
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  // Local edits per template
  const [editMap, setEditMap] = useState<Record<string, { subject: string; body: string }>>({});

  const selected = templates.find((t) => t.id === selectedId)!;
  const edits = editMap[selectedId] ?? { subject: selected.subject, body: selected.body };

  const setEdits = (patch: Partial<{ subject: string; body: string }>) =>
    setEditMap((prev) => ({
      ...prev,
      [selectedId]: { ...edits, ...patch },
    }));

  const isDirty = edits.subject !== selected.subject || edits.body !== selected.body;

  const handleSave = () => {
    setTemplates((prev) =>
      prev.map((t) =>
        t.id === selectedId ? { ...t, subject: edits.subject, body: edits.body } : t
      )
    );
    setSavedId(selectedId);
    setTimeout(() => setSavedId(null), 2000);
    notify({ type: 'success', message: 'Template saved' });
  };

  const handleInsertVariable = (key: string) => {
    setEdits({ body: edits.body + `{{${key}}}` });
  };

  const previewVars = useMemo(() => {
    const map: Record<string, string> = {};
    selected.variables.forEach((v) => {
      if (v.key !== 'traineeName') {
        map[v.key] = v.placeholder.replace('e.g. ', '');
      }
    });
    return map;
  }, [selected]);

  const meta = CATEGORY_META[selected.category];
  // Warn before leaving while any template has edits that were not saved.
  const anyDirty = templates.some((t) => {
    const e = editMap[t.id];
    return !!e && (e.subject !== t.subject || e.body !== t.body);
  });
  useUnsavedChangesGuard(anyDirty);

  return (
    <AdminLayout
      eyebrow="Communication"
      title="Email Templates"
      subtitle={`${templates.length} templates`}
    >
      <Box className={classes.root}>
        {/* ── Sidebar ─────────────────────────────────────────────────── */}
        <Box component="aside" aria-label="Templates" className={cx(ui.card, classes.sidebar)}>
          <Stack spacing={2}>
            {templates.map((t) => {
              const m = CATEGORY_META[t.category];
              const hasEdits =
                editMap[t.id] &&
                (editMap[t.id].subject !== t.subject || editMap[t.id].body !== t.body);
              return (
                <Box
                  component="button"
                  type="button"
                  key={t.id}
                  aria-current={selectedId === t.id ? 'true' : undefined}
                  className={cx(classes.templateCard, {
                    [classes.templateCardActive]: selectedId === t.id,
                  })}
                  onClick={() => setSelectedId(t.id)}
                >
                  <Group position="apart" mb={6} noWrap>
                    <Text component="strong" size={15} weight={700} lineClamp={2}>
                      {t.name}
                    </Text>
                    {hasEdits && (
                      <Tooltip label="Unsaved changes">
                        <Box
                          aria-label="Unsaved changes"
                          sx={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            backgroundColor: 'var(--ui-signal)',
                            flexShrink: 0,
                          }}
                        />
                      </Tooltip>
                    )}
                  </Group>
                  <span className={ui.pill} data-tone={m.tone}>
                    {m.label}
                  </span>
                  <Text size={13} color="dimmed" mt={8} lineClamp={2}>
                    {t.description}
                  </Text>
                </Box>
              );
            })}
          </Stack>
        </Box>

        {/* ── Editor Pane ──────────────────────────────────────────────── */}
        <Box
          component="section"
          aria-labelledby="template-title"
          className={cx(ui.card, classes.editorPane)}
        >
          <div className={ui.cardHead}>
            <Box sx={{ minWidth: 0 }}>
              <h2 id="template-title" className={ui.cardTitle}>
                {selected.name}
              </h2>
              <Group spacing={8} mt={6}>
                <span className={ui.pill} data-tone={meta.tone}>
                  {meta.label}
                </span>
                <Text size={14.5} color="dimmed">
                  {selected.description}
                </Text>
              </Group>
            </Box>
            <Group spacing="xs">
              {isDirty && (
                <Button
                  size="sm"
                  variant="default"
                  leftIcon={
                    savedId === selectedId ? (
                      <IconCheck size={14} />
                    ) : (
                      <IconDeviceFloppy size={14} />
                    )
                  }
                  onClick={handleSave}
                  color={savedId === selectedId ? 'green' : 'blue'}
                >
                  {savedId === selectedId ? 'Saved!' : 'Save Changes'}
                </Button>
              )}
              <Button size="sm" onClick={() => setSendModalOpen(true)}>
                Use Template
              </Button>
            </Group>
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onTabChange={setActiveTab}>
            <Tabs.List mb={20}>
              <Tabs.Tab value="edit">Edit</Tabs.Tab>
              <Tabs.Tab value="preview">Preview</Tabs.Tab>
            </Tabs.List>

            {/* ── Edit Tab ────────────────────────────────────────── */}
            <Tabs.Panel value="edit">
              <Box className={classes.card}>
                <label htmlFor="template-subject" className={classes.fieldLabel}>
                  Subject line
                </label>
                <TextInput
                  id="template-subject"
                  value={edits.subject}
                  onChange={(e) => setEdits({ subject: e.currentTarget.value })}
                  placeholder="Email subject..."
                  size="md"
                  styles={{ input: { paddingLeft: 20, fontSize: 15 } }}
                />
              </Box>

              <Box className={classes.card}>
                <Group position="apart" mb={8}>
                  <label
                    htmlFor="template-body"
                    className={classes.fieldLabel}
                    style={{ margin: 0 }}
                  >
                    Email body
                  </label>
                  <Text size="xs" color="dimmed">
                    {edits.body.length} chars
                  </Text>
                </Group>
                <Textarea
                  id="template-body"
                  value={edits.body}
                  onChange={(e) => setEdits({ body: e.currentTarget.value })}
                  styles={{
                    input: {
                      height: 232,
                      padding: '16px 18px',
                      fontSize: 15,
                      lineHeight: 1.5,
                      resize: 'vertical',
                    },
                  }}
                />
              </Box>

              <Box>
                <span className={classes.fieldLabel}>Available variables</span>
                <Text size={13} color="dimmed" mb="sm">
                  Click a variable to insert it at the end of the email body.
                </Text>
                <Group spacing="xs">
                  {selected.variables.map((v) => (
                    <Tooltip key={v.key} label={v.label} withArrow position="top">
                      <Box
                        component="button"
                        type="button"
                        className={classes.variableChip}
                        onClick={() => handleInsertVariable(v.key)}
                      >
                        {`{{${v.key}}}`}
                        {v.required && (
                          <Text component="span" color="red" size="xs" sx={{ lineHeight: 1 }}>
                            *
                          </Text>
                        )}
                      </Box>
                    </Tooltip>
                  ))}
                </Group>
                <SimpleGrid
                  cols={2}
                  spacing={6}
                  verticalSpacing={6}
                  mt="sm"
                  breakpoints={[{ maxWidth: 'sm', cols: 1 }]}
                >
                  {selected.variables.map((v) => (
                    <Text key={v.key} size={13} color="dimmed">
                      <span className={classes.code}>{`{{${v.key}}}`}</span> {v.label}
                      {v.required ? ' (required)' : ''}
                    </Text>
                  ))}
                </SimpleGrid>
              </Box>
            </Tabs.Panel>

            {/* ── Preview Tab ─────────────────────────────────────── */}
            <Tabs.Panel value="preview">
              <Group spacing={6} mb="sm" position="right">
                <Box
                  sx={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#0e9f6e' }}
                />
                <Text size="xs" color="dimmed">
                  Filled
                </Text>
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    backgroundColor: '#b26a00',
                    marginLeft: 8,
                  }}
                />
                <Text size="xs" color="dimmed">
                  Unfilled
                </Text>
              </Group>
              <Box className={classes.previewBox}>
                <Box className={classes.previewHead}>
                  <Text size={13} color="dimmed">
                    Subject
                  </Text>
                  <Text weight={700}>{highlightVarsForPreview(edits.subject, previewVars)}</Text>
                </Box>
                <Box className={classes.previewBody}>
                  <Text size="lg" weight={700} mb="md" sx={{ color: 'var(--ui-primary)' }}>
                    {selected.name === 'Welcome / Account Created'
                      ? 'Welcome!'
                      : selected.name === 'Enrollment Confirmation'
                      ? "You're Enrolled!"
                      : selected.name === 'Issue Acknowledged'
                      ? 'We Received Your Message'
                      : 'Announcement'}
                  </Text>
                  <div style={{ whiteSpace: 'pre-wrap' }}>
                    {highlightVarsForPreview(edits.body, previewVars)}
                  </div>
                  <Box
                    sx={{
                      borderTop: '1px solid var(--ui-border)',
                      marginTop: 24,
                      paddingTop: 16,
                      color: 'var(--ui-muted)',
                      fontSize: 12.5,
                    }}
                  >
                    This email was sent from the LMS Platform. Please do not reply to this email.
                  </Box>
                </Box>
              </Box>
            </Tabs.Panel>
          </Tabs>
        </Box>
      </Box>
      {/* ── Send Modal ──────────────────────────────────────────────────── */}
      <SendModal
        template={{ ...selected, subject: edits.subject, body: edits.body }}
        opened={sendModalOpen}
        onClose={() => setSendModalOpen(false)}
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
