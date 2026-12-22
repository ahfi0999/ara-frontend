import { useEffect, useMemo, useState } from 'react';
import { Alert, Anchor, Button, Group, PasswordInput, SegmentedControl, Select, Text, TextInput } from '@mantine/core';
import { modals } from '@mantine/modals';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconExternalLink, IconKey, IconListDetails, IconMessageChatbot, IconSparkles } from '@tabler/icons-react';
import AdminLayout from '../../layouts/admin-layout';
import { withPageAuthRequired } from '../../lib/page-auth';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import { StatusBadge } from '../../components/ui/Patterns';
import ModuleLoading from '../../components/ui/ModuleLoading';
import { DIALOG_WIDTH, confirmClassNames, confirmDanger } from '../../components/admin/admin-dialog';
import ui from '../../components/admin/comms/workspace.module.css';
import css from '../../components/admin/ai/AiPage.module.css';

type ProviderId = 'anthropic' | 'openai' | 'groq' | 'other';
type Provider = { id: ProviderId; label: string; keysUrl: string; needsAddress: boolean };
type Status = {
  connected: boolean;
  editable: boolean;
  providers: Provider[];
  source?: 'admin' | 'settings file';
  provider?: ProviderId;
  providerLabel?: string;
  model?: string;
  baseUrl?: string;
  keyEnding?: string;
};

const SHORT: Record<ProviderId, string> = { anthropic: 'Claude', openai: 'GPT', groq: 'Groq', other: 'Other' };
// A small, fast model is plenty for naming topics; the admin can pick any other.
const SMALL = [/haiku/i, /mini/i, /instant/i, /8b/i, /flash/i, /small/i];
const reason = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Please try again.';

