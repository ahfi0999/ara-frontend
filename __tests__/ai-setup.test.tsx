import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

jest.mock('next/router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), query: {}, asPath: '/admin/ai' }),
}));
jest.mock('../lib/page-auth', () => ({ withPageAuthRequired: () => jest.fn() }));
jest.mock('../lib/auth-utils', () => ({ checkAuthorizationForPage: jest.fn() }));
jest.mock('../layouts/admin-layout', () => ({
  __esModule: true,
  default: ({ children, title }: any) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));
jest.mock('../lib/http-client', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('../lib/notify', () => ({ notify: jest.fn() }));
/* eslint-disable import/first */
import AiPage from '../pages/admin/ai';
import TopicNameSuggestions, { isVimeoLink } from '../components/TopicNameSuggestions';
import http from '../lib/http-client';
import { notify } from '../lib/notify';
/* eslint-enable import/first */

jest.setTimeout(30000);
// The provider switch measures itself; jsdom has no ResizeObserver.
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
configure({ asyncUtilTimeout: 10000 });

const get = http.get as jest.Mock;
const post = http.post as jest.Mock;
const put = http.put as jest.Mock;

const PROVIDERS = [
  { id: 'anthropic', label: 'Claude (Anthropic)', keysUrl: 'https://console.anthropic.com/settings/keys', needsAddress: false },
  { id: 'openai', label: 'GPT (OpenAI)', keysUrl: 'https://platform.openai.com/api-keys', needsAddress: false },
  { id: 'groq', label: 'Groq', keysUrl: 'https://console.groq.com/keys', needsAddress: false },
  { id: 'other', label: 'Other (OpenAI-compatible)', keysUrl: '', needsAddress: true },
];

function wrap(
  ui: React.ReactElement,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MantineProvider>
  );
}

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  put.mockReset();
  (notify as jest.Mock).mockReset();
});

test('connects a provider: paste the key, check it, pick a small model, test and save', async () => {
  get.mockResolvedValue({ data: { connected: false, editable: true, providers: PROVIDERS } });
  post.mockResolvedValue({ data: { models: ['claude-opus-5-5', 'claude-haiku-5-5', 'claude-sonnet-5-5'] } });
  put.mockResolvedValue({ data: { message: 'AI connected: Claude (Anthropic) · claude-haiku-5-5' } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // A topic opened before AI was connected got "set up AI"; connecting must clear that answer.
  const earlier = ['topic-suggestions', 7, 'https://vimeo.com/1257052440'];
  client.setQueryData(earlier, { titles: [], reason: 'not-set-up' });
  wrap(<AiPage />, client);

  expect(await screen.findByText('AI not connected')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Get an API key/ })).toHaveAttribute(
    'href',
    'https://console.anthropic.com/settings/keys'
  );
  const check = screen.getByRole('button', { name: 'Check key' });
  expect(check).toBeDisabled();
  fireEvent.change(screen.getByLabelText('API key'), { target: { value: 'sk-ant-fixture-1234' } });
  fireEvent.click(check);
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith('/api/ai/models', {
      provider: 'anthropic',
      key: 'sk-ant-fixture-1234',
      baseUrl: undefined,
    })
  );
  // A small model is picked for naming topics; the admin can choose another.
  expect(await screen.findByLabelText('Model')).toHaveValue('claude-haiku-5-5');
  fireEvent.click(screen.getByRole('button', { name: 'Test and save' }));
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith('/api/ai', {
      provider: 'anthropic',
      model: 'claude-haiku-5-5',
      key: 'sk-ant-fixture-1234',
      baseUrl: undefined,
    })
  );
  await waitFor(() => expect(client.getQueryData(earlier)).toBeUndefined());
});

