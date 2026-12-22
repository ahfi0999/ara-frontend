import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ActionIcon, Button, Group, Menu, Select, Text, TextInput } from '@mantine/core';
import {
  IconAlertTriangle,
  IconChalkboard,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClockHour4,
  IconDoorExit,
  IconDownload,
  IconPlayerPlay,
  IconUserOff,
  IconUsers,
  IconVideo,
  IconX,
} from '@tabler/icons-react';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { DataTable, EmptyState, ErrorState, LoadingState, SearchField } from '../ui/Patterns';
import RecordingPlayerModal from '../RecordingPlayerModal';
import styles from './People.module.css';

/** Below this share of the class, a person is flagged as having left early or come late. */
const LOW_SHARE = 75;
const ACCOUNT_KEY = 'zoom-attendance-account';
const API = '/api/zoom-attendance';

type Account = { id: string; label: string; status: string };
type Recording = { status: string; playerUrl: string | null } | null;
type ZoomClass = {
  meetingId: string;
  topic: string;
  host: string;
  start: string;
  end: string;
  minutes: number;
  sessions: number;
  recording: Recording;
};
type Person = {
  key: string;
  name: string;
  email: string;
  joins: number;
  firstJoin: string;
  lastLeave: string;
  minutes: number;
  share: number;
  lateMinutes: number;
  earlyMinutes: number;
  spans: [string, string][];
};
type Report = {
  date: string;
  meetingId: string;
  topic: string;
  host: string;
  start: string;
  end: string;
  minutes: number;
  sessions: number;
  recording: Recording;
  graceMinutes: number;
  /** When the host (the trainer's Zoom user) was in the class; null when they never joined. */
  hostPresence?: Omit<Person, 'key'> | null;
  people: Person[];
};

const indiaDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
export const todayInIndia = () => indiaDay.format(new Date());
const shiftDay = (value: string, days: number) => {
  const next = new Date(`${value}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};
const longDay = (value: string) =>
  new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
const clock = (value: string) =>
  new Date(value).toLocaleTimeString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
  });
const length = (minutes: number) =>
  minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
const shortDay = (value: string) =>
  new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
/** Periods for the "every day this class was held" download, counted in India dates. */
const periods = () => {
  const today = todayInIndia();
  const monthStart = `${today.slice(0, 8)}01`;
  const lastMonthEnd = shiftDay(monthStart, -1);
  return [
    { label: 'Last 7 days', start: shiftDay(today, -6), end: today },
    { label: 'Last 30 days', start: shiftDay(today, -29), end: today },
    { label: 'This month', start: monthStart, end: today },
    { label: 'Last month', start: `${lastMonthEnd.slice(0, 8)}01`, end: lastMonthEnd },
  ];
};
/** Error replies to file downloads arrive as a Blob; read the API's message out of it. */
const blobProblem = async (error: unknown) => {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text());
      if (parsed?.message) return String(parsed.message);
    } catch {
      // fall through to the generic message
    }
  }
  return 'The Excel file could not be made. Try again.';
};
const times = (count: number) => (count === 1 ? 'once' : count === 2 ? 'twice' : `${count} times`);
const problem = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
  'Zoom could not be reached. Try again.';

function Share({ person }: { person: Person }) {
  const low = person.share < LOW_SHARE;
  return (
    <div className={styles.rate}>
      <span className={styles.rateValue} style={low ? { color: 'var(--ui-danger)' } : undefined}>
        {length(person.minutes)} · {person.share}%
      </span>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={`${person.name} time in class`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={person.share}
      >
        <span
          style={{
            width: `${Math.min(100, Math.max(0, person.share))}%`,
            ...(low ? { background: 'var(--ui-danger)' } : {}),
          }}
        />
      </div>
    </div>
  );
}

function TimeFlag({ kind, minutes }: { kind: 'late' | 'early'; minutes: number }) {
  return kind === 'late' ? (
    <span className={`${styles.flag} ${styles.flagLate}`}>
      <IconClockHour4 size={13} stroke={2} aria-hidden="true" />
      Late by {length(minutes)}
    </span>
  ) : (
    <span className={`${styles.flag} ${styles.flagEarly}`}>
      <IconDoorExit size={13} stroke={2} aria-hidden="true" />
      Left {length(minutes)} early
    </span>
  );
}

/** The trainer (host) of the class: when they joined and left, or a warning that they never did. */
function HostStrip({ report }: { report: Report }) {
  const host = report.hostPresence;
  const grace = report.graceMinutes ?? 10;
  if (!host) {
    return (
      <div className={`${styles.hostStrip} ${styles.hostMissing}`} role="status">
        <span className={`${styles.iconCircle} ${styles.iconRed}`} aria-hidden="true">
          <IconUserOff size={22} stroke={1.8} />
        </span>
        <div>
          <span className={styles.statLabel}>Trainer (host)</span>
          <strong className={styles.hostName}>
            {report.host || 'The host'} did not join this class
          </strong>
          <span className={styles.statNote}>
            Zoom shows no one signed in as the host while the class ran.
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className={styles.hostStrip}>
      <span className={`${styles.iconCircle} ${styles.iconNavy}`} aria-hidden="true">
        <IconChalkboard size={22} stroke={1.8} />
      </span>
      <div>
        <span className={styles.statLabel}>Trainer (host)</span>
        <strong className={styles.hostName}>{host.name}</strong>
      </div>
      <div>
        <span className={styles.statLabel}>Joined</span>
        <span className={styles.hostTime}>{clock(host.firstJoin)}</span>
        {host.lateMinutes > grace && <TimeFlag kind="late" minutes={host.lateMinutes} />}
      </div>
      <div>
        <span className={styles.statLabel}>Left</span>
        <span className={styles.hostTime}>{clock(host.lastLeave)}</span>
        {host.earlyMinutes > grace && <TimeFlag kind="early" minutes={host.earlyMinutes} />}
      </div>
      <div>
        <span className={styles.statLabel}>In class</span>
        <span className={styles.hostTime}>
          {length(host.minutes)} · {host.share}%
        </span>
        {host.joins > 1 && (
          <span className={styles.cellSub}>Rejoined {times(host.joins - 1)}</span>
        )}
      </div>
    </div>
  );
}

function RecordingCell({
  recording,
  onWatch,
}: {
  recording: Recording;
  onWatch: (url: string) => void;
}) {
  if (recording?.playerUrl) {
    const url = recording.playerUrl;
    return (
      <Button
        onClick={() => onWatch(url)}
        variant="subtle"
        size="sm"
        leftIcon={<IconPlayerPlay size={14} />}
      >
        Watch
      </Button>
    );
  }
  if (recording) return <span className={styles.stateNote}>Being prepared</span>;
  return <span className={styles.stateNote}>Not saved</span>;
}

function ClassAttendance({
  accountId,
  day,
  meetingId,
  onClose,
  onWatch,
}: {
  accountId: string;
  day: string;
  meetingId: string;
  onClose: () => void;
  onWatch: (url: string, title: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [downloading, setDownloading] = useState(false);
  const query = useQuery({
    queryKey: ['zoom-attendance', 'report', accountId, day, meetingId],
    queryFn: async () =>
      (await http.post<Report>(`${API}/report`, { accountId, date: day, meetingId })).data,
    retry: false,
    staleTime: 60000,
  });
  const { data } = query;
  const people = data?.people ?? [];
  const visible = people.filter((p) =>
    `${p.name} ${p.email}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  const low = people.filter((p) => p.share < LOW_SHARE).length;
  const grace = data?.graceMinutes ?? 10;
  const late = people.filter((p) => p.lateMinutes > grace).length;
  const early = people.filter((p) => p.earlyMinutes > grace).length;
  // Late and early are counted from the trainer; without one, from the class's own start and end.
  const trainer = Boolean(data?.hostPresence);
  const average = people.length
    ? Math.round(people.reduce((sum, p) => sum + p.minutes, 0) / people.length)
    : 0;

  const download = async (path: string, payload: object, fallbackName: string) => {
    setDownloading(true);
    try {
      const response = await http.post(`${API}/${path}`, payload, { responseType: 'blob' });
      const named = /filename="([^"]+)"/.exec(response.headers?.['content-disposition'] ?? '');
      const url = URL.createObjectURL(response.data as Blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = named?.[1] ?? fallbackName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      notify({ type: 'error', message: await blobProblem(error) });
    } finally {
      setDownloading(false);
    }
  };
  const downloadDay = () =>
    download('export', { accountId, date: day, meetingId }, `attendance-${day}.xlsx`);
  const downloadPeriod = (start: string, end: string) =>
    download(
      'export-range',
      { accountId, meetingId, start, end },
      `attendance-${start}-to-${end}.xlsx`
    );

  const stats = [
    {
      label: 'People joined',
      value: people.length.toLocaleString(),
      note: `${people.length - low} stayed ${LOW_SHARE}% or more of the class`,
      icon: <IconUsers size={22} stroke={1.8} />,
      tone: styles.iconNavy,
    },
    {
      label: 'Came late',
      value: late.toLocaleString(),
      note: late
        ? `Joined over ${grace} min after ${trainer ? 'the trainer came in' : 'the start'}`
        : `Everyone joined within ${grace} min of ${trainer ? 'the trainer' : 'the start'}`,
      icon: <IconAlertTriangle size={22} stroke={1.8} />,
      tone: late ? styles.iconRed : '',
    },
    {
      label: 'Left early',
      value: early.toLocaleString(),
      note: early
        ? `Left over ${grace} min before ${trainer ? 'the trainer left' : 'the end'}`
        : `Everyone stayed until ${trainer ? 'the trainer left' : 'the end'}`,
      icon: <IconDoorExit size={22} stroke={1.8} />,
      tone: early ? styles.iconOrange : '',
    },
    {
      label: 'Average time in class',
      value: people.length ? length(average) : '—',
      note: data ? `Class ran ${length(data.minutes)}` : '',
      icon: <IconClockHour4 size={22} stroke={1.8} />,
      tone: '',
    },
  ];

  return (
    <section className={styles.card} aria-labelledby="zoom-class-title" style={{ marginTop: 24 }}>
      <div className={styles.cardHead} style={{ alignItems: 'center' }}>
        <div>
          <h2 id="zoom-class-title" className={styles.cardTitle}>
            {data ? `Who attended ${data.topic}` : 'Who attended'}
          </h2>
          <p className={styles.cardSub}>
            {data
              ? `${longDay(data.date)} · ${clock(data.start)} to ${clock(data.end)} IST · ${length(
                  data.minutes
                )}${data.sessions > 1 ? ` · the host reconnected ${times(data.sessions - 1)}` : ''}`
              : 'Reading the report from Zoom'}
          </p>
        </div>
        <Group spacing={10}>
          {data?.recording?.playerUrl && (
            <Button
              onClick={() => onWatch(data.recording!.playerUrl!, `${data.topic} · ${longDay(data.date)}`)}
              variant="default"
              size="sm"
              leftIcon={<IconPlayerPlay size={14} />}
            >
              Watch recording
            </Button>
          )}
          <Menu position="bottom-end" width={290} radius="lg" shadow="md" withinPortal>
            <Menu.Target>
              <Button
                variant="default"
                size="sm"
                leftIcon={<IconDownload size={14} />}
                rightIcon={<IconChevronDown size={14} />}
                loading={downloading}
              >
                Download Excel
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>This class on</Menu.Label>
              <Menu.Item disabled={!people.length} onClick={downloadDay}>
                {longDay(day)}
              </Menu.Item>
              <Menu.Divider />
              <Menu.Label>Every day this class ran</Menu.Label>
              {periods().map((period) => (
                <Menu.Item
                  key={period.label}
                  onClick={() => downloadPeriod(period.start, period.end)}
                  rightSection={
                    <Text size="xs" color="dimmed">
                      {shortDay(period.start)} – {shortDay(period.end)}
                    </Text>
                  }
                >
                  {period.label}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
          <Button
            variant="subtle"
            color="gray"
            size="sm"
            leftIcon={<IconX size={14} />}
            onClick={onClose}
          >
            Close
          </Button>
        </Group>
      </div>

      {data && !query.isError && <HostStrip report={data} />}
      {query.isLoading ? (
        <LoadingState label="Reading attendance from Zoom" rows={5} />
      ) : query.isError ? (
        <ErrorState message={problem(query.error)} onRetry={() => query.refetch()} />
      ) : !people.length ? (
        <EmptyState
          icon={<IconUsers size={24} stroke={1.6} />}
          title="Nobody joined this class"
          description="Zoom shows no one other than the host in this meeting."
        />
      ) : (
        <>
          <div className={`${styles.stats} ${styles.stats4}`}>
            {stats.map((stat) => (
              <div key={stat.label} className={styles.stat}>
                <span className={`${styles.iconCircle} ${stat.tone}`} aria-hidden="true">
                  {stat.icon}
                </span>
                <div>
                  <span className={styles.statLabel}>{stat.label}</span>
                  <strong className={styles.statValue}>{stat.value}</strong>
                  <span className={styles.statNote}>{stat.note}</span>
                </div>
              </div>
            ))}
          </div>
          {people.length > 8 && (
            <div style={{ maxWidth: 380, marginBottom: 16 }}>
              <SearchField
                aria-label="Search people"
                placeholder="Search by name or email"
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
              />
            </div>
          )}
          {visible.length === 0 ? (
            <EmptyState title="No one matches" description="Try another name." />
          ) : (
            <DataTable label="Class attendance from Zoom" verticalSpacing="sm">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Joined</th>
                  <th>Left</th>
                  <th style={{ minWidth: 220 }}>Time in class</th>
                  <th>Times joined</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p.key}>
                    <td>
                      <Text className={styles.cellTitle} lineClamp={1}>
                        {p.name}
                      </Text>
                      {p.email && <span className={styles.cellSub}>{p.email}</span>}
                    </td>
                    <td>
                      <span className={styles.timeValue}>{clock(p.firstJoin)}</span>
                      {p.lateMinutes > grace && <TimeFlag kind="late" minutes={p.lateMinutes} />}
                    </td>
                    <td>
                      <span className={styles.timeValue}>{clock(p.lastLeave)}</span>
                      {p.earlyMinutes > grace && (
                        <TimeFlag kind="early" minutes={p.earlyMinutes} />
                      )}
                    </td>
                    <td>
                      <Share person={p} />
                    </td>
                    <td>
                      <Text size="sm">{p.joins === 1 ? 'Once' : `${p.joins} times`}</Text>
                      {p.joins > 1 && (
                        <span className={styles.cellSub}>
                          {p.spans.map(([a, b]) => `${clock(a)}–${clock(b)}`).join(', ')}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </>
      )}
    </section>
  );
}

export default function ZoomAttendance() {
  const [accountId, setAccountId] = useState<string | null>(null);
  const [day, setDay] = useState(todayInIndia);
  const [meetingId, setMeetingId] = useState<string | null>(null);
  const [watching, setWatching] = useState<{ url: string; title: string } | null>(null);
  const today = todayInIndia();
  const validDay = /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today;

  const accounts = useQuery({
    queryKey: ['zoom-attendance', 'accounts'],
    queryFn: async () => (await http.get<{ accounts: Account[] }>(`${API}/accounts`)).data.accounts,
  });
  const list = accounts.data ?? [];

  useEffect(() => {
    if (accountId || !accounts.data) return;
    const saved = window.localStorage.getItem(ACCOUNT_KEY);
    const connected = accounts.data.filter((a) => a.status === 'CONNECTED');
    const pick = connected.find((a) => a.id === saved) ?? connected[0];
    if (pick) setAccountId(pick.id);
  }, [accounts.data, accountId]);

  const classes = useQuery({
    queryKey: ['zoom-attendance', 'classes', accountId, day],
    queryFn: async () =>
      (await http.post<{ classes: ZoomClass[] }>(`${API}/classes`, { accountId, date: day })).data
        .classes,
    enabled: Boolean(accountId) && validDay,
    retry: false,
    staleTime: 60000,
  });
  const held = classes.data ?? [];

  const chooseAccount = (value: string | null) => {
    setAccountId(value);
    setMeetingId(null);
    if (value) window.localStorage.setItem(ACCOUNT_KEY, value);
  };
  const chooseDay = (value: string) => {
    setDay(value);
    setMeetingId(null);
  };

  if (accounts.isLoading) return <LoadingState label="Loading Zoom accounts" rows={3} />;
  if (accounts.isError) {
    return <ErrorState message={problem(accounts.error)} onRetry={() => accounts.refetch()} />;
  }
  if (!list.length) {
    return (
      <section className={styles.card}>
        <EmptyState
          icon={<IconVideo size={24} stroke={1.6} />}
          title="No Zoom account connected"
          description="Connect the Zoom account your classes run on, then come back to see who attended."
          action={
            <Button component={Link} href="/admin/zoom" variant="default">
              Open Zoom Accounts
            </Button>
          }
        />
      </section>
    );
  }

  return (
    <>
      <section className={styles.card} aria-labelledby="zoom-classes-title">
        <div className={styles.cardHead} style={{ alignItems: 'flex-end' }}>
          <div>
            <h2 id="zoom-classes-title" className={styles.cardTitle}>
              {validDay ? `Classes on ${longDay(day)}` : 'Classes'}
            </h2>
            <p className={styles.cardSub}>
              Choose a Zoom account and a date, then open a class to see who joined and for how
              long.
            </p>
          </div>
          <div className={styles.filters}>
            <Select
              label="Zoom account"
              data={list.map((a) => ({
                value: a.id,
                label: a.status === 'CONNECTED' ? a.label : `${a.label} (reconnect needed)`,
                disabled: a.status !== 'CONNECTED',
              }))}
              value={accountId}
              onChange={chooseAccount}
              placeholder="Choose an account"
              style={{ flex: '1 1 240px' }}
            />
            <Group spacing={6} noWrap align="flex-end">
              <ActionIcon
                size={36}
                variant="default"
                aria-label="Previous day"
                onClick={() => chooseDay(shiftDay(validDay ? day : today, -1))}
              >
                <IconChevronLeft size={18} />
              </ActionIcon>
              <TextInput
                label="Date"
                type="date"
                value={day}
                max={today}
                onChange={(event) => chooseDay(event.currentTarget.value)}
                error={day && !validDay ? 'Pick today or an earlier date' : undefined}
              />
              <ActionIcon
                size={36}
                variant="default"
                aria-label="Next day"
                disabled={!validDay || day >= today}
                onClick={() => chooseDay(shiftDay(day, 1))}
              >
                <IconChevronRight size={18} />
              </ActionIcon>
            </Group>
          </div>
        </div>

        {!accountId ? (
          <EmptyState title="Choose a Zoom account" description="Its classes will show here." />
        ) : !validDay ? (
          <EmptyState title="Choose a date" description="Pick today or an earlier date." />
        ) : classes.isLoading ? (
          <LoadingState label="Reading classes from Zoom" rows={3} />
        ) : classes.isError ? (
          <ErrorState message={problem(classes.error)} onRetry={() => classes.refetch()} />
        ) : held.length === 0 ? (
          <EmptyState
            icon={<IconVideo size={24} stroke={1.6} />}
            title={`No classes on ${longDay(day)}`}
            description="Zoom shows no meetings held on this account that day."
            action={
              <Button variant="default" onClick={() => chooseDay(shiftDay(day, -1))}>
                Previous day
              </Button>
            }
          />
        ) : (
          <DataTable label="Classes held that day" verticalSpacing="sm">
            <thead>
              <tr>
                <th>Class</th>
                <th>Time (IST)</th>
                <th>Length</th>
                <th>Recording</th>
                <th className={styles.actionsCell}>Attendance</th>
              </tr>
            </thead>
            <tbody>
              {held.map((c) => {
                const open = meetingId === c.meetingId;
                return (
                  <tr key={c.meetingId} aria-selected={open}>
                    <td>
                      <Text className={styles.cellTitle} lineClamp={1}>
                        {c.topic}
                      </Text>
                      <span className={styles.cellSub}>
                        {[c.host, `Meeting ID ${c.meetingId}`].filter(Boolean).join(' · ')}
                      </span>
                    </td>
                    <td>
                      {clock(c.start)} to {clock(c.end)}
                      {c.sessions > 1 && (
                        <span className={styles.cellSub}>Reconnected {times(c.sessions - 1)}</span>
                      )}
                    </td>
                    <td>{length(c.minutes)}</td>
                    <td>
                      <RecordingCell
                        recording={c.recording}
                        onWatch={(url) => setWatching({ url, title: `${c.topic} · ${longDay(day)}` })}
                      />
                    </td>
                    <td className={styles.actionsCell}>
                      <Button
                        variant={open ? 'filled' : 'default'}
                        size="sm"
                        className={styles.btnSm}
                        aria-pressed={open}
                        onClick={() => setMeetingId(open ? null : c.meetingId)}
                      >
                        {open ? 'Hide attendance' : 'View attendance'}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        )}
      </section>

      {accountId && meetingId && validDay && (
        <ClassAttendance
          key={`${accountId}:${day}:${meetingId}`}
          accountId={accountId}
          day={day}
          meetingId={meetingId}
          onClose={() => setMeetingId(null)}
          onWatch={(url, title) => setWatching({ url, title })}
        />
      )}
      <RecordingPlayerModal url={watching?.url} title={watching?.title ?? ''} onClose={() => setWatching(null)} />
    </>
  );
}
