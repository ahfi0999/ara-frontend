import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('next/router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    query: {},
    asPath: '/admin/attendance',
  }),
}));
jest.mock('../lib/page-auth', () => ({ withPageAuthRequired: () => jest.fn() }));
jest.mock('../lib/auth-utils', () => ({ checkAuthorizationForPage: jest.fn() }));
jest.mock('../layouts/admin-layout', () => ({
  __esModule: true,
  default: ({ children, title, actionButton }: any) => (
    <main>
      <h1>{title}</h1>
      {actionButton}
      {children}
    </main>
  ),
}));
jest.mock('../lib/http-client', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));
jest.mock('../lib/notify', () => ({ notify: jest.fn() }));
/* eslint-disable import/first */
import AttendancePage from '../pages/admin/attendance';
import http from '../lib/http-client';
/* eslint-enable import/first */

jest.setTimeout(30000);
// Each Zoom view waits on two requests in a row; give a busy test machine time.
configure({ asyncUtilTimeout: 10000 });

const get = http.get as jest.Mock;
const post = http.post as jest.Mock;

const batch = (
  id: number,
  name: string,
  held: number,
  marked: number,
  attended: number,
  absent: number
) => ({
  id,
  name,
  status: 'RUNNING',
  courseTitle: 'ServiceNow',
  held,
  marked,
  lastClass: '2026-12-18T14:30:00',
  attended,
  absent,
  rate: attended + absent ? Math.round((100 * attended) / (attended + absent)) : null,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <AttendancePage />
      </QueryClientProvider>
    </MantineProvider>
  );
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  window.localStorage.clear();
});

// ---------------------------------------------------------------- Marked in LMS

/** Replies for each URL in order. The page starts on the Zoom view, so these tests open their tab. */
function openLmsTab(replies: Record<string, unknown[]>) {
  get.mockImplementation((url: string) => {
    if (url === '/api/zoom-attendance/accounts') {
      return Promise.resolve({ data: { accounts: [] } });
    }
    const next = replies[url]?.shift();
    return next ? Promise.resolve({ data: next }) : Promise.reject(new Error(`No reply: ${url}`));
  });
  renderPage();
  fireEvent.click(screen.getByRole('tab', { name: 'Marked in LMS' }));
}

test('shows each batch with its attendance and what still needs marking', async () => {
  openLmsTab({
    '/api/batches/attendance': [
      {
        ready: true,
        batches: [batch(7, 'Evening 005', 10, 8, 60, 20), batch(3, 'Morning 002', 4, 4, 12, 8)],
      },
    ],
  });
  expect(await screen.findByText('Evening 005')).toBeInTheDocument();
  expect(get).toHaveBeenCalledWith('/api/batches/attendance');
  // Overall 72 attended of 100 counted; 2 of 14 held classes are unmarked; Morning is at 60%.
  expect(screen.getByText('72%')).toBeInTheDocument();
  expect(screen.getByText('75%')).toBeInTheDocument();
  expect(screen.getByText('60% · below 75%')).toBeInTheDocument();
  expect(screen.getByText('14')).toBeInTheDocument();
  expect(screen.getByText('2 not marked')).toBeInTheDocument();
  expect(screen.getByText('All marked')).toBeInTheDocument();
  const mark = screen.getByRole('link', { name: 'Mark attendance' });
  expect(mark).toHaveAttribute('href', '/admin/batches?batchId=7&tab=attendance');
});

test('opens a batch to show each trainee and flags low attendance', async () => {
  const trainee = (id: string, name: string, present: number, late: number, absent: number) => ({
    id,
    name,
    email: `${name.toLowerCase()}@example.com`,
    traineeId: `ARA-${id}`,
    enrollment: 'ACTIVE',
    present,
    late,
    absent,
    excused: 0,
    rate: Math.round((100 * (present + late)) / (present + late + absent)),
  });
  openLmsTab({
    '/api/batches/attendance': [{ ready: true, batches: [batch(7, 'Evening 005', 4, 4, 5, 3)] }],
    '/api/batches/attendance/7': [
      {
        ready: true,
        batch: { id: 7, name: 'Evening 005', courseTitle: 'ServiceNow' },
        held: 4,
        marked: 4,
        trainees: [trainee('1', 'Asha', 3, 1, 0), trainee('2', 'Ravi', 1, 0, 3)],
      },
    ],
  });
  fireEvent.click(await screen.findByRole('button', { name: 'View trainees' }));
  expect(await screen.findByText('Ravi')).toBeInTheDocument();
  expect(get).toHaveBeenLastCalledWith('/api/batches/attendance/7');
  expect(screen.getByText('25% · below 75%')).toBeInTheDocument();
  expect(screen.getByText(/1 below 75%/)).toBeInTheDocument();
});

test('explains when no class has been held yet', async () => {
  openLmsTab({ '/api/batches/attendance': [{ ready: true, batches: [] }] });
  expect(await screen.findByText('No classes held yet')).toBeInTheDocument();
});

