import { configure, fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
const mockRouter = { query: {} as Record<string, string>, push: jest.fn() };
jest.mock('next/router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../lib/http-client', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn() },
}));
jest.mock('../../layouts/admin-layout', () => ({
  __esModule: true,
  default: ({ children, title, actionButton }: any) => (
    <main>
      <h1>{title}</h1>
      {actionButton}
      {children}
    </main>
  ),
}));
import BatchWorkspace, { rosterCsv } from './BatchWorkspace';
import http from '../../lib/http-client';
const batch = {
  id: 1,
  name: 'Python morning',
  trainingProgramId: 2,
  courseTitle: 'Python',
  trainer: 'Asha',
  startDate: '2026-10-01',
  endDate: '2026-12-31',
  capacity: 20,
  status: 'RUNNING',
  enrolled: 1,
};
const trainee = {
  id: 4,
  name: 'Alex',
  email: 'alex@example.com',
  traineeId: 'FSI100',
  accessStatus: 'ACTIVE',
  progressPct: 35,
  expiresAt: '2027-03-01',
};
const initial = {
  batches: [batch],
  courses: [{ id: 2, title: 'Python' }],
  trainers: [{ id: 'trainer', name: 'Asha' }],
};
const detail = {
  batch,
  trainees: [trainee],
  trainers: initial.trainers,
  sessions: [],
  attendanceReady: false,
  attendance: [],
};
beforeAll(() => {
  configure({ defaultHidden: true, asyncUtilTimeout: 10000 });
  window.matchMedia = jest
    .fn()
    .mockImplementation((query) => ({
      matches: false,
      media: query,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => {
  jest.clearAllMocks();
  mockRouter.query = {};
  (http.get as jest.Mock).mockImplementation((path: string) =>
    Promise.resolve({ data: path === '/api/batches' ? initial : detail })
  );
});
afterEach(cleanup);
const show = () =>
  render(
    <MantineProvider>
      <BatchWorkspace initial={initial} />
    </MantineProvider>
  );
test('opens the selected batch and filters the list', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Open batch' }));
  expect(mockRouter.push).toHaveBeenCalledWith('/admin/batches?batchId=1');
  expect(screen.getByText('ARA-B1')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search batches'), { target: { value: 'ara-b1' } });
  expect(screen.getByRole('button', { name: 'Open batch' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search batches'), { target: { value: 'missing' } });
  expect(screen.queryByRole('button', { name: 'Open batch' })).not.toBeInTheDocument();
});
test('adds trainees to the selected batch with per-address results', async () => {
  mockRouter.query = { batchId: '1' };
  show();
  await screen.findByRole('heading', { name: 'Python morning' });
  expect(screen.getByText('Batch ID').nextElementSibling).toHaveTextContent('ARA-B1');
  fireEvent.click(screen.getByRole('tab', { name: 'Trainees' }));
  expect(await screen.findByText('Alex')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add trainees' }));
  fireEvent.change(await screen.findByLabelText('Trainee emails'), {
    target: { value: 'new@example.com' },
  });
  (http.post as jest.Mock).mockResolvedValue({
    data: {
      results: [
        { email: 'new@example.com', success: false, message: 'Already assigned to another batch' },
      ],
    },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add to batch' }));
  await waitFor(() =>
    expect(http.post).toHaveBeenCalledWith('/api/batches/1/trainees', {
      emails: ['new@example.com'],
    })
  );
  expect(await screen.findByText('Already assigned to another batch')).toBeInTheDocument();
});
test('keeps schedule context and shows unavailable attendance honestly', async () => {
  mockRouter.query = { batchId: '1' };
  show();
  await screen.findByRole('heading', { name: 'Python morning' });
  fireEvent.click(screen.getByRole('tab', { name: 'Schedule' }));
  expect(screen.getByRole('link', { name: 'Link existing meeting' })).toHaveAttribute(
    'href',
    '/admin/zoom?batchId=1'
  );
  expect(screen.getByRole('button', { name: 'Schedule live classes' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Attendance' }));
  expect(screen.getByText(/Attendance recording needs a database update/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save attendance' })).not.toBeInTheDocument();
});
test('CSV escapes names and spreadsheet formulas', () => {
  const csv = rosterCsv([{ ...trainee, name: '=HYPERLINK("test")' }]);
  expect(csv).toContain('"\'=HYPERLINK(""test"")"');
});
