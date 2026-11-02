'use client';
import { useState } from 'react';
import { Alert, Button, Group, Loader, Stack, Text, TextInput, SimpleGrid } from '@mantine/core';
import {
  Globe,
  Mail,
  MessageCircle,
  Smartphone,
  Facebook,
  ArrowLeft,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { LeadModal } from './LeadControls';
import ui from '../../../../components/admin/comms/workspace.module.css';

type Connections = {
  website: { configured: boolean };
  whatsapp: { configured: boolean; provider: string };
  email: {
    configured: boolean;
    connected: boolean;
    capturesNewContacts: boolean;
    schedulerConfigured: boolean;
  };
  interakt: { configured: boolean };
  meta?: { configured: boolean };
  facebook?: { configured: boolean };
};

type Provider = 'website' | 'twilio' | 'interakt' | 'meta' | 'email' | 'facebook';
type Setup = {
  fields?: { key: string; label: string; secret: boolean; saved: boolean; value: string }[];
  googleCallback?: string;
  missing: string[];
  checks: { label: string; ok: boolean }[];
  callbackUrl: string | null;
  configured: boolean;
  canSignIn: boolean;
  message?: string;
};
const guides: Record<
  Provider,
  { name: string; url: string; description: string; icon: typeof Globe; color: string }
> = {
  website: {
    name: 'Website forms',
    url: '',
    description: 'Capture enquiries from your website.',
    icon: Globe,
    color: '#2563eb',
  },
  email: {
    name: 'Shared Gmail',
    url: 'https://console.cloud.google.com/apis/credentials',
    description: 'Bring shared mailbox enquiries into Leads.',
    icon: Mail,
    color: '#d35245',
  },
  twilio: {
    name: 'Twilio',
    url: 'https://console.twilio.com/',
    description: 'Receive WhatsApp and SMS enquiries.',
    icon: Smartphone,
    color: '#c73455',
  },
  interakt: {
    name: 'Interakt',
    url: 'https://app.interakt.ai/',
    description: 'Connect your Interakt WhatsApp number.',
    icon: MessageCircle,
    color: '#168569',
  },
  meta: {
    name: 'Meta WhatsApp',
    url: 'https://developers.facebook.com/apps/',
    description: 'Connect WhatsApp Cloud API directly.',
    icon: MessageCircle,
    color: '#188352',
  },
  facebook: {
    name: 'Facebook / Instagram',
    url: 'https://developers.facebook.com/apps/',
    description: 'Import enquiries from selected Lead Ads forms.',
    icon: Facebook,
    color: '#3268cb',
  },
};

export function LeadIntegrations() {
  const [opened, setOpened] = useState(false);
  const [selected, setSelected] = useState<Provider | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [copied, setCopied] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [data, setData] = useState<Connections | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function load() {
    setOpened(true);
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/leads/integrations', { cache: 'no-store' });
      if (!response.ok) throw new Error('Unable to check connections. Please retry.');
      setData(await response.json());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  async function connectEmail() {
    setLoading(true);
    setError('');
    try {
      const returnTo = window.location.origin + '/admin/lead-management/leads';
      const response = await fetch(
        '/admin/lead-management/api/auth/google/authorize-url?shared=1&returnTo=' +
          encodeURIComponent(returnTo)
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not connect Gmail.');
      window.location.assign(result.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  async function openSetup(provider: Provider, check = false) {
    setSelected(provider);
    setSetup(null);
    setValues({});
    setSaved(false);
    setLoading(true);
    setError('');
    setCopied(false);
    try {
      const response = await fetch(
        '/api/leads/integrations/' + (check ? 'check/' : 'setup/') + provider,
        {
          method: check ? 'POST' : 'GET',
          cache: 'no-store',
        }
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.detail || result.message || 'Unable to load setup. Please retry.');
      setSetup(result);
      setValues(
        Object.fromEntries(
          (result.fields || []).map((field: { key: string; value: string }) => [
            field.key,
            field.value,
          ])
        )
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setError('Could not copy. Select and copy the text manually.');
    }
  }
  const rows: { id: Provider; ready: boolean }[] = data
    ? [
        { id: 'website', ready: data.website.configured },
        { id: 'email', ready: data.email.connected },
        { id: 'twilio', ready: data.whatsapp.configured },
        { id: 'interakt', ready: data.interakt.configured },
        { id: 'meta', ready: !!data.meta?.configured },
        { id: 'facebook', ready: !!data.facebook?.configured },
      ]
    : [];
  async function saveConnection(connect = false) {
    if (!selected) return;
    setLoading(true);
    setError('');
    setSaved(false);
    try {
      const response = await fetch('/api/leads/integrations/setup/' + selected, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.detail || result.message || 'Could not save connection.');
      setSetup(result);
      setValues(
        Object.fromEntries(
          (result.fields || []).map((field: { key: string; value: string }) => [
            field.key,
            field.value,
          ])
        )
      );
      setSaved(true);
      if (connect && result.canSignIn) await connectEmail();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  function close() {
    setOpened(false);
    setValues({});
    setSetup(null);
    setSaved(false);
  }
  const guide = selected ? guides[selected] : null;
  return (
    <>
      <Button
        variant="default"
        onClick={() => {
          setSelected(null);
          void load();
        }}
      >
        Connections
      </Button>
      <LeadModal
        opened={opened}
        onClose={close}
        title={guide ? guide.name : 'Connect your lead sources'}
        size="lg"
        closeOnEscape={!loading}
        closeOnClickOutside={!loading}
      >
        {error && (
          <Alert color="red" mb="md" role="alert">
            {error}
          </Alert>
        )}
        {!selected && (
          <>
            <Text size="sm" color="dimmed" mb="lg">
              Choose a source to add your account. Manage all your enquiries in one place.
            </Text>
            <SimpleGrid cols={2} spacing="sm" breakpoints={[{ maxWidth: 540, cols: 1 }]}>
              {rows.map(({ id, ready }) => {
                const item = guides[id];
                const Icon = item.icon;
                return (
                  <div key={id} className={ui.tile}>
                    <Group position="apart" mb="sm">
                      <span
                        aria-hidden="true"
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: '50%',
                          display: 'grid',
                          placeItems: 'center',
                          background: '#fff',
                          border: '1px solid var(--ui-border)',
                        }}
                      >
                        <Icon size={20} color={item.color} />
                      </span>
                      <span className={ui.pill} data-tone={ready ? 'green' : undefined}>
                        {ready ? 'Details added' : 'Not connected'}
                      </span>
                    </Group>
                    <Text size="md" weight={700}>
                      {item.name}
                    </Text>
                    <Text size="xs" color="dimmed" mt={4} style={{ minHeight: 34 }}>
                      {item.description}
                    </Text>
                    <Button
                      fullWidth
                      size="sm"
                      mt="sm"
                      variant="default"
                      onClick={() => void openSetup(id)}
                    >
                      {ready ? 'Manage connection' : 'Add connection'}
                    </Button>
                  </div>
                );
              })}
            </SimpleGrid>
            {loading && (
              <Group mt="md">
                <Loader size="xs" />
                <Text size="sm">Loading connections...</Text>
              </Group>
            )}
          </>
        )}
        {selected && guide && (
          <>
            <Group position="apart" mb="md">
              <Button
                compact
                variant="subtle"
                leftIcon={<ArrowLeft size={14} />}
                disabled={loading}
                onClick={() => {
                  setSelected(null);
                  setValues({});
                  setSetup(null);
                  setSaved(false);
                  void load();
                }}
              >
                All sources
              </Button>
              {guide.url && (
                <a
                  href={guide.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: 'var(--ui-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  Get account details <ExternalLink size={12} />
                </a>
              )}
            </Group>
            <Text size="sm" color="dimmed" mb="md">
              {guide.description} Enter your details below to get started.
            </Text>
            {loading && !setup && (
              <Group py="lg">
                <Loader size="sm" />
                <Text size="sm">Loading account details...</Text>
              </Group>
            )}
            {setup && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveConnection(selected === 'email');
                }}
              >
                <SimpleGrid
                  cols={selected === 'email' ? 1 : 2}
                  spacing="md"
                  breakpoints={[{ maxWidth: 540, cols: 1 }]}
                >
                  {(setup.fields || []).map((field) => (
                    <TextInput
                      key={field.key}
                      label={field.label}
                      type={field.secret ? 'password' : 'text'}
                      autoComplete="off"
                      placeholder={
                        field.secret && field.saved
                          ? 'Saved securely - leave blank to keep'
                          : field.key === 'lead_public_base_url'
                          ? 'https://your-backend.example.com'
                          : undefined
                      }
                      value={values[field.key] || ''}
                      disabled={loading}
                      onChange={(event) => {
                        const value = event.currentTarget.value;
                        setValues((current) => ({ ...current, [field.key]: value }));
                        setSaved(false);
                      }}
                      description={
                        field.secret && field.saved
                          ? 'A saved credential is already in use.'
                          : undefined
                      }
                      styles={{ label: { fontSize: 13 }, input: { fontSize: 13 } }}
                    />
                  ))}
                </SimpleGrid>
                <Group spacing={6} mt="md">
                  <ShieldCheck size={14} color="#168569" />
                  <Text size="xs" color="dimmed">
                    Credentials are encrypted on the server. Saved secrets are never displayed.
                  </Text>
                </Group>
                {selected === 'email' && setup.googleCallback && (
                  <div className={ui.tile} style={{ marginTop: 18 }}>
                    <Group position="apart">
                      <Text size="xs" weight={600}>
                        Google authorized redirect URL
                      </Text>
                      <Button
                        type="button"
                        compact
                        variant="subtle"
                        size="xs"
                        onClick={() => void copy(setup.googleCallback!)}
                      >
                        Copy
                      </Button>
                    </Group>
                    <Text size="xs" style={{ overflowWrap: 'anywhere' }}>
                      {setup.googleCallback}
                    </Text>
                  </div>
                )}
                {selected !== 'email' && setup.callbackUrl && (
                  <div className={ui.tile} style={{ marginTop: 18 }}>
                    <Group position="apart">
                      <Text size="xs" weight={600}>
                        Callback URL to add in your provider
                      </Text>
                      <Button
                        type="button"
                        compact
                        variant="subtle"
                        size="xs"
                        onClick={() => void copy(setup.callbackUrl!)}
                      >
                        Copy
                      </Button>
                    </Group>
                    <Text size="xs" style={{ overflowWrap: 'anywhere' }}>
                      {setup.callbackUrl}
                    </Text>
                  </div>
                )}
                {saved && (
                  <Text size="sm" color="teal" mt="md" role="status">
                    Connection details saved.
                  </Text>
                )}
                {copied && (
                  <Text size="xs" color="teal" mt="xs" role="status">
                    Copied
                  </Text>
                )}
                {setup.message && !saved && (
                  <Text size="sm" mt="md">
                    {setup.message}
                  </Text>
                )}
                <Group
                  position="apart"
                  mt="lg"
                  pt="md"
                  style={{ borderTop: '1px solid var(--ui-border)' }}
                >
                  <Button type="button" variant="default" disabled={loading} onClick={close}>
                    Cancel
                  </Button>
                  <Group spacing="xs">
                    <Button
                      type="button"
                      variant="subtle"
                      disabled={loading || !setup.fields?.some((field) => field.saved)}
                      onClick={() => void openSetup(selected, true)}
                    >
                      Test setup
                    </Button>
                    <Button type="submit" loading={loading}>
                      {selected === 'email' ? 'Save & connect Gmail' : 'Save connection'}
                    </Button>
                  </Group>
                </Group>
                <Text size="xs" color="dimmed" mt="md">
                  {selected === 'email'
                    ? 'Google will ask you to sign in and approve access. Scheduled email imports require a scheduler on your hosting service.'
                    : 'After saving, register the callback with your provider and send a test enquiry to verify delivery.'}
                </Text>
              </form>
            )}
          </>
        )}
      </LeadModal>
    </>
  );
}