test('shows the saved provider without its key, and Other asks for its address', async () => {
  get.mockResolvedValue({
    data: {
      connected: true,
      editable: true,
      providers: PROVIDERS,
      source: 'admin',
      provider: 'groq',
      providerLabel: 'Groq',
      model: 'llama-3.1-8b-instant',
      baseUrl: '',
      keyEnding: '9xyz',
    },
  });
  wrap(<AiPage />);
  expect(await screen.findByText('Groq · llama-3.1-8b-instant')).toBeInTheDocument();
  expect(screen.getByText(/Key ending …9xyz/)).toBeInTheDocument();
  expect(screen.queryByLabelText('API key')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Change' }));
  // Same provider: the saved key can stay.
  expect(screen.getByPlaceholderText('Leave empty to keep the saved key')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Check key' })).toBeEnabled();
  fireEvent.click(screen.getByText('Other'));
  expect(screen.getByLabelText('API address')).toBeInTheDocument();
  expect(screen.getByPlaceholderText('Paste the API key')).toBeInTheDocument();
});

test('recognises Vimeo links the way the server does', () => {
  expect(isVimeoLink('https://player.vimeo.com/video/1257052440?h=abc')).toBe(true);
  expect(isVimeoLink('https://vimeo.com/1257052440/ab12cd')).toBe(true);
  expect(isVimeoLink('https://youtube.com/watch?v=1257052440')).toBe(false);
  expect(isVimeoLink('https://vimeo.com/12345')).toBe(false);
  expect(isVimeoLink(null)).toBe(false);
});

test('suggests names for a new Vimeo link and only fills the name when one is picked', async () => {
  post.mockResolvedValue({
    data: { titles: ['Building your first flow', 'Flow triggers', 'Flow actions'], source: 'vimeo' },
  });
  const onUse = jest.fn();
  wrap(
    <TopicNameSuggestions
      trainingProgramId={7}
      link="https://player.vimeo.com/video/1257052440"
      moduleTitle="Flows"
      earlierTopics={['Introduction to flows', '', 'Tables and fields']}
      current=""
      onUse={onUse}
    />
  );
  expect(await screen.findByText('Suggesting a name from the class…')).toBeInTheDocument();
  const chip = await screen.findByRole('button', { name: 'Building your first flow' });
  expect(post).toHaveBeenCalledWith('/api/topic-suggestions', {
    trainingProgramId: 7,
    link: 'https://player.vimeo.com/video/1257052440',
    module: 'Flows',
    topics: ['Introduction to flows', 'Tables and fields'],
  });
  expect(onUse).not.toHaveBeenCalled();
  fireEvent.click(chip);
  expect(onUse).toHaveBeenCalledWith('Building your first flow');
  fireEvent.click(screen.getByRole('button', { name: 'Hide suggestions' }));
  expect(screen.queryByText('Flow triggers')).not.toBeInTheDocument();
});

test('says plainly when there is nothing to suggest, and asks nothing for saved or other links', async () => {
  post.mockResolvedValue({ data: { titles: [], reason: 'no-transcript' } });
  const props = { trainingProgramId: 7, moduleTitle: '', earlierTopics: [], current: '', onUse: jest.fn() };
  const { rerender } = wrap(<TopicNameSuggestions {...props} link="https://vimeo.com/1257052440" />);
  expect(await screen.findByText('No captions for this video yet, so no name suggestion.')).toBeInTheDocument();

  post.mockClear();
  const client = new QueryClient();
  rerender(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <TopicNameSuggestions {...props} link={null} />
        <TopicNameSuggestions {...props} link="https://youtube.com/watch?v=abc" />
      </QueryClientProvider>
    </MantineProvider>
  );
  await new Promise((resolve) => {
    setTimeout(resolve, 900);
  });
  expect(post).not.toHaveBeenCalled();
});

test('points admins to Setup -> AI when no provider is connected', async () => {
  post.mockResolvedValue({ data: { titles: [], reason: 'not-set-up' } });
  wrap(
    <TopicNameSuggestions
      trainingProgramId={7}
      link="https://vimeo.com/1257052440"
      moduleTitle=""
      earlierTopics={[]}
      current=""
      onUse={jest.fn()}
      showSetupHint
    />
  );
  expect(await screen.findByRole('link', { name: 'set up AI' })).toHaveAttribute('href', '/admin/ai');
});

test('asks again once AI is connected, but keeps names it already has', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const editor = (
    <TopicNameSuggestions
      trainingProgramId={7}
      link="https://vimeo.com/1257052440"
      moduleTitle=""
      earlierTopics={[]}
      current=""
      onUse={jest.fn()}
      showSetupHint
    />
  );
  post.mockResolvedValue({ data: { titles: [], reason: 'not-set-up' } });
  const { unmount: leaveBeforeSetup } = wrap(editor, client);
  expect(await screen.findByRole('link', { name: 'set up AI' })).toBeInTheDocument();
  leaveBeforeSetup(); // the admin follows "set up AI", connects a provider and comes back

  post.mockResolvedValue({ data: { titles: ['Flow triggers'], source: 'vimeo' } });
  const { unmount: leaveWithNames } = wrap(editor, client);
  expect(await screen.findByRole('button', { name: 'Flow triggers' })).toBeInTheDocument();
  expect(post).toHaveBeenCalledTimes(2);
  leaveWithNames();

  wrap(editor, client); // names are kept: the AI is not asked again
  expect(await screen.findByRole('button', { name: 'Flow triggers' })).toBeInTheDocument();
  expect(post).toHaveBeenCalledTimes(2);
});
