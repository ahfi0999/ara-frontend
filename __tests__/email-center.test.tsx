import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('next/router', () => ({
  useRouter: () => ({
    replace: jest.fn(),
    push: jest.fn(),
    asPath: '/admin/email-center',
    query: {},
  }),
}));
jest.mock('../lib/notify', () => ({ notify: jest.fn() }));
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
  default: { get: jest.fn(), patch: jest.fn(), delete: jest.fn(), post: jest.fn() },
}));
/* eslint-disable import/first */
import EmailCenterPage from '../pages/admin/email-center';
import http from '../lib/http-client';
import { notify } from '../lib/notify';
/* eslint-enable import/first */

const get = http.get as jest.Mock;
const patch = http.patch as jest.Mock;
const remove = http.delete as jest.Mock;
const where = { params: { accountId: 2, folder: 'inbox' } };

const row = (uid: number, read: boolean) => ({
  uid,
  subject: `Subject ${uid}`,
  from: `Sender ${uid}`,
  fromEmail: `sender${uid}@example.com`,
  to: 'Support',
  toEmail: 'support@example.com',
  date: '2026-12-14T09:30:00+00:00',
  preview: '',
  read,
  starred: false,
  hasAttachment: false,
  folder: 'INBOX',
  size: 2000,
});
const detail = (uid: number, read: boolean) => ({
  ...row(uid, read),
  body: `Body of message ${uid}`,
  htmlBody: null,
});

/** Something whose outcome the test decides later. */
function later() {
  let refuse: (error: unknown) => void = () => undefined;
  const promise = new Promise((_, reject) => {
    refuse = reject;
  });
  return { promise, refuse };
}

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  get.mockImplementation(async (url: string, config?: { params?: { q?: string } }) => {
    if (url === '/api/email-accounts') {
      return { data: [{ id: 2, label: 'Support', email: 'support@example.com', isDefault: true }] };
    }
    if (url === '/api/emails/list') {
      const emails = config?.params?.q ? [row(5, true)] : [row(9, false), row(8, true)];
      return {
        data: { emails, total: emails.length, unread: 7, accountId: 2, folder: 'inbox' },
      };
    }
    if (url === '/api/emails/preload') {
      return { data: { emails: [detail(9, false), detail(8, true)] } };
    }
    const uid = Number(url.split('/').pop());
    return { data: detail(uid, true) };
  });
  patch.mockResolvedValue({ data: { ok: true } });
  remove.mockResolvedValue({ data: { ok: true } });
});

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MantineProvider>
        <EmailCenterPage />
      </MantineProvider>
    </QueryClientProvider>
  );
}

test('shows the real unread count and opens a message fetched ahead without loading it again', async () => {
  show();
  expect(await screen.findByRole('button', { name: 'Inbox, 7 unread' })).toBeInTheDocument();
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith('/api/emails/preload', {
      params: { uids: '9,8', accountId: 2, folder: 'inbox' },
    })
  );

  fireEvent.click(screen.getByRole('button', { name: /^Unread, Sender 9, Subject 9/ }));

  expect(await screen.findByText('Body of message 9')).toBeInTheDocument();
  expect(get).not.toHaveBeenCalledWith('/api/emails/9', expect.anything());
  await waitFor(() => expect(patch).toHaveBeenCalledWith('/api/emails/9', { read: true }, where));
  expect(await screen.findByRole('button', { name: 'Inbox, 6 unread' })).toBeInTheDocument();
});

test('stars with the account and folder in the address, and undoes it if the server refuses', async () => {
  const answer = later();
  patch.mockReturnValueOnce(answer.promise);
  show();
  const star = await screen.findByRole('button', { name: 'Star message from Sender 8' });

  fireEvent.click(star);

  await waitFor(() => expect(star).toHaveAttribute('aria-pressed', 'true'));
  expect(patch).toHaveBeenCalledWith('/api/emails/8', { starred: true }, where);
  answer.refuse({ response: { data: { message: 'Mail server could not complete the request' } } });
  await waitFor(() => expect(star).toHaveAttribute('aria-pressed', 'false'));
  expect(notify).toHaveBeenCalledWith({
    type: 'error',
    message: 'Mail server could not complete the request',
  });
});

test('searches the whole mailbox on the server', async () => {
  show();
  await screen.findByRole('button', { name: /^Sender 8, Subject 8/ });

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search Inbox' }), {
    target: { value: 'invoice' },
  });

  expect(await screen.findByRole('button', { name: /^Sender 5, Subject 5/ })).toBeInTheDocument();
  expect(get).toHaveBeenCalledWith(
    '/api/emails/list',
    expect.objectContaining({ params: expect.objectContaining({ q: 'invoice', page: 1 }) })
  );
  expect(screen.getByText('1 result')).toBeInTheDocument();
});

test('moves a message to Trash straight away and brings it back if the server refuses', async () => {
  const answer = later();
  remove.mockReturnValueOnce(answer.promise);
  show();
  fireEvent.click(await screen.findByRole('button', { name: /^Sender 8, Subject 8/ }));

  fireEvent.click(await screen.findByRole('button', { name: 'Move to Trash' }));

  await waitFor(() =>
    expect(screen.queryByRole('button', { name: /^Sender 8, Subject 8/ })).not.toBeInTheDocument()
  );
  expect(remove).toHaveBeenCalledWith('/api/emails/8', where);
  answer.refuse({ response: { data: { message: 'Mail server could not complete the request' } } });
  expect(await screen.findByRole('button', { name: /^Sender 8, Subject 8/ })).toBeInTheDocument();
});