// ---------------------------------------------------------------- From Zoom

const ACCOUNTS = {
  accounts: [
    { id: 'old', label: 'Old Zoom', status: 'RECONNECT_REQUIRED' },
    { id: 'fiona', label: 'Fiona Solutions', status: 'CONNECTED' },
  ],
};
const CLASS = {
  meetingId: '97697255995',
  topic: 'ServiceNow 8pm',
  host: 'Fiona Solutions',
  start: '2026-12-18T14:30:00Z',
  end: '2026-12-18T16:05:00Z',
  minutes: 95,
  sessions: 2,
  recording: { status: 'READY', playerUrl: 'https://player.vimeo.com/video/1' },
};
const person = (name: string, minutes: number, share: number, joins = 1) => ({
  key: name,
  name,
  email: '',
  joins,
  firstJoin: '2026-12-18T14:31:00Z',
  lastLeave: '2026-12-18T16:05:00Z',
  minutes,
  share,
  spans:
    joins > 1
      ? [
          ['2026-12-18T14:31:00Z', '2026-12-18T15:18:00Z'],
          ['2026-12-18T15:19:00Z', '2026-12-18T16:05:00Z'],
        ]
      : [['2026-12-18T14:31:00Z', '2026-12-18T16:05:00Z']],
});

function zoomReplies(classes: unknown[] = [CLASS]) {
  get.mockImplementation((url: string) =>
    url === '/api/zoom-attendance/accounts'
      ? Promise.resolve({ data: ACCOUNTS })
      : Promise.reject(new Error(url))
  );
  post.mockImplementation((url: string) => {
    if (url === '/api/zoom-attendance/classes') return Promise.resolve({ data: { classes } });
    if (url === '/api/zoom-attendance/report') {
      return Promise.resolve({
        data: {
          ...CLASS,
          date: '2026-12-18',
          people: [person('Asha', 93, 98, 2), person("Gayathri's iPhone", 54, 57)],
        },
      });
    }
    return Promise.reject(new Error(url));
  });
}

test('lists the classes held on a date for the chosen Zoom account', async () => {
  zoomReplies();
  renderPage();
  expect(await screen.findByText('ServiceNow 8pm')).toBeInTheDocument();
  // The first connected account is picked; one that needs reconnecting is skipped.
  expect(screen.getByDisplayValue('Fiona Solutions')).toBeInTheDocument();
  const [url, body] = post.mock.calls[0];
  expect(url).toBe('/api/zoom-attendance/classes');
  expect(body.accountId).toBe('fiona');
  expect(body.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(screen.getByText('8:00 PM to 9:35 PM')).toBeInTheDocument();
  expect(screen.getByText('Reconnected once')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Watch' })).toHaveAttribute(
    'href',
    'https://player.vimeo.com/video/1'
  );

  fireEvent.click(screen.getByRole('button', { name: 'Previous day' }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  const earlier = new Date(`${body.date}T00:00:00Z`);
  earlier.setUTCDate(earlier.getUTCDate() - 1);
  expect(post.mock.calls[1][1].date).toBe(earlier.toISOString().slice(0, 10));
});

test('opens a class to show who joined, for how long, and flags who left early', async () => {
  zoomReplies();
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: 'View attendance' }));
  expect(await screen.findByText("Gayathri's iPhone")).toBeInTheDocument();
  expect(post).toHaveBeenLastCalledWith(
    '/api/zoom-attendance/report',
    expect.objectContaining({ accountId: 'fiona', meetingId: '97697255995' })
  );
  expect(screen.getByText('Who attended ServiceNow 8pm')).toBeInTheDocument();
  expect(screen.getByText('1 h 33 min · 98%')).toBeInTheDocument();
  expect(screen.getByText('54 min · 57%')).toHaveStyle({ color: 'var(--ui-danger)' });
  expect(screen.getByText('1 stayed 75% or more of the class')).toBeInTheDocument();
  expect(screen.getByText('2 times')).toBeInTheDocument();
  expect(screen.getByText('8:01 PM–8:48 PM, 8:49 PM–9:35 PM')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download Excel' })).toBeEnabled();
});

test("shows Zoom's reason when attendance cannot be read", async () => {
  zoomReplies();
  post.mockRejectedValueOnce({
    response: { data: { message: 'Zoom keeps attendance reports only on paid plans' } },
  });
  renderPage();
  expect(
    await screen.findByText('Zoom keeps attendance reports only on paid plans')
  ).toBeInTheDocument();
});

test('says when no class was held that day', async () => {
  zoomReplies([]);
  renderPage();
  expect(await screen.findByText(/^No classes on /)).toBeInTheDocument();
});

test('points to Zoom Accounts when none is connected', async () => {
  get.mockResolvedValue({ data: { accounts: [] } });
  renderPage();
  expect(await screen.findByText('No Zoom account connected')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Open Zoom Accounts' })).toHaveAttribute(
    'href',
    '/admin/zoom'
  );
});
