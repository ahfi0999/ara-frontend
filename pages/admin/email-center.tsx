import { useState, useMemo } from 'react';
import { withPageAuthRequired } from '../../lib/page-auth';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import {
  ActionIcon,
  Alert,
  Avatar,
  Box,
  Button,
  CloseButton,
  Divider,
  Group,
  Center,
  PasswordInput,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
  Tooltip,
  Badge,
  rem,
  createStyles,
  ThemeIcon,
} from '@mantine/core';
import {
  IconBrandGoogle,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconInfoCircle,
  IconLock,
  IconMail,
  IconMinus,
  IconMailOpened,
  IconPaperclip,
  IconPencil,
  IconSearch,
  IconSend,
  IconStar,
  IconStarFilled,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import usePersistentState from '../../lib/use-persistent-state';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import ModuleLoading from '../../components/ui/ModuleLoading';
import { LoadingState } from '../../components/ui/Patterns';

// ─── Types ──────────────────────────────────────────────────────────────────

type Folder = 'inbox' | 'sent' | 'drafts' | 'trash' | 'starred';

type EmailAccount = { id: number; label: string; email: string; isDefault: boolean };

type EmailSummary = {
  uid: number;
  subject: string;
  from: string;
  fromEmail: string;
  to: string;
  toEmail: string;
  date: string;
  preview: string;
  read: boolean;
  starred: boolean;
  hasAttachment: boolean;
  folder: string;
};

type EmailDetail = EmailSummary & { body: string; htmlBody: string | null };

// ─── Styles ──────────────────────────────────────────────────────────────────

// Three panes as in the design: mailbox menu, message list, open message.
const useStyles = createStyles(() => ({
  root: {
    display: 'grid',
    gridTemplateColumns: `${rem(240)} minmax(${rem(300)}, ${rem(380)}) minmax(0, 1fr)`,
    gap: rem(20),
    alignItems: 'start',
    '@media (max-width: 1180px)': { gridTemplateColumns: '1fr' },
  },
  card: {
    minWidth: 0,
    backgroundColor: 'var(--ui-surface)',
    border: '1px solid var(--ui-border)',
    borderRadius: 'var(--ui-radius-card)',
    boxShadow: 'var(--ui-shadow-card)',
  },

  // Left sidebar
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    padding: rem(10),
    position: 'sticky' as const,
    top: rem(96),
    '@media (max-width: 1180px)': { position: 'static' as const },
  },
  composeBtn: {
    marginBottom: rem(12),
    height: rem(46),
    fontWeight: 700,
    fontSize: 14.5,
  },
  folderBtn: {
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
  folderBtnActive: {
    backgroundColor: 'var(--ui-primary-soft)',
    color: 'var(--ui-primary)',
    '&:hover': { backgroundColor: 'var(--ui-primary-soft)' },
  },
  countPill: {
    minWidth: rem(22),
    height: rem(20),
    padding: `0 ${rem(7)}`,
    borderRadius: 999,
    display: 'grid',
    placeItems: 'center',
    background: 'var(--ui-primary)',
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: 700,
  },

  // Middle pane
  listPane: {
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  listHeader: {
    padding: `${rem(14)} ${rem(14)} ${rem(4)}`,
    display: 'flex',
    alignItems: 'center',
    gap: rem(8),
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: rem(46),
    padding: `0 ${rem(16)}`,
    display: 'flex',
    alignItems: 'center',
    gap: rem(10),
    border: '1px solid var(--ui-border)',
    borderRadius: 999,
    backgroundColor: 'var(--ui-surface)',
    color: 'var(--ui-muted)',
    transition: 'border-color 200ms ease, box-shadow 200ms ease',
    '&:focus-within': {
      borderColor: 'var(--ui-primary)',
      boxShadow: '0 0 0 4px var(--ui-primary-soft)',
    },
    '& input': {
      border: 'none',
      outline: 'none',
      background: 'transparent',
      flex: 1,
      minWidth: 0,
      font: 'inherit',
      fontSize: 14.5,
      color: 'var(--ui-text)',
    },
  },
  accountPill: {
    height: rem(46),
    margin: `0 0 ${rem(10)}`,
    padding: `0 ${rem(18)}`,
    display: 'flex',
    alignItems: 'center',
    border: '1px solid var(--ui-border)',
    borderRadius: 999,
    fontSize: 14.5,
    color: 'var(--ui-text-2)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  },
  roundIcon: {
    width: rem(40),
    height: rem(40),
    minWidth: rem(40),
    border: '1px solid var(--ui-border)',
    borderRadius: '50%',
    backgroundColor: 'var(--ui-surface)',
    color: 'var(--ui-text-2)',
    '&:hover': { borderColor: 'var(--ui-primary)', color: 'var(--ui-primary)' },
  },
  folderTitle: {
    padding: `${rem(10)} ${rem(18)} 0`,
  },
  listFoot: {
    padding: `${rem(4)} ${rem(18)} ${rem(16)}`,
    fontSize: 13,
    color: 'var(--ui-muted)',
  },

  // Message row
  emailCard: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: rem(12),
    padding: rem(14),
    borderRadius: rem(14),
    cursor: 'pointer',
    transition: 'background-color 150ms ease',
    '&:hover': { backgroundColor: 'var(--ui-canvas)' },
  },
  emailCardUnread: {},
  emailCardSelected: {
    backgroundColor: 'var(--ui-primary-soft)',
    '&:hover': { backgroundColor: 'var(--ui-primary-soft)' },
  },
  unreadDot: {
    display: 'inline-block',
    width: 8,
    height: 8,
    borderRadius: '50%',
    backgroundColor: 'var(--ui-signal)',
    marginRight: 7,
    verticalAlign: 'middle',
  },

  // Right detail pane
  detailPane: {
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  detailHeader: {
    padding: `${rem(24)} ${rem(28)} ${rem(14)}`,
  },
  detailBody: {
    padding: `0 ${rem(28)} ${rem(28)}`,
  },
  placeholder: {
    padding: `${rem(64)} ${rem(28)}`,
    '@media (max-width: 1180px)': { display: 'none' },
  },

  // Compose window
  composeWindow: {
    position: 'fixed' as const,
    bottom: 0,
    right: rem(24),
    width: `min(${rem(520)}, calc(100vw - 24px))`,
    backgroundColor: 'var(--ui-surface)',
    borderRadius: `${rem(18)} ${rem(18)} 0 0`,
    boxShadow: '0 -10px 50px rgba(1, 26, 110, 0.22)',
    zIndex: 1000,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    animation: 'compose-rise 350ms var(--ui-ease-out)',
    '@keyframes compose-rise': { from: { transform: 'translateY(100%)' } },
    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
  },
  composeHeader: {
    background: 'var(--ui-primary)',
    color: 'white',
    padding: `${rem(16)} ${rem(16)} ${rem(16)} ${rem(18)}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    cursor: 'pointer',
    userSelect: 'none' as const,
    flexShrink: 0,
  },
  composeField: {
    borderBottom: '1px solid var(--ui-border)',
    padding: `${rem(8)} ${rem(18)}`,
    display: 'flex',
    alignItems: 'center',
    gap: rem(8),
    flexShrink: 0,
  },
  composeFooter: {
    padding: `${rem(12)} ${rem(16)}`,
    display: 'flex',
    alignItems: 'center',
    gap: rem(8),
    borderTop: '1px solid var(--ui-border)',
    flexShrink: 0,
  },
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString())
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const diff = (now.getTime() - date.getTime()) / 86400000;
  if (diff < 7) return date.toLocaleDateString([], { weekday: 'short' });
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getInitials(name: string) {
  return (name || '?')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

// Initials circles in the brand palette: navy, red, or soft navy.
const AVATAR_TONES = [
  { background: '#011a6e', color: '#ffffff' },
  { background: '#ff3347', color: '#ffffff' },
  { background: '#eef1fb', color: '#011a6e' },
];
function avatarTone(name: string) {
  return AVATAR_TONES[(name || '').charCodeAt(0) % AVATAR_TONES.length];
}

// ─── Connect Screen ───────────────────────────────────────────────────────────

function ConnectScreen({ onConnected }: { onConnected: () => void }) {
  const [label, setLabel] = useState('Support');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function connect() {
    if (!label || !email || !password) {
      notify({ type: 'error', message: 'Please fill in all fields.' });
      return;
    }
    setLoading(true);
    try {
      await http.post('/api/email-accounts', {
        label,
        email,
        appPassword: password,
        isDefault: true,
      });
      notify({ type: 'success', message: 'Mailbox connected!' });
      onConnected();
    } catch {
      notify({ type: 'error', message: 'Failed to connect. Check your App Password.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Center sx={{ flex: 1 }} py="md">
      <Box
        sx={{
          backgroundColor: 'var(--ui-surface)',
          border: '1px solid var(--ui-border)',
          borderRadius: 'var(--ui-radius-card)',
          padding: '48px 40px',
          width: 460,
          maxWidth: '100%',
          boxShadow: 'var(--ui-shadow-card)',
          textAlign: 'center',
        }}
      >
        <ThemeIcon size={60} radius="xl" color="blue" variant="light" mx="auto" mb="md">
          <IconBrandGoogle size={28} />
        </ThemeIcon>
        <Text size="xl" weight={700} mb={4} sx={{ fontFamily: 'var(--ui-display)' }}>
          Connect your Gmail
        </Text>
        <Text size="sm" color="dimmed" mb="xl">
          Connect a Google Workspace mailbox to manage emails from the admin panel.
        </Text>
        <Stack spacing="sm">
          <TextInput
            label="Label"
            placeholder="Support"
            value={label}
            onChange={(e) => setLabel(e.currentTarget.value)}
          />
          <TextInput
            label="Email"
            placeholder="support@yourcompany.com"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          <PasswordInput
            label="App Password"
            description="Generate at myaccount.google.com/security → App Passwords"
            placeholder="xxxx xxxx xxxx xxxx"
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
          />
          <Alert icon={<IconInfoCircle size={14} />} color="blue" variant="light" mt={4}>
            <Text size="xs">
              Enable IMAP in Gmail: Settings → Forwarding and POP/IMAP → Enable IMAP
            </Text>
          </Alert>
          <Button
            fullWidth
            mt="sm"
            size="md"
            leftIcon={<IconLock size={16} />}
            loading={loading}
            onClick={connect}
          >
            Connect mailbox
          </Button>
        </Stack>
      </Box>
    </Center>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function EmailCenterPage() {
  const { classes, cx } = useStyles();
  const qc = useQueryClient();

  const [activeFolder, setActiveFolder] = usePersistentState<Folder>(
    'email-center:folder',
    'inbox'
  );
  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [activeAccountId, setActiveAccountId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = usePersistentState('email-center:search', '');
  const [page, setPage] = useState(1);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeMinimized, setComposeMinimized] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyBody, setReplyBody] = useState('');

  const {
    data: accounts = [],
    isLoading: accountsLoading,
    refetch: refetchAccounts,
  } = useQuery<EmailAccount[]>({
    queryKey: ['email-accounts'],
    queryFn: ({ signal }) => http.get('/api/email-accounts', { signal }).then((r) => r.data),
  });

  const currentAccountId =
    activeAccountId ?? accounts.find((a) => a.isDefault)?.id ?? accounts[0]?.id;

  const {
    data: listData,
    isLoading: listLoading,
    isError: listError,
    refetch: refetchList,
  } = useQuery<{ emails: EmailSummary[]; total: number }>({
    queryKey: ['emails', currentAccountId, activeFolder, page],
    queryFn: ({ signal }) =>
      http
        .get('/api/emails/list', {
          signal,
          params: { accountId: currentAccountId, folder: activeFolder, page },
        })
        .then((r) => r.data),
    enabled: !!currentAccountId,
    // Credential failures need administrator action, not repeated logins.
    retry: false,
    placeholderData: keepPreviousData,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const emails = listData?.emails ?? [];
  const total = listData?.total ?? 0;

  const { data: selectedEmail, isLoading: detailLoading } = useQuery<EmailDetail>({
    queryKey: ['email-detail', currentAccountId, activeFolder, selectedUid],
    queryFn: ({ signal }) =>
      http
        .get(`/api/emails/${selectedUid}`, {
          signal,
          params: { accountId: currentAccountId, folder: activeFolder },
        })
        .then((r) => r.data),
    enabled: !!selectedUid && !!currentAccountId,
    retry: false,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const flagMutation = useMutation({
    mutationFn: ({ uid, flags }: { uid: number; flags: object }) =>
      http.patch(`/api/emails/${uid}`, {
        ...flags,
        accountId: currentAccountId,
        folder: activeFolder,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['emails', currentAccountId, activeFolder] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (uid: number) =>
      http.delete(`/api/emails/${uid}`, {
        params: { accountId: currentAccountId, folder: activeFolder },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['emails', currentAccountId, activeFolder] });
      setSelectedUid(null);
      notify({ type: 'success', message: 'Moved to Trash' });
    },
  });

  const sendMutation = useMutation({
    mutationFn: (data: object) => http.post('/api/emails/send', data),
    onSuccess: () => {
      notify({ type: 'success', message: 'Email sent' });
      setComposeOpen(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      setReplyOpen(false);
      setReplyBody('');
    },
    onError: (err: any) =>
      notify({ type: 'error', message: err?.response?.data?.message ?? 'Failed to send email' }),
  });

  const visibleEmails = useMemo(() => {
    if (!searchQuery.trim()) return emails;
    const q = searchQuery.toLowerCase();
    return emails.filter(
      (e) => e.from.toLowerCase().includes(q) || e.subject.toLowerCase().includes(q)
    );
  }, [emails, searchQuery]);

  const unreadCount = emails.filter((e) => !e.read).length;

  function selectEmail(uid: number) {
    setSelectedUid(uid);
    setReplyOpen(false);
    setReplyBody('');
    qc.setQueryData(['emails', currentAccountId, activeFolder, page], (old: any) =>
      old
        ? {
            ...old,
            emails: old.emails.map((e: EmailSummary) => (e.uid === uid ? { ...e, read: true } : e)),
          }
        : old
    );
  }

  function toggleStar(uid: number, starred: boolean, ev: React.MouseEvent) {
    ev.stopPropagation();
    qc.setQueryData(['emails', currentAccountId, activeFolder, page], (old: any) =>
      old
        ? {
            ...old,
            emails: old.emails.map((e: EmailSummary) =>
              e.uid === uid ? { ...e, starred: !starred } : e
            ),
          }
        : old
    );
    flagMutation.mutate({ uid, flags: { starred: !starred } });
  }

  function handleSend() {
    if (!composeTo || !composeSubject || !composeBody) {
      notify({ type: 'error', message: 'Please fill in all fields' });
      return;
    }
    sendMutation.mutate({
      to: composeTo,
      subject: composeSubject,
      body: composeBody,
      accountId: currentAccountId,
    });
  }

  function handleReply() {
    if (!replyBody.trim() || !selectedEmail) return;
    sendMutation.mutate({
      to: selectedEmail.fromEmail,
      subject: `Re: ${selectedEmail.subject}`,
      body: replyBody,
      accountId: currentAccountId,
    });
  }

  // Text-only folder menu, as in the design.
  const folders: { id: Folder; label: string }[] = [
    { id: 'inbox', label: 'Inbox' },
    { id: 'starred', label: 'Starred' },
    { id: 'sent', label: 'Sent' },
    { id: 'drafts', label: 'Drafts' },
    { id: 'trash', label: 'Trash' },
  ];

  if (accountsLoading)
    return (
      <AdminLayout eyebrow="Communication" title="Email Center">
        <ModuleLoading name="email center" />
      </AdminLayout>
    );
  if (accounts.length === 0)
    return (
      <AdminLayout eyebrow="Communication" title="Email Center">
        <Box sx={{ display: 'flex' }}>
          <ConnectScreen onConnected={() => refetchAccounts()} />
        </Box>
      </AdminLayout>
    );

  return (
    <AdminLayout eyebrow="Communication" title="Email Center">
      <Box className={classes.root}>
        {/* ── Sidebar ──────────────────────────────────────────── */}
        <Box component="aside" aria-label="Mailbox" className={cx(classes.card, classes.sidebar)}>
          <Button
            className={classes.composeBtn}
            leftIcon={<IconPencil size={16} />}
            onClick={() => {
              setComposeOpen(true);
              setComposeMinimized(false);
            }}
            radius="xl"
            fullWidth
          >
            Compose
          </Button>

          {accounts.length > 1 && (
            <Box mb={10}>
              <Select
                value={String(currentAccountId)}
                onChange={(v) => {
                  setActiveAccountId(Number(v));
                  setSelectedUid(null);
                  setPage(1);
                }}
                aria-label="Mailbox account"
                radius="xl"
                rightSection={<IconChevronDown size={16} aria-hidden="true" />}
                styles={{ rightSection: { pointerEvents: 'none' } }}
                data={accounts.map((a) => ({ value: String(a.id), label: a.label }))}
              />
            </Box>
          )}
          {accounts.length === 1 && (
            <div className={classes.accountPill} title={accounts[0].email}>
              {accounts[0].email}
            </div>
          )}

          <Stack spacing={2}>
            {folders.map((f) => (
              <Box
                component="button"
                type="button"
                key={f.id}
                aria-current={activeFolder === f.id ? 'true' : undefined}
                className={cx(classes.folderBtn, {
                  [classes.folderBtnActive]: activeFolder === f.id,
                })}
                onClick={() => {
                  setActiveFolder(f.id);
                  setSelectedUid(null);
                  setPage(1);
                  setSearchQuery('');
                }}
              >
                <Text component="span" inherit sx={{ flex: 1 }}>
                  {f.label}
                </Text>
                {f.id === 'inbox' && unreadCount > 0 && (
                  <span className={classes.countPill}>{unreadCount}</span>
                )}
              </Box>
            ))}
          </Stack>
        </Box>

        {/* ── Email List ───────────────────────────────────────── */}
        <Box
          component="section"
          aria-label="Messages"
          className={cx(classes.card, classes.listPane)}
        >
          {/* Search header */}
          <Box className={classes.listHeader}>
            <Box className={classes.searchInput}>
              <IconSearch size={17} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search emails"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search emails..."
              />
              {searchQuery && (
                <ActionIcon
                  size="xs"
                  variant="transparent"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                >
                  <IconX size={12} />
                </ActionIcon>
              )}
            </Box>
            <Tooltip label="Refresh">
              <ActionIcon
                className={classes.roundIcon}
                aria-label="Refresh"
                onClick={() => refetchList()}
              >
                <RotateCw size={16} aria-hidden="true" />
              </ActionIcon>
            </Tooltip>
          </Box>

          {/* Folder title */}
          <Group spacing={8} className={classes.folderTitle}>
            <Text component="h2" m={0} weight={700} size="md" sx={{ textTransform: 'capitalize' }}>
              {activeFolder}
            </Text>
            {total > 0 && (
              <Badge size="sm" color="blue" variant="light" radius="xl">
                {total}
              </Badge>
            )}
          </Group>

          {/* Cards */}
          <Box sx={{ maxHeight: 'calc(100vh - 300px)', overflowY: 'auto' }}>
            <Stack spacing={2} p={10}>
              {listLoading ? (
                <LoadingState label="Loading messages" rows={4} />
              ) : listError ? (
                <Alert color="red" role="alert" title="Mailbox could not be loaded">
                  <Text size="sm">
                    Check the mailbox connection in Settings → Email Accounts, then try again.
                  </Text>
                  <Button mt="sm" size="xs" variant="light" onClick={() => refetchList()}>
                    Retry mailbox
                  </Button>
                </Alert>
              ) : visibleEmails.length === 0 ? (
                <Center py="xl">
                  <Stack align="center" spacing="xs">
                    <span className="ui-empty-icon" aria-hidden="true">
                      <IconMailOpened size={24} stroke={1.6} />
                    </span>
                    <Text weight={700}>No emails here</Text>
                  </Stack>
                </Center>
              ) : (
                visibleEmails.map((email) => (
                  <Box
                    key={email.uid}
                    className={cx(classes.emailCard, {
                      [classes.emailCardUnread]: !email.read,
                      [classes.emailCardSelected]: selectedUid === email.uid,
                    })}
                    onClick={() => selectEmail(email.uid)}
                  >
                    <Avatar
                      size={40}
                      radius="xl"
                      styles={{ placeholder: avatarTone(email.from) }}
                      sx={{ flexShrink: 0 }}
                    >
                      <Text size="sm" weight={700} color="inherit">
                        {getInitials(email.from || email.fromEmail)}
                      </Text>
                    </Avatar>

                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Group position="apart" mb={2} noWrap>
                        <Text size={14.5} weight={700} truncate sx={{ color: 'var(--ui-text)' }}>
                          {!email.read && (
                            <span className={classes.unreadDot} aria-label="Unread" />
                          )}
                          {email.from || email.fromEmail}
                        </Text>
                        <Text size="xs" color="dimmed" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                          {formatDate(email.date)}
                        </Text>
                      </Group>
                      <Group position="apart" noWrap>
                        <Text
                          size={13.5}
                          weight={email.read ? 400 : 600}
                          truncate
                          sx={{ color: 'var(--ui-text-2)' }}
                        >
                          {email.subject}
                        </Text>
                        <Group spacing={4} sx={{ flexShrink: 0 }}>
                          {email.hasAttachment && <IconPaperclip size={13} color="#9ca3af" />}
                          <ActionIcon
                            size="xs"
                            variant="transparent"
                            onClick={(e: React.MouseEvent) =>
                              toggleStar(email.uid, email.starred, e)
                            }
                            sx={{
                              color: email.starred ? '#f59e0b' : '#d1d5db',
                              '&:hover': { color: '#f59e0b' },
                            }}
                          >
                            {email.starred ? <IconStarFilled size={14} /> : <IconStar size={14} />}
                          </ActionIcon>
                        </Group>
                      </Group>
                    </Box>
                  </Box>
                ))
              )}
            </Stack>
          </Box>

          {/* Pagination */}
          {total > 50 && (
            <Group spacing={4} className={classes.listFoot}>
              <Text size="xs" color="dimmed" mr="auto">
                {(page - 1) * 50 + 1}–{Math.min(page * 50, total)} of {total}
              </Text>
              <ActionIcon
                size="sm"
                variant="subtle"
                color="blue"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <IconChevronLeft size={16} />
              </ActionIcon>
              <ActionIcon
                size="sm"
                variant="subtle"
                color="blue"
                disabled={page * 50 >= total}
                onClick={() => setPage((p) => p + 1)}
              >
                <IconChevronRight size={16} />
              </ActionIcon>
            </Group>
          )}
        </Box>

        {/* ── Detail Pane ──────────────────────────────────────── */}
        {!selectedUid && (
          <Box className={cx(classes.card, classes.placeholder)}>
            <Stack align="center" spacing="xs">
              <span className="ui-empty-icon" aria-hidden="true">
                <IconMail size={24} stroke={1.6} />
              </span>
              <Text weight={700}>Select a message to read it</Text>
              <Text size="sm" color="dimmed" align="center">
                Messages open here, with a reply box underneath.
              </Text>
            </Stack>
          </Box>
        )}
        {selectedUid && (
          <Box
            component="article"
            aria-label="Message"
            className={cx(classes.card, classes.detailPane)}
          >
            <Box className={classes.detailHeader}>
              <Group position="apart" mb={selectedEmail ? 'sm' : 0}>
                <Group spacing={6}>
                  <Tooltip label="Back">
                    <ActionIcon
                      className={classes.roundIcon}
                      aria-label="Back"
                      onClick={() => setSelectedUid(null)}
                    >
                      <IconChevronLeft size={18} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label="Delete">
                    <ActionIcon
                      className={classes.roundIcon}
                      aria-label="Delete"
                      onClick={() => selectedUid && deleteMutation.mutate(selectedUid)}
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label="Mark unread">
                    <ActionIcon
                      className={classes.roundIcon}
                      aria-label="Mark unread"
                      onClick={() =>
                        selectedUid &&
                        flagMutation.mutate({ uid: selectedUid, flags: { read: false } })
                      }
                    >
                      <IconMailOpened size={16} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
                {selectedEmail && (
                  <Text size="xs" color="dimmed">
                    {formatDate(selectedEmail.date)}
                  </Text>
                )}
              </Group>
              {selectedEmail && (
                <Text
                  component="h2"
                  m={0}
                  size={22}
                  weight={700}
                  sx={{ color: 'var(--ui-text)' }}
                  lineClamp={2}
                >
                  {selectedEmail.subject}
                </Text>
              )}
            </Box>

            {detailLoading || !selectedEmail ? (
              <LoadingState label="Loading message" rows={3} />
            ) : (
              <Box className={classes.detailBody}>
                <Group mb="lg" align="flex-start" noWrap>
                  <Avatar
                    size={42}
                    radius="xl"
                    styles={{ placeholder: avatarTone(selectedEmail.from) }}
                    sx={{ flexShrink: 0 }}
                  >
                    <Text size="sm" weight={700} color="inherit">
                      {getInitials(selectedEmail.from || selectedEmail.fromEmail)}
                    </Text>
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Group spacing={6} mb={2}>
                      <Text size="sm" weight={700}>
                        {selectedEmail.from}
                      </Text>
                      <ActionIcon
                        size="xs"
                        variant="transparent"
                        sx={{ color: selectedEmail.starred ? '#f59e0b' : '#d1d5db' }}
                        onClick={(e: React.MouseEvent) =>
                          toggleStar(selectedEmail.uid, selectedEmail.starred, e)
                        }
                      >
                        {selectedEmail.starred ? (
                          <IconStarFilled size={14} />
                        ) : (
                          <IconStar size={14} />
                        )}
                      </ActionIcon>
                    </Group>
                    <Text size="xs" color="dimmed">
                      {selectedEmail.fromEmail}
                    </Text>
                    <Text size="xs" color="dimmed">
                      to {selectedEmail.to || selectedEmail.toEmail}
                    </Text>
                  </Box>
                </Group>

                <Divider mb="md" />

                {selectedEmail.htmlBody ? (
                  <Box sx={{ fontSize: 14, lineHeight: 1.8, overflow: 'hidden' }}>
                    <iframe
                      srcDoc={selectedEmail.htmlBody}
                      sandbox="allow-same-origin allow-popups"
                      style={{ width: '100%', border: 'none', minHeight: 300 }}
                      onLoad={(e) => {
                        const iframe = e.currentTarget;
                        const h = iframe.contentDocument?.documentElement?.scrollHeight;
                        if (h) iframe.style.height = h + 'px';
                      }}
                    />
                  </Box>
                ) : (
                  <Text
                    size="sm"
                    sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.7, color: 'var(--ui-text-2)' }}
                  >
                    {selectedEmail.body}
                  </Text>
                )}

                <Box mt="xl">
                  {replyOpen ? (
                    <Box
                      sx={{
                        border: '1px solid var(--ui-border)',
                        borderRadius: 18,
                        overflow: 'hidden',
                      }}
                    >
                      <Box
                        sx={{
                          padding: '10px 16px',
                          backgroundColor: 'var(--ui-canvas)',
                          borderBottom: '1px solid var(--ui-border)',
                        }}
                      >
                        <Text size="xs" color="dimmed">
                          Reply to <strong>{selectedEmail.from}</strong>
                        </Text>
                      </Box>
                      <Textarea
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.currentTarget.value)}
                        placeholder="Write your reply..."
                        variant="unstyled"
                        minRows={5}
                        styles={{ input: { padding: '12px 14px', fontSize: 14 } }}
                      />
                      <Box
                        sx={{
                          padding: '12px 16px',
                          borderTop: '1px solid var(--ui-border)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <Button
                          size="sm"
                          radius="xl"
                          loading={sendMutation.isPending}
                          onClick={handleReply}
                          leftIcon={<IconSend size={14} />}
                        >
                          Send reply
                        </Button>
                        <CloseButton
                          size="lg"
                          radius="xl"
                          aria-label="Close reply"
                          onClick={() => setReplyOpen(false)}
                        />
                      </Box>
                    </Box>
                  ) : (
                    <Box
                      onClick={() => setReplyOpen(true)}
                      sx={{
                        border: '1px solid var(--ui-border)',
                        borderRadius: 18,
                        padding: '16px 18px',
                        minHeight: 90,
                        cursor: 'text',
                        '&:hover': {
                          borderColor: 'var(--ui-primary)',
                          boxShadow: '0 0 0 4px var(--ui-primary-soft)',
                        },
                        transition: 'border-color 200ms, box-shadow 200ms',
                      }}
                    >
                      <Group spacing={8}>
                        <Avatar size={28} radius="xl" styles={{ placeholder: avatarTone('Admin') }}>
                          <Text size="xs" weight={700} color="inherit">
                            A
                          </Text>
                        </Avatar>
                        <Text size="sm" color="dimmed">
                          Reply to {selectedEmail.from}...
                        </Text>
                      </Group>
                    </Box>
                  )}
                </Box>
              </Box>
            )}
          </Box>
        )}
      </Box>

      {/* ── Compose Window ───────────────────────────────────── */}
      {composeOpen && (
        <Box className={classes.composeWindow}>
          <Box className={classes.composeHeader} onClick={() => setComposeMinimized((m) => !m)}>
            <Text size={15} weight={700}>
              New Message
            </Text>
            <Group spacing={4}>
              <ActionIcon
                size="xs"
                variant="transparent"
                sx={{ color: 'white' }}
                onClick={(e: React.MouseEvent) => {
                  e.stopPropagation();
                  setComposeMinimized((m) => !m);
                }}
              >
                <IconMinus size={18} />
              </ActionIcon>
              <CloseButton
                size="sm"
                iconSize={14}
                sx={{ color: 'white', '&:hover': { backgroundColor: 'rgba(255,255,255,.2)' } }}
                onClick={(e) => {
                  e.stopPropagation();
                  setComposeOpen(false);
                }}
              />
            </Group>
          </Box>
          {!composeMinimized && (
            <>
              <Box className={classes.composeField}>
                <Text component="label" htmlFor="compose-to" size="sm" color="dimmed" w={60}>
                  To
                </Text>
                <input
                  id="compose-to"
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  style={{
                    border: 'none',
                    outline: 'none',
                    flex: 1,
                    fontSize: 14,
                    color: 'var(--ui-text)',
                    padding: '6px 0',
                    background: 'transparent',
                  }}
                />
              </Box>
              <Box className={classes.composeField}>
                <Text component="label" htmlFor="compose-subject" size="sm" color="dimmed" w={60}>
                  Subject
                </Text>
                <input
                  id="compose-subject"
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  style={{
                    border: 'none',
                    outline: 'none',
                    flex: 1,
                    fontSize: 14,
                    color: 'var(--ui-text)',
                    padding: '6px 0',
                    background: 'transparent',
                  }}
                />
              </Box>
              <Box sx={{ flex: 1, padding: '12px 16px' }}>
                <textarea
                  aria-label="Message body"
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  style={{
                    width: '100%',
                    height: 200,
                    border: 'none',
                    outline: 'none',
                    resize: 'none',
                    fontSize: 14,
                    fontFamily: 'inherit',
                    color: 'var(--ui-text)',
                    lineHeight: 1.7,
                    background: 'transparent',
                  }}
                />
              </Box>
              <Box className={classes.composeFooter}>
                <Button size="sm" radius="xl" loading={sendMutation.isPending} onClick={handleSend}>
                  Send
                </Button>
                <Box sx={{ flex: 1 }} />
                <Tooltip label="Discard">
                  <ActionIcon
                    variant="default"
                    radius="xl"
                    size={40}
                    sx={{ color: '#c2132a' }}
                    aria-label="Discard"
                    onClick={() => setComposeOpen(false)}
                  >
                    <IconTrash size={16} />
                  </ActionIcon>
                </Tooltip>
              </Box>
            </>
          )}
        </Box>
      )}
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context: any) => {
    try {
      await checkAuthorizationForPage(context, 'admin:dashboards');
    } catch {
      return { redirect: { destination: '/dashboard', permanent: false } };
    }
    return { props: {} };
  },
});
