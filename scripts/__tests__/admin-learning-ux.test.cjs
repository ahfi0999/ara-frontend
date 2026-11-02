const React = require('react');
const { render, screen, fireEvent, within, cleanup } = require('@testing-library/react');
require('@testing-library/jest-dom');
const { MantineProvider } = require('@mantine/core');
const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
jest.setTimeout(20000);
jest.mock('next/link', () => ({
  __esModule: true,
  default: React.forwardRef(({ href, children, ...props }, ref) =>
    React.createElement('a', { ...props, href, ref }, children)
  ),
}));
jest.mock('../../layouts/admin-layout.tsx', () => ({
  __esModule: true,
  default: ({ children, title, subtitle, actionButton }) =>
    React.createElement(
      'main',
      {},
      React.createElement('h1', {}, title),
      React.createElement('p', {}, subtitle),
      actionButton,
      children
    ),
}));
jest.mock('../../components/FionaLayout.tsx', () => ({
  __esModule: true,
  default: ({ children }) => children,
}));
jest.mock('../../lib/page-auth.ts', () => ({
  withPageAuthRequired: (options) => options.getServerSideProps,
}));
jest.mock('../../lib/auth-utils.tsx', () => ({ checkAuthorizationForPage: jest.fn() }));
jest.mock('../../lib/backend.ts', () => ({ backendForPage: jest.fn() }));
jest.mock('../../lib/http-client.ts', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));
jest.mock('../../lib/notify.tsx', () => ({ notify: jest.fn() }));
const Courses = require('../../pages/admin/training-programs/index.tsx').default;
const Reports = require('../../pages/admin/analytics.tsx').default;
const EmailLogs = require('../../pages/admin/email-logs.tsx').default;
const Trainer = require('../../pages/trainer/index.tsx').default;
const BatchManagement = require('../../pages/admin/training-batches.tsx').default;
const http = require('../../lib/http-client.ts').default;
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
afterEach(() => {
  cleanup();
  jest.clearAllMocks();
});
function mount(node) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    React.createElement(
      QueryClientProvider,
      { client },
      React.createElement(MantineProvider, {}, node)
    )
  );
}
const courses = [
  {
    id: 10,
    title: 'React foundations',
    archived: false,
    updatedAt: '2026-10-01',
    moduleCount: 4,
    enrolled: 6,
    completions: 3,
    avgProgress: 50,
  },
  {
    id: 20,
    title: 'Python archive',
    archived: true,
    updatedAt: '2026-09-01',
    moduleCount: 2,
    enrolled: 0,
    completions: 0,
    avgProgress: 0,
  },
];
test('course search, archive filtering, reset and edit routes remain functional', () => {
  mount(React.createElement(Courses, { trainingPrograms: courses }));
  expect(screen.getByRole('heading', { level: 1, name: 'Courses' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'React foundations' })).toHaveAttribute(
    'href',
    '/admin/training-programs/10'
  );
  fireEvent.click(screen.getByRole('tab', { name: 'Archived (1)' }));
  expect(screen.queryByRole('link', { name: 'React foundations' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search courses' }), {
    target: { value: 'missing' },
  });
  expect(screen.getByText('No matching courses')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
  expect(screen.getByRole('link', { name: 'React foundations' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Python archive' })).toBeInTheDocument();
});
test('report search retains original ranking and labels reporting scope', () => {
  mount(
    React.createElement(Reports, {
      analytics: { totalWatchHours: 0, trainingCertificatesIssued: 0, activeLast30: 0 },
      topTrainingPrograms: courses.map((course, index) => ({
        ...course,
        completionPct: 50,
        completions: 3 - index,
      })),
    })
  );
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search report courses' }), {
    target: { value: 'Python' },
  });
  expect(screen.getByText('#2')).toBeInTheDocument();
  expect(screen.queryByText('React foundations')).not.toBeInTheDocument();
  expect(screen.getByText(/Watch time and certificates are cumulative/)).toBeInTheDocument();
  expect(
    screen.getByRole('region', { name: 'Training program performance table' })
  ).toHaveAttribute('tabindex', '0');
});
test('email details can be opened through a named button without resending', async () => {
  http.get.mockResolvedValue({
    data: {
      logs: [
        {
          id: 7,
          to: 'test@example.test',
          subject: 'Test delivery',
          body: 'Message body',
          template: null,
          sentBy: 'Test sender',
          status: 'FAILED',
          error: 'Mailbox unavailable',
          createdAt: '2026-10-20T12:00:00Z',
        },
      ],
      total: 1,
      sentCount: 0,
      failedCount: 1,
    },
  });
  mount(React.createElement(EmailLogs));
  fireEvent.click(await screen.findByRole('button', { name: 'View email: Test delivery' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Mailbox unavailable')).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Resend Email' })).toBeEnabled();
  expect(http.post).not.toHaveBeenCalled();
});
test('email history failure has a retry and is not shown as an empty success', async () => {
  http.get.mockRejectedValue(new Error('offline'));
  mount(React.createElement(EmailLogs));
  expect(await screen.findByRole('alert')).toHaveTextContent('Email logs could not be refreshed');
  expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
  expect(screen.queryByText('No email logs found')).not.toBeInTheDocument();
});
test('trainer portal renders only the assigned records supplied by its existing API', () => {
  mount(
    React.createElement(Trainer, {
      profile: null,
      programs: [
        {
          id: 10,
          title: 'Assigned course',
          trainees: [
            {
              userId: 'test-1',
              name: 'Assigned trainee',
              batchName: 'Morning',
              status: 'Active',
              progressPct: 35,
            },
          ],
        },
      ],
    })
  );
  expect(screen.getByRole('link', { name: 'Open Training' })).toHaveAttribute(
    'href',
    '/training-program/10'
  );
  expect(
    screen.getByRole('region', { name: 'Assigned course assigned trainees table' })
  ).toBeInTheDocument();
  expect(screen.getByText('Assigned trainee')).toBeInTheDocument();
});

test('bulk unenrollment retains both checkbox and row selection without submitting automatically', async () => {
  http.get.mockResolvedValue({
    data: {
      users: [
        {
          id: 'test-1',
          name: 'Enrolled trainee',
          email: 'test@example.test',
          picture: '',
          lastLogin: 'never',
          emailVerified: true,
        },
      ],
      total: 1,
      page: 0,
    },
  });
  mount(
    React.createElement(BatchManagement, {
      trainingPrograms: [{ id: 10, title: 'React foundations', enrolledCount: 1 }],
    })
  );
  expect(screen.getByRole('heading', { level: 1, name: 'Batch Management' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Bulk Unenroll' }));
  const panel = screen.getByRole('tabpanel', { name: 'Bulk Unenroll' });
  const coursePicker = within(panel).getByLabelText('Select Training Program');
  fireEvent.focus(coursePicker);
  fireEvent.change(coursePicker, { target: { value: 'React' } });
  fireEvent.mouseDown(
    await screen.findByRole('option', { name: 'React foundations' }, { timeout: 5000 })
  );
  const checkbox = await screen.findByRole(
    'checkbox',
    { name: 'Select Enrolled trainee' },
    { timeout: 5000 }
  );
  fireEvent.click(checkbox);
  expect(checkbox).toBeChecked();
  expect(screen.getByRole('button', { name: 'Unenroll 1 Selected' })).toBeEnabled();
  fireEvent.click(screen.getByText('Enrolled trainee'));
  expect(checkbox).not.toBeChecked();
  expect(http.post).not.toHaveBeenCalled();
});
