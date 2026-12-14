import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Center,
  PasswordInput,
  Select,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import {
  IconArrowBackUp,
  IconArrowLeft,
  IconBrandGoogle,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconFileText,
  IconInbox,
  IconInfoCircle,
  IconLock,
  IconMail,
  IconMailOff,
  IconMailOpened,
  IconMinus,
  IconPaperclip,
  IconPencil,
  IconRefresh,
  IconSearch,
  IconSend,
  IconStar,
  IconStarFilled,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { withPageAuthRequired } from '../../lib/page-auth';
import AdminLayout from '../../layouts/admin-layout';
import usePersistentState from '../../lib/use-persistent-state';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import css from '../../styles/email-center.module.css';

// ─── Types ──────────────────────────────────────────────────────────────────

type Folder = 'inbox' | 'starred' | 'sent' | 'drafts' | 'trash';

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
  /** Size in bytes, when the server reports it. */
  size?: number | null;
};

type EmailDetail = EmailSummary & { body: string; htmlBody: string | null };

type MailList = {
  emails: EmailSummary[];
  total: number;
  /** Unread messages in the whole folder (inbox only). */
  unread: number | null;
  accountId: number;
  folder: Folder;
};

type Flags = { read?: boolean; starred?: boolean };

const PAGE_SIZE = 50;
/** Messages fetched ahead of time after the list loads, a few at a time, so they open instantly. */
const AHEAD_FIRST = 15;
const AHEAD_BATCH = 5;
const READ_AHEAD = 4;
/** Larger messages are not fetched ahead (the server would leave them out); they load when opened. */
const AHEAD_MAX_BYTES = 500_000;
/** How long a request the admin is waiting for gives a running read-ahead batch to finish. */
const AHEAD_WAIT_MS = 2000;
/** How long an opened message waits for the read-ahead batch that is already fetching it. */
const BATCH_WAIT_MS = 6000;

const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });

type Ahead = { account: number; box: Folder; uid: number };
const aheadKey = (a: Ahead) => `${a.account}:${a.box}:${a.uid}`;

