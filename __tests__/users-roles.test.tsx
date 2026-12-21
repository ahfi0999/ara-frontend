import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';

jest.mock('next/router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    query: {},
    asPath: '/admin/users-roles',
  }),
}));
jest.mock('../lib/notify', () => ({ notify: jest.fn() }));
jest.mock('../lib/confirm-action', () => ({ confirmAction: jest.fn() }));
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
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
/* eslint-disable import/first */
import UsersRolesPage from '../pages/admin/users-roles';
import http from '../lib/http-client';
import { notify } from '../lib/notify';
/* eslint-enable import/first */

const get = http.get as jest.Mock;
const post = http.post as jest.Mock;
const roles = [
  { id: 'r-trainee', name: 'trainee' },
  { id: 'r-admin', name: 'admin' },
  { id: 'r-trainer', name: 'trainer' },
  { id: 'r-reporter', name: 'reporter' },
];

function renderPage() {
  get.mockImplementation(async (url: string) =>
    url.startsWith('/api/users/list-with-roles')
      ? { data: { users: [], total: 0, roles } }
      : { data: { roles: [] } }
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <UsersRolesPage />
      </QueryClientProvider>
    </MantineProvider>
  );
}

async function chooseRole(label: string) {
  await userEvent.click(await screen.findByRole('searchbox', { name: /Role/ }));
  await userEvent.click(await screen.findByRole('option', { name: label }));
}

// Opening the dialog and its dropdown is slow in jsdom.
jest.setTimeout(30000);

beforeAll(() => {
  // The role dropdown positions itself with ResizeObserver, which jsdom lacks.
  (global as any).ResizeObserver ??= class {
    observe() {}

    unobserve() {}

    disconnect() {}
  };
});

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  (notify as jest.Mock).mockReset();
});

test('adds a reporter with a temporary password', async () => {
  post.mockResolvedValue({ data: { result: 'success' } });
  renderPage();
  await waitFor(() => expect(get).toHaveBeenCalled());
  fireEvent.click(screen.getByRole('button', { name: 'Add user' }));
  await chooseRole('Reporter');
  expect(screen.getByText('Can only view reports and analytics.')).toBeInTheDocument();
  const create = screen.getByRole('button', { name: 'Create user' });
  fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: ' Priya Rao ' } });
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: 'priya@example.com' } });
  fireEvent.change(screen.getByLabelText(/Temporary password/), { target: { value: 'short' } });
  expect(create).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Temporary password/), {
    target: { value: 'Welcome@2026' },
  });
  fireEvent.click(create);
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith('/api/users/create', {
      roleId: 'r-reporter',
      name: 'Priya Rao',
      email: 'priya@example.com',
      password: 'Welcome@2026',
    })
  );
  await waitFor(() =>
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'success' }))
  );
});

test('sends trainees to the full trainee form', async () => {
  renderPage();
  await waitFor(() => expect(get).toHaveBeenCalled());
  fireEvent.click(screen.getByRole('button', { name: 'Add user' }));
  await chooseRole('Trainee');
  expect(screen.getByRole('link', { name: 'Open trainee form' })).toHaveAttribute(
    'href',
    '/admin/trainees/create-user'
  );
  expect(screen.queryByRole('button', { name: 'Create user' })).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
