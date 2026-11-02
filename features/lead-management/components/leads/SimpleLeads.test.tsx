import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { SimpleLeads } from './SimpleLeads';

// The leads screen never uploads files; keep the Blob upload client out of the test.
jest.mock('@vercel/blob/client', () => ({ upload: jest.fn() }));

const lead = {
  id: 'lead-1',
  number: 'LEAD-1',
  name: 'Alex',
  email: 'alex@example.test',
  phone: '+919876543210',
  source: 'Email',
  sourceGroup: 'Email',
  status: 'new',
  program: 'Python',
  advisorId: null,
  advisorName: null,
  conversion: null,
};
const workspace = {
  leads: [lead],
  metrics: { total: 1, sources: { Email: 1, Phone: 0, WhatsApp: 0, Facebook: 0, Other: 0 } },
  courses: [{ id: 1, title: 'Python' }],
  batches: [{ id: 2, name: 'Morning', trainingProgramId: 1 }],
  advisors: [],
};

beforeAll(() => {
  configure({ asyncUtilTimeout: 10000, defaultHidden: true });
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
  window.matchMedia = jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => {
  sessionStorage.clear();
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => workspace });
});
const show = () =>
  render(
    <MantineProvider>
      <SimpleLeads />
    </MantineProvider>
  );

test('renders source metrics and a searchable list without advanced CRM controls', async () => {
  show();
  expect(await screen.findByText('Alex')).toBeInTheDocument();
  expect(screen.getByText('Total leads')).toBeInTheDocument();
  expect(screen.getByText('Facebook', { selector: 'div' })).toBeInTheDocument();
  expect(screen.queryByText('Kanban')).not.toBeInTheDocument();
  expect(screen.queryByText('Calendar')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Search leads'), { target: { value: 'no-match' } });
  expect(screen.getByText('No leads match your filters.')).toBeInTheDocument();
});

test('conversion requires course, matching batch and confirmation before submitting', async () => {
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Enroll' }));
  expect(screen.getByRole('button', { name: 'Confirm enrollment' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Course/), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText(/Batch/), { target: { value: '2' } });
  expect(screen.getByRole('button', { name: 'Confirm enrollment' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok: true,
    json: async () => ({ message: 'Enrollment complete' }),
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm enrollment' }));
  await waitFor(() =>
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/leads/lead-1/convert',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ trainingProgramId: 1, trainingBatchId: 2, confirmed: true }),
      })
    )
  );
  expect(await screen.findByText('Enrollment complete')).toBeInTheDocument();
});

test('failed loading displays an error rather than false zero metrics', async () => {
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok: false,
    json: async () => ({ detail: 'Service unavailable' }),
  });
  show();
  expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable');
  expect(screen.queryByText('Total leads')).not.toBeInTheDocument();
});

test('connection form saves details from the dialog and clears secret input after saving', async () => {
  show();
  await screen.findByText('Alex');
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      website: { configured: false },
      whatsapp: { configured: false },
      email: { configured: false, connected: false },
      interakt: { configured: false },
      meta: { configured: false },
      facebook: { configured: false },
    }),
  });
  fireEvent.click(screen.getByRole('button', { name: 'Connections' }));
  const buttons = await screen.findAllByRole('button', { name: 'Add connection' });
  expect(buttons).toHaveLength(6);
  const details = {
    missing: [],
    checks: [],
    callbackUrl: null,
    configured: false,
    canSignIn: false,
    fields: [
      { key: 'intake_api_key', label: 'Website access key', secret: true, saved: false, value: '' },
      {
        key: 'lead_public_base_url',
        label: 'Public backend URL',
        secret: false,
        saved: false,
        value: '',
      },
    ],
  };
  (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: async () => details });
  fireEvent.click(buttons[0]);
  fireEvent.change(await screen.findByLabelText('Website access key'), {
    target: { value: 'private-test-key' },
  });
  fireEvent.change(screen.getByLabelText('Public backend URL'), {
    target: { value: 'https://api.example.test' },
  });
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      ...details,
      fields: details.fields.map((f) => ({
        ...f,
        saved: true,
        value: f.secret ? '' : 'https://api.example.test',
      })),
    }),
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save connection' }));
  expect(await screen.findByText('Connection details saved.')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    '/api/leads/integrations/setup/website',
    expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({
        values: {
          intake_api_key: 'private-test-key',
          lead_public_base_url: 'https://api.example.test',
        },
      }),
    })
  );
  expect(screen.getByLabelText('Website access key')).toHaveValue('');
  expect(screen.queryByText('One-time administrator setup')).not.toBeInTheDocument();
});