const FOLDERS: { id: Folder; label: string; icon: typeof IconInbox }[] = [
  { id: 'inbox', label: 'Inbox', icon: IconInbox },
  { id: 'starred', label: 'Starred', icon: IconStar },
  { id: 'sent', label: 'Sent', icon: IconSend },
  { id: 'drafts', label: 'Drafts', icon: IconFileText },
  { id: 'trash', label: 'Trash', icon: IconTrash },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

function formatListDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  if ((now.getTime() - date.getTime()) / 86400000 < 6) {
    return date.toLocaleDateString([], { weekday: 'short' });
  }
  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString([], { day: 'numeric', month: 'short' });
  }
  return date.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatFullDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function initials(name: string) {
  const words = name
    .replace(/["'()<>]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return '?';
  const first = Array.from(words[0])[0] ?? '';
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] ?? '' : '';
  return (first + last).toUpperCase();
}

const senderName = (email: EmailSummary) => email.from || email.fromEmail || 'Unknown sender';

function errorMessage(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data
    ?.message;
  return typeof message === 'string' && message ? message : fallback;
}

const plural = (count: number, word: string) =>
  `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;

// ─── Small pieces ────────────────────────────────────────────────────────────

function IconButton({
  label,
  tip,
  className,
  pressed,
  disabled,
  onClick,
  children,
}: {
  label: string;
  tip?: string;
  className?: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={tip ?? label} openDelay={350} withinPortal disabled={disabled}>
      <button
        type="button"
        className={cx(css.iconBtn, className)}
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={onClick}
      >
        {children}
      </button>
    </Tooltip>
  );
}

function SkeletonRow({ wide }: { wide: boolean }) {
  return (
    <div className={css.skeletonRow} aria-hidden="true">
      <span className={cx(css.bone, css.boneCircle)} />
      <span className={css.bone} style={{ width: wide ? '58%' : '44%' }} />
      <span className={css.bone} style={{ width: wide ? '86%' : '72%' }} />
    </div>
  );
}

// Head added to every HTML message: links open in a new tab, nothing leaks the page address,
// and images shrink to the reading column.
const FRAME_HEAD =
  '<base target="_blank"><meta name="referrer" content="no-referrer"><style>' +
  'html,body{margin:0;padding:0}' +
  'body{font:14.5px/1.6 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#3d4257;overflow-wrap:anywhere}' +
  'img{max-width:100%;height:auto}</style>';

/** Sandboxed HTML message (no scripts) that grows to fit its content. */
function HtmlBody({ html, title }: { html: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const observer = useRef<ResizeObserver>();
  const [height, setHeight] = useState(160);

  useEffect(() => () => observer.current?.disconnect(), []);

  function fit() {
    const doc = frame.current?.contentDocument;
    if (!doc?.documentElement) return;
    const measure = () => setHeight(Math.max(120, Math.ceil(doc.documentElement.scrollHeight)));
    measure();
    observer.current?.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      observer.current = new ResizeObserver(measure);
      observer.current.observe(doc.documentElement);
      if (doc.body) observer.current.observe(doc.body);
    }
  }

  return (
    <iframe
      ref={frame}
      title={title}
      className={css.htmlFrame}
      style={{ height }}
      srcDoc={FRAME_HEAD + html}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      onLoad={fit}
    />
  );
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
        <Text size="xl" weight={700} mb={4}>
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
  const qc = useQueryClient();

  const [storedFolder, setStoredFolder] = usePersistentState<Folder>(
    'email-center:folder',
    'inbox'
  );
  const folder: Folder = FOLDERS.some((f) => f.id === storedFolder) ? storedFolder : 'inbox';
  const folderLabel = FOLDERS.find((f) => f.id === folder)?.label ?? 'Inbox';
  const [accountChoice, setAccountChoice] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [inboxUnread, setInboxUnread] = useState<number | null>(null);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyBody, setReplyBody] = useState('');
  const [compose, setCompose] = useState({ open: false, minimized: false });
  const [draft, setDraft] = useState({ to: '', subject: '', body: '' });
  const [sending, setSending] = useState<'compose' | 'reply' | null>(null);

  const workspaceRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLUListElement>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);
  const hoverTimer = useRef<number>();

  // Gmail requests go out one at a time so they reuse the connection the server keeps open.
  // Two at once would make the server sign in to Gmail again, which takes about 4 seconds.
  const lane = useRef({
    /** Read-ahead batch on its way. */
    background: null as Promise<void> | null,
    /** Requests the admin is waiting for. */
    foreground: 0,
    queue: [] as Ahead[],
    /** Message → the batch fetching it. */
    loading: new Map<string, Promise<void>>(),
    /** Too large to fetch ahead; these load when opened. */
    skipped: new Set<string>(),
  });

  /** Start the next read-ahead batch when nothing else is using the connection. */
  const drain = useCallback(
    function drain() {
      const l = lane.current;
      if (l.background || l.foreground) return;
      l.queue = l.queue.filter(
        (a) =>
          !qc.getQueryData(['email-detail', a.account, a.box, a.uid]) &&
          !l.loading.has(aheadKey(a)) &&
          !l.skipped.has(aheadKey(a))
      );
      const first = l.queue[0];
      if (!first) return;
      const batch = l.queue
        .filter((a) => a.account === first.account && a.box === first.box)
        .slice(0, AHEAD_BATCH);
      l.queue = l.queue.filter((a) => !batch.includes(a));
      const job = http
        .get<{ emails: EmailDetail[] }>('/api/emails/preload', {
          params: {
            uids: batch.map((a) => a.uid).join(','),
            accountId: first.account,
            folder: first.box,
          },
        })
        .then(({ data }) => {
          const found = new Set<number>();
          data.emails.forEach((message) => {
            found.add(message.uid);
            qc.setQueryData(['email-detail', first.account, first.box, message.uid], message);
          });
          batch.filter((a) => !found.has(a.uid)).forEach((a) => l.skipped.add(aheadKey(a)));
        })
        .catch(() => {
          l.queue = [];
        })
        .finally(() => {
          l.background = null;
          batch.forEach((a) => l.loading.delete(aheadKey(a)));
          drain();
        });
      l.background = job;
      batch.forEach((a) => l.loading.set(aheadKey(a), job));
    },
    [qc]
  );

  /** Run a request the admin is waiting for, after any read-ahead batch already on its way. */
  const foreground = useCallback(
    async <T,>(task: () => Promise<T>): Promise<T> => {
      const l = lane.current;
      if (l.background) {
        await Promise.race([l.background, pause(AHEAD_WAIT_MS)]);
      }
      l.foreground += 1;
      try {
        return await task();
      } finally {
        l.foreground -= 1;
        drain();
      }
    },
    [drain]
  );

  // Search the whole mailbox on the server once typing pauses.
  useEffect(() => {
    const next = search.trim();
    if (next === query) return undefined;
    const timer = window.setTimeout(() => {
      setQuery(next);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search, query]);

  const accounts = useQuery<EmailAccount[]>({
    queryKey: ['email-accounts'],
    queryFn: ({ signal }) => http.get('/api/email-accounts', { signal }).then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });
  const accountList = accounts.data ?? [];
  const noAccounts = accounts.isSuccess && accountList.length === 0;

  // The list does not wait for the account list: the server opens the default mailbox.
  const accountKey = accountChoice ?? 'default';
  const listPrefix = ['emails', accountKey, folder];
  const list = useQuery<MailList>({
    queryKey: ['emails', accountKey, folder, page, query],
    queryFn: ({ signal }) =>
      foreground(() =>
        http
          .get('/api/emails/list', {
            signal,
            params: { accountId: accountChoice ?? undefined, folder, page, q: query || undefined },
          })
          .then((r) => r.data)
      ),
    enabled: !noAccounts,
    // Credential failures need administrator action, not repeated logins.
    retry: false,
    staleTime: 60 * 1000,
    refetchInterval: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
    // Keep the rows on screen while a new page or search loads, but not across folders.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === accountKey && previousQuery?.queryKey[2] === folder
        ? previous
        : undefined,
  });
  const rows = list.data?.emails ?? [];
  const total = list.data?.total ?? 0;
  const accountId =
    accountChoice ??
    list.data?.accountId ??
    accountList.find((a) => a.isDefault)?.id ??
    accountList[0]?.id ??
    null;

  useEffect(() => {
    if (list.data?.folder === 'inbox' && typeof list.data.unread === 'number') {
      setInboxUnread(list.data.unread);
    }
  }, [list.data]);

  /** Queue messages to fetch ahead of time (without marking them read), most wanted first. */
  const readAhead = useCallback(
    (emails: EmailSummary[]) => {
      if (accountId == null) return;
      const jobs = emails
        .filter((e) => (e.size ?? 0) <= AHEAD_MAX_BYTES)
        .map((e) => ({ account: accountId, box: folder, uid: e.uid }));
      if (!jobs.length) return;
      const keys = new Set(jobs.map(aheadKey));
      const rest = lane.current.queue.filter((a) => !keys.has(aheadKey(a)));
      lane.current.queue = [...jobs, ...rest].slice(0, 40);
      drain();
    },
    [accountId, folder, drain]
  );

  const isLoaded = (uid: number) =>
    !!qc.getQueryData(['email-detail', accountId, folder, uid]) ||
    lane.current.loading.has(`${accountId}:${folder}:${uid}`);

  useEffect(() => {
    if (!list.data || list.isPlaceholderData) return;
    readAhead(list.data.emails.slice(0, AHEAD_FIRST));
  }, [list.data, list.isPlaceholderData, readAhead]);

  const detail = useQuery<EmailDetail>({
    queryKey: ['email-detail', accountId, folder, selectedUid],
    queryFn: async ({ signal }) => {
      const uid = selectedUid as number;
      const key = ['email-detail', accountId, folder, uid];
      const batch = lane.current.loading.get(`${accountId}:${folder}:${uid}`);
      if (batch) {
        await Promise.race([batch, pause(BATCH_WAIT_MS)]);
        const hit = qc.getQueryData<EmailDetail>(key);
        if (hit) return hit;
      }
      return foreground(async () => {
        // It may have arrived with a read-ahead batch in the meantime.
        const hit = qc.getQueryData<EmailDetail>(key);
        if (hit) return hit;
        const { data } = await http.get<EmailDetail>(`/api/emails/${uid}`, {
          signal,
          params: { accountId, folder },
        });
        return data;
      });
    },
    enabled: selectedUid != null && accountId != null,
    retry: false,
    // A message's content never changes; its flags are read from the list.
    staleTime: Infinity,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const selected =
    selectedUid == null
      ? null
      : rows.find((e) => e.uid === selectedUid) ??
        (detail.data?.uid === selectedUid ? detail.data : null);
  const message = detail.data && detail.data.uid === selectedUid ? detail.data : null;
  const replyTo =
    message && (folder === 'sent' || folder === 'drafts')
      ? { name: message.to || message.toEmail, email: message.toEmail }
      : message
      ? { name: senderName(message), email: message.fromEmail }
      : null;

  // The workspace fills the window below the page title; each column scrolls on its own.
  useIsoLayoutEffect(() => {
    const el = workspaceRef.current;
    if (!el) return undefined;
    const measure = () =>
      el.style.setProperty(
        '--mail-top',
        `${Math.round(el.getBoundingClientRect().top + window.scrollY)}px`
      );
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => window.removeEventListener('resize', measure);
  }, [noAccounts]);

  // Once a message is showing, fetch the next few below it.
  const openUid = message?.uid;
  useEffect(() => {
    if (openUid == null) return;
    const index = rows.findIndex((e) => e.uid === openUid);
    if (index >= 0) readAhead(rows.slice(index + 1, index + 1 + READ_AHEAD));
    // Only when a different message opens, not on every list update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openUid]);

  useEffect(() => {
    if (replyOpen) {
      replyRef.current?.focus();
      replyRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    }
  }, [replyOpen]);

  // ─── Changes, shown at once and undone if the server refuses ──────────────

  function closeMessage() {
    setSelectedUid(null);
    setReplyOpen(false);
    setReplyBody('');
  }

  function patchRows(email: EmailSummary, change: Flags) {
    const unreadDelta =
      change.read === undefined || change.read === email.read ? 0 : change.read ? -1 : 1;
    qc.setQueriesData<MailList>({ queryKey: listPrefix }, (old) =>
      old
        ? {
            ...old,
            unread:
              typeof old.unread === 'number' ? Math.max(0, old.unread + unreadDelta) : old.unread,
            emails: old.emails.map((e) => (e.uid === email.uid ? { ...e, ...change } : e)),
          }
        : old
    );
  }

  async function setFlags(email: EmailSummary, change: Flags) {
    const before: Flags = {};
    if (change.read !== undefined) before.read = email.read;
    if (change.starred !== undefined) before.starred = email.starred;
    patchRows(email, change);
    try {
      await http.patch(`/api/emails/${email.uid}`, change, {
        params: { accountId: accountId ?? undefined, folder },
      });
    } catch (error) {
      patchRows({ ...email, ...change }, before);
      notify({
        type: 'error',
        message: errorMessage(error, 'The message could not be updated. Please try again.'),
      });
    }
  }

  function focusRow(uid: number | undefined) {
    if (uid == null) return;
    window.requestAnimationFrame(() =>
      rowsRef.current?.querySelector<HTMLButtonElement>(`[data-uid="${uid}"]`)?.focus()
    );
  }

  async function moveToTrash(email: EmailSummary) {
    const index = rows.findIndex((e) => e.uid === email.uid);
    const next = rows[index + 1] ?? rows[index - 1];
    const snapshot = qc.getQueriesData<MailList>({ queryKey: listPrefix });
    qc.setQueriesData<MailList>({ queryKey: listPrefix }, (old) => {
      if (!old || !old.emails.some((e) => e.uid === email.uid)) return old;
      return {
        ...old,
        total: Math.max(0, old.total - 1),
        unread:
          !email.read && typeof old.unread === 'number' ? Math.max(0, old.unread - 1) : old.unread,
        emails: old.emails.filter((e) => e.uid !== email.uid),
      };
    });
    if (selectedUid === email.uid) closeMessage();
    focusRow(next?.uid);
    try {
      await http.delete(`/api/emails/${email.uid}`, {
        params: { accountId: accountId ?? undefined, folder },
      });
      qc.removeQueries({ queryKey: ['email-detail', accountId, folder, email.uid] });
      qc.invalidateQueries({ queryKey: ['emails', accountKey, 'trash'] });
      notify({ type: 'success', title: 'Moved to Trash', message: email.subject });
    } catch (error) {
      snapshot.forEach(([key, data]) => qc.setQueryData(key, data));
      notify({
        type: 'error',
        message: errorMessage(error, 'The message could not be moved to Trash.'),
      });
    }
  }

  // ─── Navigation ───────────────────────────────────────────────────────────

  function openMessage(email: EmailSummary) {
    if (email.uid !== selectedUid) {
      setReplyOpen(false);
      setReplyBody('');
    }
    setSelectedUid(email.uid);
    if (!email.read) {
      // Opening a message that is not loaded yet marks it read on the server by itself.
      if (isLoaded(email.uid)) setFlags(email, { read: true });
      else patchRows(email, { read: true });
    }
  }

  function markUnread(email: EmailSummary) {
    setFlags(email, { read: false });
    closeMessage();
    focusRow(email.uid);
  }

  function warm(index: number) {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(
      () => readAhead(rows.slice(index, index + READ_AHEAD)),
      150
    );
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const buttons = Array.from(
      rowsRef.current?.querySelectorAll<HTMLButtonElement>('[data-uid]') ?? []
    );
    const at = buttons.indexOf(event.currentTarget);
    const to =
      event.key === 'ArrowDown' ? Math.min(at + 1, buttons.length - 1) : Math.max(at - 1, 0);
    buttons[to]?.focus();
  }

  function switchFolder(next: Folder) {
    if (next === folder && !query && page === 1) {
      rowsRef.current?.scrollTo?.({ top: 0 });
      list.refetch();
      return;
    }
    lane.current.queue = [];
    setStoredFolder(next);
    setPage(1);
    setSearch('');
    setQuery('');
    closeMessage();
  }

  function switchAccount(id: number) {
    lane.current.queue = [];
    setAccountChoice(id);
    setInboxUnread(null);
    setPage(1);
    setSearch('');
    setQuery('');
    closeMessage();
  }

  function goToPage(next: number) {
    setPage(next);
    rowsRef.current?.scrollTo?.({ top: 0 });
  }

  function clearSearch() {
    setSearch('');
    setQuery('');
    setPage(1);
  }

  // ─── Sending ──────────────────────────────────────────────────────────────

  async function send(
    kind: 'compose' | 'reply',
    payload: { to: string; subject: string; body: string }
  ) {
    setSending(kind);
    try {
      await http.post('/api/emails/send', { ...payload, accountId: accountId ?? undefined });
      qc.invalidateQueries({ queryKey: ['emails', accountKey, 'sent'] });
      return true;
    } catch (error) {
      notify({ type: 'error', message: errorMessage(error, 'The email could not be sent.') });
      return false;
    } finally {
      setSending(null);
    }
  }

  async function sendCompose() {
    const to = draft.to.trim();
    if (!to || !draft.subject.trim() || !draft.body.trim()) {
      notify({ type: 'error', message: 'Add a recipient, a subject and a message.' });
      return;
    }
    if (await send('compose', { to, subject: draft.subject.trim(), body: draft.body })) {
      notify({ type: 'success', message: `Email sent to ${to}.` });
      setDraft({ to: '', subject: '', body: '' });
      setCompose({ open: false, minimized: false });
    }
  }

  async function sendReply() {
    if (!message || !replyTo || !replyBody.trim()) return;
    const subject = /^re:/i.test(message.subject) ? message.subject : `Re: ${message.subject}`;
    if (await send('reply', { to: replyTo.email, subject, body: replyBody })) {
      notify({ type: 'success', message: `Reply sent to ${replyTo.name}.` });
      setReplyOpen(false);
      setReplyBody('');
    }
  }

  // ─── Render ───────────────────────────────────────────────────────────────

  const composeButton = (
    <Button
      radius="xl"
      leftIcon={<IconPencil size={16} />}
      onClick={() => setCompose({ open: true, minimized: false })}
    >
      Compose
    </Button>
  );

  if (noAccounts) {
    return (
      <AdminLayout title="Email Center">
        <Box sx={{ display: 'flex' }}>
          <ConnectScreen onConnected={() => accounts.refetch()} />
        </Box>
      </AdminLayout>
    );
  }

  let meta = '';
  if (list.data) meta = query ? plural(total, 'result') : plural(total, 'message');
  if (list.isPlaceholderData) meta = query ? 'Searching…' : 'Loading…';
  if (list.isError && list.data) meta = 'Could not refresh';

  return (
    <AdminLayout title="Email Center" actionButton={composeButton}>
      <div
        ref={workspaceRef}
        className={css.workspace}
        data-open={selectedUid != null ? '' : undefined}
      >
        {/* ── Folders ─────────────────────────────────────────── */}
        <nav className={cx(css.rail, css.scroll)} aria-label="Mail folders">
          {accountList.length > 1 ? (
            <div className={css.accountSelect}>
              <Select
                size="sm"
                radius="xl"
                aria-label="Mailbox"
                value={accountId != null ? String(accountId) : null}
                data={accountList.map((a) => ({ value: String(a.id), label: a.label || a.email }))}
                onChange={(value) => value && switchAccount(Number(value))}
                rightSection={<IconChevronDown size={15} aria-hidden="true" />}
                styles={{ rightSection: { pointerEvents: 'none' } }}
                withinPortal
              />
            </div>
          ) : accountList[0] ? (
            <div className={css.account} title={accountList[0].email}>
              <IconMail size={16} aria-hidden="true" />
              <span>{accountList[0].email}</span>
            </div>
          ) : null}
          {FOLDERS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={css.folder}
              aria-current={id === folder ? 'page' : undefined}
              aria-label={
                id === 'inbox' && inboxUnread ? `${label}, ${inboxUnread} unread` : undefined
              }
              onClick={() => switchFolder(id)}
            >
              <Icon size={18} stroke={1.8} aria-hidden="true" />
              {label}
              {id === 'inbox' && inboxUnread ? (
                <span className={css.count}>{inboxUnread.toLocaleString()}</span>
              ) : null}
            </button>
          ))}
        </nav>

        {/* ── Message list ────────────────────────────────────── */}
        <section className={css.list} aria-label={`${folderLabel} messages`}>
          <div className={css.listHead}>
            <form
              role="search"
              className={css.search}
              onSubmit={(event) => {
                event.preventDefault();
                setQuery(search.trim());
                setPage(1);
              }}
            >
              <IconSearch size={17} aria-hidden="true" />
              <input
                type="search"
                value={search}
                placeholder={`Search ${folderLabel.toLowerCase()}`}
                aria-label={`Search ${folderLabel}`}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && search) {
                    event.preventDefault();
                    clearSearch();
                  }
                }}
              />
              {search && (
                <button
                  type="button"
                  className={cx(css.iconBtn, css.clear)}
                  aria-label="Clear search"
                  onClick={clearSearch}
                >
                  <IconX size={15} />
                </button>
              )}
            </form>
            <div className={css.titleRow}>
              <h2>{folderLabel}</h2>
              <span className={css.meta} aria-live="polite">
                {meta}
              </span>
              <IconButton
                label="Refresh"
                className={cx(css.push, list.isFetching && css.spinning)}
                onClick={() => list.refetch()}
              >
                <IconRefresh size={18} />
              </IconButton>
            </div>
          </div>

          {list.isLoading ? (
            <div className={css.rows} role="status" aria-label="Loading messages">
              {Array.from({ length: 9 }, (_, i) => (
                <SkeletonRow key={i} wide={i % 3 !== 1} />
              ))}
            </div>
          ) : list.isError && !list.data ? (
            <div className={css.notice} role="alert">
              <span className={css.noticeIcon} aria-hidden="true">
                <IconMailOff size={24} stroke={1.6} />
              </span>
              <strong>The mailbox could not be loaded</strong>
              <span>
                Check the mailbox connection in Settings → Email Accounts, then try again.
              </span>
              <Button mt={8} radius="xl" size="xs" variant="light" onClick={() => list.refetch()}>
                Try again
              </Button>
            </div>
          ) : rows.length === 0 ? (
            <div className={css.notice}>
              <span className={css.noticeIcon} aria-hidden="true">
                {query ? (
                  <IconSearch size={24} stroke={1.6} />
                ) : (
                  <IconMailOpened size={24} stroke={1.6} />
                )}
              </span>
              <strong>
                {query ? `Nothing in ${folderLabel} matches “${query}”` : `${folderLabel} is empty`}
              </strong>
              {query && (
                <Button mt={8} radius="xl" size="xs" variant="light" onClick={clearSearch}>
                  Clear search
                </Button>
              )}
            </div>
          ) : (
            <ul
              ref={rowsRef}
              className={cx(css.rows, css.scroll)}
              aria-busy={list.isPlaceholderData || undefined}
            >
              {rows.map((email, index) => {
                const name = senderName(email);
                return (
                  <li key={email.uid} className={css.item}>
                    <button
                      type="button"
                      className={css.row}
                      data-uid={email.uid}
                      data-unread={email.read ? undefined : ''}
                      aria-current={email.uid === selectedUid ? 'true' : undefined}
                      aria-label={`${email.read ? '' : 'Unread, '}${name}, ${
                        email.subject
                      }, ${formatListDate(email.date)}`}
                      onClick={() => openMessage(email)}
                      onKeyDown={moveFocus}
                      onMouseEnter={() => warm(index)}
                      onMouseLeave={() => window.clearTimeout(hoverTimer.current)}
                      onFocus={() => warm(index)}
                    >
                      <span className={css.avatar} aria-hidden="true">
                        {initials(name)}
                      </span>
                      <span className={css.sender}>
                        {!email.read && <span className={css.dot} aria-hidden="true" />}
                        <span>{name}</span>
                        {email.hasAttachment && (
                          <IconPaperclip
                            size={14}
                            className={css.clip}
                            aria-label="Has attachment"
                          />
                        )}
                      </span>
                      <time className={css.time} dateTime={email.date}>
                        {formatListDate(email.date)}
                      </time>
                      <span className={css.subject}>{email.subject}</span>
                    </button>
                    <button
                      type="button"
                      className={css.star}
                      aria-label={`Star message from ${name}`}
                      aria-pressed={email.starred}
                      onClick={() => setFlags(email, { starred: !email.starred })}
                    >
                      {email.starred ? <IconStarFilled size={16} /> : <IconStar size={16} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {total > PAGE_SIZE && (
            <div className={css.listFoot}>
              <span>
                {((page - 1) * PAGE_SIZE + 1).toLocaleString()}–
                {Math.min(page * PAGE_SIZE, total).toLocaleString()} of {total.toLocaleString()}
              </span>
              <IconButton
                label="Newer messages"
                className={css.push}
                disabled={page === 1}
                onClick={() => goToPage(page - 1)}
              >
                <IconChevronLeft size={18} />
              </IconButton>
              <IconButton
                label="Older messages"
                disabled={page * PAGE_SIZE >= total}
                onClick={() => goToPage(page + 1)}
              >
                <IconChevronRight size={18} />
              </IconButton>
            </div>
          )}
        </section>

        {/* ── Open message ────────────────────────────────────── */}
        <section className={css.reader} aria-label="Message">
          {selected ? (
            <>
              <div className={css.readerBar}>
                <IconButton label="Back to messages" className={css.backBtn} onClick={closeMessage}>
                  <IconArrowLeft size={19} />
                </IconButton>
                <IconButton label="Reply" disabled={!message} onClick={() => setReplyOpen(true)}>
                  <IconArrowBackUp size={19} />
                </IconButton>
                {folder !== 'trash' && (
                  <IconButton label="Move to Trash" onClick={() => moveToTrash(selected)}>
                    <IconTrash size={18} />
                  </IconButton>
                )}
                <IconButton label="Mark as unread" onClick={() => markUnread(selected)}>
                  <IconMail size={18} />
                </IconButton>
                <IconButton
                  label="Star"
                  tip={selected.starred ? 'Remove star' : 'Star'}
                  pressed={selected.starred}
                  className={selected.starred ? css.starred : undefined}
                  onClick={() => setFlags(selected, { starred: !selected.starred })}
                >
                  {selected.starred ? <IconStarFilled size={18} /> : <IconStar size={18} />}
                </IconButton>
                <time className={css.readerDate} dateTime={selected.date}>
                  {formatFullDate(selected.date)}
                </time>
              </div>
              <div className={cx(css.readerBody, css.scroll)}>
                <article className={css.message} key={selected.uid}>
                  <h2 className={css.subjectTitle}>{selected.subject}</h2>
                  <div className={css.from}>
                    <span className={css.avatar} aria-hidden="true">
                      {initials(senderName(selected))}
                    </span>
                    <div>
                      <div className={css.fromName}>{senderName(selected)}</div>
                      <div className={css.fromMeta}>
                        {selected.fromEmail}
                        {(selected.to || selected.toEmail) &&
                          ` · to ${selected.to || selected.toEmail}`}
                      </div>
                    </div>
                  </div>

                  {message ? (
                    message.htmlBody ? (
                      <HtmlBody html={message.htmlBody} title={`Message: ${message.subject}`} />
                    ) : (
                      <pre className={css.plainBody}>
                        {message.body || 'This message has no text.'}
                      </pre>
                    )
                  ) : detail.isError ? (
                    <div className={css.notice} role="alert">
                      <strong>This message could not be loaded</strong>
                      <span>{errorMessage(detail.error, 'Please try again.')}</span>
                      <Button
                        mt={8}
                        radius="xl"
                        size="xs"
                        variant="light"
                        onClick={() => detail.refetch()}
                      >
                        Try again
                      </Button>
                    </div>
                  ) : (
                    <div className={css.bodySkeleton} role="status" aria-label="Loading message">
                      {['94%', '88%', '97%', '62%', '0', '91%', '84%', '45%'].map((width, i) => (
                        <span key={i} className={css.bone} style={{ width }} />
                      ))}
                    </div>
                  )}

                  {message && replyTo && (
                    <div className={css.reply}>
                      {replyOpen ? (
                        <div className={css.replyBox}>
                          <div className={css.replyTo}>
                            Reply to <strong>{replyTo.name}</strong>
                          </div>
                          <textarea
                            ref={replyRef}
                            className={css.replyText}
                            value={replyBody}
                            placeholder="Write your reply"
                            aria-label={`Reply to ${replyTo.name}`}
                            onChange={(event) => setReplyBody(event.target.value)}
                          />
                          <div className={css.replyActions}>
                            <Button
                              radius="xl"
                              leftIcon={<IconSend size={15} />}
                              loading={sending === 'reply'}
                              disabled={!replyBody.trim()}
                              onClick={() => sendReply()}
                            >
                              Send reply
                            </Button>
                            <IconButton
                              label="Discard reply"
                              className={css.discard}
                              onClick={() => {
                                setReplyOpen(false);
                                setReplyBody('');
                              }}
                            >
                              <IconTrash size={18} />
                            </IconButton>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={css.replyPrompt}
                          onClick={() => setReplyOpen(true)}
                        >
                          <IconArrowBackUp size={18} aria-hidden="true" />
                          Reply to {replyTo.name}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              </div>
            </>
          ) : (
            <div className={cx(css.notice, css.readerEmpty)}>
              <span className={css.noticeIcon} aria-hidden="true">
                <IconMailOpened size={24} stroke={1.6} />
              </span>
              <strong>No message open</strong>
              <span>Choose a message to read it here.</span>
              <span className={css.keys}>
                <kbd>↑</kbd> <kbd>↓</kbd> move through the list
              </span>
            </div>
          )}
        </section>
      </div>

      {/* ── Compose window ─────────────────────────────────────── */}
      {compose.open && (
        <div className={css.compose} role="dialog" aria-label="New message">
          <div className={css.composeHead}>
            <button
              type="button"
              className={css.composeTitle}
              aria-expanded={!compose.minimized}
              onClick={() => setCompose((c) => ({ ...c, minimized: !c.minimized }))}
            >
              New message
            </button>
            <span className={css.composeHeadActions}>
              <button
                type="button"
                className={css.iconBtn}
                aria-label={compose.minimized ? 'Expand' : 'Minimise'}
                onClick={() => setCompose((c) => ({ ...c, minimized: !c.minimized }))}
              >
                <IconMinus size={18} />
              </button>
              <button
                type="button"
                className={css.iconBtn}
                aria-label="Close"
                onClick={() => setCompose({ open: false, minimized: false })}
              >
                <IconX size={18} />
              </button>
            </span>
          </div>
          {!compose.minimized && (
            <>
              <label className={css.composeField} htmlFor="compose-to">
                <span>To</span>
                <input
                  id="compose-to"
                  type="email"
                  autoComplete="email"
                  value={draft.to}
                  onChange={(event) => setDraft((d) => ({ ...d, to: event.target.value }))}
                />
              </label>
              <label className={css.composeField} htmlFor="compose-subject">
                <span>Subject</span>
                <input
                  id="compose-subject"
                  value={draft.subject}
                  onChange={(event) => setDraft((d) => ({ ...d, subject: event.target.value }))}
                />
              </label>
              <textarea
                className={css.composeBody}
                aria-label="Message"
                value={draft.body}
                onChange={(event) => setDraft((d) => ({ ...d, body: event.target.value }))}
              />
              <div className={css.composeFoot}>
                <Button
                  radius="xl"
                  leftIcon={<IconSend size={15} />}
                  loading={sending === 'compose'}
                  onClick={() => sendCompose()}
                >
                  Send
                </Button>
                <IconButton
                  label="Discard draft"
                  className={css.discard}
                  onClick={() => {
                    setDraft({ to: '', subject: '', body: '' });
                    setCompose({ open: false, minimized: false });
                  }}
                >
                  <IconTrash size={18} />
                </IconButton>
              </div>
            </>
          )}
        </div>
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