/** Setup -> AI: which AI provider the LMS uses, with a key that is tested before it is saved. */
export default function AiPage() {
  const client = useQueryClient();
  const status = useQuery({ queryKey: ['ai-settings'], queryFn: async () => (await http.get<Status>('/api/ai')).data });
  const s = status.data;
  const [editing, setEditing] = useState(false);
  const [provider, setProvider] = useState<ProviderId>('anthropic');
  const [key, setKey] = useState('');
  const [address, setAddress] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState<string | null>(null);

  // The form starts on the saved provider.
  useEffect(() => {
    if (s?.source === 'admin' && s.provider) {
      setProvider(s.provider);
      setAddress(s.baseUrl ?? '');
    }
  }, [s]);

  const chosen = s?.providers.find((p) => p.id === provider);
  // The saved key can be reused when only the model changes.
  const keepsKey = s?.source === 'admin' && s.provider === provider;

  const findModels = useMutation({
    mutationFn: async () =>
      (
        await http.post<{ models: string[] }>('/api/ai/models', {
          provider,
          key: key.trim() || undefined,
          baseUrl: chosen?.needsAddress ? address.trim() : undefined,
        })
      ).data.models,
    onSuccess: (found) => {
      setModels(found);
      const saved = keepsKey && s?.model && found.includes(s.model) ? s.model : null;
      setModel(saved ?? found.find((m) => SMALL.some((r) => r.test(m))) ?? found[0] ?? null);
    },
    onError: (error) => {
      setModels([]);
      setModel(null);
      notify({ title: 'Could not check the key', message: reason(error), type: 'error' });
    },
  });

  const save = useMutation({
    mutationFn: async () =>
      (
        await http.put<{ message: string }>('/api/ai', {
          provider,
          model,
          key: key.trim() || undefined,
          baseUrl: chosen?.needsAddress ? address.trim() : undefined,
        })
      ).data,
    onSuccess: (data) => {
      setKey('');
      setModels([]);
      setEditing(false);
      notify({ title: 'AI connected', message: data.message, type: 'success' });
      client.invalidateQueries({ queryKey: ['ai-settings'] });
    },
    onError: (error) => notify({ title: 'Not saved', message: reason(error), type: 'error' }),
  });

  const test = useMutation({
    mutationFn: async () => (await http.post<{ message: string }>('/api/ai/check')).data,
    onSuccess: (data) => notify({ title: 'AI works', message: data.message, type: 'success' }),
    onError: (error) => notify({ title: 'AI did not answer', message: reason(error), type: 'error' }),
  });

  const disconnect = useMutation({
    mutationFn: async () => (await http.delete('/api/ai')).data,
    onSuccess: () => {
      notify({ message: 'AI disconnected', type: 'success' });
      client.invalidateQueries({ queryKey: ['ai-settings'] });
    },
    onError: (error) => notify({ title: 'Could not disconnect', message: reason(error), type: 'error' }),
  });

  const providerOptions = useMemo(
    () => (s?.providers ?? []).map((p) => ({ value: p.id, label: SHORT[p.id] })),
    [s?.providers]
  );

  if (status.isLoading || !s) {
    return (
      <AdminLayout eyebrow="Setup" title="AI" subtitle="The AI the LMS uses to suggest topic names and answer Fiona AI.">
        <ModuleLoading name="AI" />
      </AdminLayout>
    );
  }

  const confirmDisconnect = () =>
    modals.openConfirmModal({
      title: 'Disconnect AI?',
      size: DIALOG_WIDTH,
      classNames: confirmClassNames,
      children: (
        <Text size="sm" color="dimmed">
          Topic name suggestions stop, and Fiona AI goes back to the server settings (if it has a
          key there).
        </Text>
      ),
      labels: { confirm: 'Disconnect', cancel: 'Cancel' },
      confirmProps: { className: confirmDanger },
      cancelProps: { variant: 'default' },
      onConfirm: () => disconnect.mutate(),
    });

  const canFind = (key.trim().length >= 10 || keepsKey) && (!chosen?.needsAddress || address.trim().startsWith('https://'));

  return (
    <AdminLayout eyebrow="Setup" title="AI" subtitle="The AI the LMS uses to suggest topic names and answer Fiona AI.">
      <div className={css.page}>
        <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="ai-title">
          <div className={ui.cardHead}>
            <Group spacing={14} noWrap>
              <span className={css.iconCircle} aria-hidden="true">
                <IconSparkles size={22} />
              </span>
              <div>
                <h2 id="ai-title" className={ui.cardTitle}>
                  {s.connected ? `${s.providerLabel} · ${s.model}` : 'AI not connected'}
                </h2>
                <p className={ui.cardSub}>
                  {!s.connected
                    ? 'Pick a provider and paste its API key to turn on topic name suggestions.'
                    : s.source === 'settings file'
                      ? 'Using the OpenAI key from the server settings. Connect a provider here to choose your own.'
                      : `Key ending …${s.keyEnding || '••••'} · saved encrypted, never shown again`}
                </p>
              </div>
            </Group>
            <Group spacing={10}>
              <StatusBadge status={s.connected ? 'Connected' : 'Not connected'} />
              {s.connected && (
                <Button variant="default" radius="xl" size="sm" loading={test.isPending} onClick={() => test.mutate()}>
                  Test
                </Button>
              )}
              {s.editable && s.connected && !editing && (
                <Button variant="default" radius="xl" size="sm" onClick={() => setEditing(true)}>
                  Change
                </Button>
              )}
              {s.source === 'admin' && !editing && (
                <Button variant="subtle" color="red" radius="xl" size="sm" onClick={confirmDisconnect}>
                  Disconnect
                </Button>
              )}
            </Group>
          </div>

          {(editing || !s.connected) && s.editable && (
            <form
              className={css.form}
              onSubmit={(e) => {
                e.preventDefault();
                if (model) save.mutate();
              }}
            >
              <div>
                <Text component="label" size="sm" weight={600} id="provider-label">
                  Provider
                </Text>
                <SegmentedControl
                  aria-labelledby="provider-label"
                  fullWidth
                  radius="xl"
                  value={provider}
                  data={providerOptions}
                  onChange={(value) => {
                    setProvider(value as ProviderId);
                    setModels([]);
                    setModel(null);
                  }}
                />
                <Text size="xs" color="dimmed" mt={6}>
                  {chosen?.label}
                  {chosen?.keysUrl && (
                    <>
                      {' · '}
                      <Anchor href={chosen.keysUrl} target="_blank" rel="noreferrer">
                        Get an API key <IconExternalLink size={12} style={{ verticalAlign: -1 }} />
                      </Anchor>
                    </>
                  )}
                </Text>
              </div>
              {chosen?.needsAddress && (
                <TextInput
                  label="API address"
                  description="The provider's OpenAI-compatible address, e.g. https://api.together.xyz/v1"
                  placeholder="https://"
                  value={address}
                  onChange={(e) => setAddress(e.currentTarget.value)}
                />
              )}
              <Group align="flex-end" spacing="sm" noWrap className={css.keyRow}>
                <PasswordInput
                  label="API key"
                  icon={<IconKey size={16} />}
                  placeholder={keepsKey ? 'Leave empty to keep the saved key' : 'Paste the API key'}
                  value={key}
                  onChange={(e) => {
                    setKey(e.currentTarget.value);
                    setModels([]);
                    setModel(null);
                  }}
                  autoComplete="new-password"
                  className={css.grow}
                />
                <Button
                  variant="default"
                  leftIcon={<IconListDetails size={16} />}
                  loading={findModels.isPending}
                  disabled={!canFind}
                  onClick={() => findModels.mutate()}
                >
                  Check key
                </Button>
              </Group>
              {models.length > 0 && (
                <Select
                  label="Model"
                  description="A small, fast model is enough for naming topics. It also answers Fiona AI."
                  data={models}
                  value={model}
                  onChange={setModel}
                  searchable
                  maxDropdownHeight={280}
                  withinPortal
                />
              )}
              <Group spacing="sm">
                <Button type="submit" radius="xl" loading={save.isPending} disabled={!model}>
                  Test and save
                </Button>
                {s.connected && (
                  <Button variant="subtle" color="gray" radius="xl" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                )}
              </Group>
            </form>
          )}
          {!s.editable && (
            <Alert color="yellow" radius="md" mt="md">
              Saving an AI key here needs the settings table in the database. Until then the server
              settings are used.
            </Alert>
          )}
        </section>

        <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="uses-title">
          <div className={ui.cardHead}>
            <div>
              <h2 id="uses-title" className={ui.cardTitle}>What the AI does</h2>
              <p className={ui.cardSub}>
                You can switch providers here at any time. Nothing else changes.
              </p>
            </div>
          </div>
          <ul className={css.uses}>
            <li>
              <span className={css.useIcon} aria-hidden="true">
                <IconSparkles size={18} />
              </span>
              <div>
                <strong>Topic name suggestions</strong>
                <span>
                  When you add a Vimeo link to a topic, it reads what was said in the class (Vimeo’s
                  captions, or Zoom’s transcript) and suggests three names. Nothing is filled in
                  until you pick one. The Add link list also shows what each class was about.
                </span>
              </div>
            </li>
            <li>
              <span className={css.useIcon} aria-hidden="true">
                <IconMessageChatbot size={18} />
              </span>
              <div>
                <strong>Fiona AI</strong>
                <span>Answers trainees’ software questions.</span>
              </div>
            </li>
          </ul>
          <p className={css.note}>
            Sent to the provider: up to about 3,500 words of the class captions for each suggestion.
            The API key stays on the server.
          </p>
        </section>
      </div>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, ['admin:dashboards']);
    return { props: {} };
  },
});
