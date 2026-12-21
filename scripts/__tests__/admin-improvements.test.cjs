const React = require('react');
const { render, screen, fireEvent, waitFor, cleanup, within } = require('@testing-library/react');
require('@testing-library/jest-dom');
const { MantineProvider } = require('@mantine/core');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
jest.setTimeout(20000);
jest.mock('../../components/admin/DashboardOverview.module.css', () => ({}));
// Trainee attendance posts through the shared axios client.
const mockPost = jest.fn();
jest.mock('../../lib/http-client', () => ({
  __esModule: true,
  default: { post: (...args) => mockPost(...args) },
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: React.forwardRef(({ href, children, ...props }, ref) =>
    React.createElement('a', { ...props, href, ref }, children)
  ),
}));
const Activity = require('../../components/admin/UserActivity.tsx').default;
const Warnings = require('../../components/admin/AssignmentWarnings.tsx').default;
const Attendance = require('../../components/admin/TraineeAttendance.tsx').default;
const TraineeList = require('../../components/admin/TraineeList.tsx').default;
window.matchMedia = jest.fn(() => ({
  matches: false,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
}));
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
const clients = [];
function mount(component) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  return render(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(MantineProvider, {}, component)
    )
  );
}
function response(data, status = 200) {
  return { ok: status === 200, status, json: async () => data };
}
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  jest.restoreAllMocks();
});
test('activity shows actor and time and loads older records with the server cursor', async () => {
  global.fetch = jest.fn(async (url) =>
    response({
      items: [
        {
          id: url.includes('before=30') ? 29 : 30,
          action: url.includes('before=30') ? 'Account created' : 'Batch changed',
          actorName: 'Admin One',
          actorId: 'admin',
          createdAt: '2026-10-21T09:30:00Z',
          detail: { reason: 'Requested change' },
        },
      ],
      nextCursor: url.includes('before=30') ? null : 30,
    })
  );
  mount(React.createElement(Activity, { userId: 'local|test' }));
  expect(await screen.findByText('Batch changed')).toBeInTheDocument();
  expect(screen.getByText(/By Admin One/)).toHaveTextContent('2026-10-21 09:30 UTC');
  fireEvent.click(screen.getByRole('button', { name: 'Load older activity' }));
  expect(await screen.findByText('Account created')).toBeInTheDocument();
  expect(fetch.mock.calls.some(([url]) => url.includes('userId=local%7Ctest&before=30'))).toBe(
    true
  );
});
test('assignment warnings use selected batches and explicitly describe date-only limits', async () => {
  global.fetch = jest.fn(async () =>
    response({
      warnings: ['Morning and Evening have overlapping date ranges.'],
      total: 1,
      basis: 'Date-range check only.',
    })
  );
  mount(
    React.createElement(Warnings, {
      preview: { userId: 'trainer', role: 'trainer', trainingBatchIds: [1, 2] },
    })
  );
  expect(await screen.findByText('Potential scheduling conflicts')).toBeInTheDocument();
  expect(screen.getByText('Date-range check only.')).toBeInTheDocument();
  expect(JSON.parse(fetch.mock.calls[0][1].body).trainingBatchIds).toEqual([1, 2]);
});
test('failed schedule check does not falsely promise no conflicts', async () => {
  global.fetch = jest.fn(async () => response({}, 503));
  mount(
    React.createElement(Warnings, {
      preview: {
        userId: 'trainee',
        role: 'trainee',
        trainingBatchIds: [1],
        replacingEnrollmentId: 4,
      },
    })
  );
  expect(await screen.findByText(/Date checks unavailable/)).toBeInTheDocument();
  expect(screen.queryByText('No date-range overlaps found.')).not.toBeInTheDocument();
});
test('attendance displays real counts, its denominator, and unmatched identity separately', async () => {
  mockPost.mockReset().mockResolvedValue({
    data: { matched: true, percentage: 75, counts: { present: 2, late: 1, absent: 1, excused: 2 } },
  });
  const view = mount(React.createElement(Attendance, { email: 'one@example.test' }));
  expect(await screen.findByText('75% attendance')).toBeInTheDocument();
  expect(screen.getByText('excused: 2')).toBeInTheDocument();
  expect(screen.getByText(/excused and\s+unmarked classes are left out/)).toBeInTheDocument();
  expect(mockPost.mock.calls[0].slice(0, 2)).toEqual([
    '/api/batches/attendance/trainee',
    { email: 'one@example.test' },
  ]);
  view.unmount();
  mockPost.mockReset().mockResolvedValue({ data: { matched: false, counts: {}, percentage: null } });
  mount(React.createElement(Attendance, { email: 'other@example.test' }));
  expect(await screen.findByText('No LMS account matches this email.')).toBeInTheDocument();
  expect(screen.queryByText('0% attendance')).not.toBeInTheDocument();
});
test('attendance shows a retryable error when the request fails', async () => {
  mockPost.mockReset().mockRejectedValue(new Error('503'));
  mount(React.createElement(Attendance, { email: 'one@example.test' }));
  expect(await screen.findByText('Attendance could not load right now.')).toBeInTheDocument();
});
test('trainee cards open a profile with courses, attendance, certificates, and assignment controls', async () => {
  mockPost.mockReset().mockResolvedValue({ data: { matched: true, percentage: null, counts: {} } });
  global.fetch = jest.fn(async (url) => {
    if (url.includes('user-activity')) return response({ items: [], nextCursor: null });
    return response({
      user: {
        id: 't1',
        name: 'Test Trainee',
        email: 'test@example.test',
        traineeId: 'FSI1',
        blocked: false,
      },
      profile: null,
      manualHold: false,
      holdReason: '',
      history: [],
      courses: [{ id: 1, title: 'Web' }],
      batches: [],
      enrollments: [
        {
          id: 1,
          trainingProgramId: 1,
          trainingBatchId: null,
          title: 'Web',
          batchName: null,
          progressPct: 25,
          enrolledAt: '2026-10-01',
          expiresAt: '2027-04-01',
          accessStatus: 'Active',
        },
      ],
      certificates: [
        {
          id: 1,
          title: 'Completed course',
          serial: 'CERT-1',
          issuedAt: '2026-10-01',
          revokedAt: null,
        },
      ],
    });
  });
  mount(
    React.createElement(TraineeList, {
      initialData: [
        {
          id: 't1',
          name: 'Test Trainee',
          email: 'test@example.test',
          traineeId: 'FSI1',
          enrolled: 1,
          trainingCertificates: 1,
          progressPct: 25,
          status: 'Active',
        },
      ],
    })
  );
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View profile for Test Trainee' }));
  const dialog = await screen.findByRole('dialog');
  expect(await within(dialog).findByText('Enrolled courses & progress')).toBeInTheDocument();
  expect(within(dialog).getByText(/CERT-1/)).toBeInTheDocument();
  expect(await within(dialog).findByText('No attendance recorded yet')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Manage profile & assignments' }));
  expect(await within(dialog).findByRole('button', { name: 'Change batch' })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Enroll trainee' })).toBeInTheDocument();
});
