import { useEffect, useState } from 'react';
import {
  Alert,
  Anchor,
  Button,
  Group,
  Modal,
  PasswordInput,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import http from '../../../lib/http-client';
import styles from '../comms/Zoom.module.css';

/**
 * Connect a Zoom account with its own Server-to-Server OAuth app (Account ID, Client ID,
 * Client Secret). No browser sign-in or public callback is needed. Passing `existing`
 * updates the keys of an account that is already connected (same Account ID).
 */
export default function ZoomKeysDialog({
  opened,
  onClose,
  onConnected,
  existing,
}: {
  opened: boolean;
  onClose: () => void;
  onConnected: () => void;
  existing?: { zoomAccountId: string; label: string } | null;
}) {
  const [accountId, setAccountId] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!opened) return;
    setAccountId(existing?.zoomAccountId || '');
    setLabel(existing?.label || '');
    setClientId('');
    setClientSecret('');
    setError('');
  }, [opened, existing]);
  const close = () => {
    if (busy) return;
    setClientSecret('');
    setError('');
    onClose();
  };
  async function submit() {
    setBusy(true);
    setError('');
    try {
      await http.post('/api/zoom/server-to-server', {
        accountId: accountId.trim(),
        clientId: clientId.trim(),
        clientSecret: clientSecret.trim(),
        label: label.trim(),
      });
      setClientSecret('');
      onConnected();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Zoom could not be reached. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  const ready =
    accountId.trim().length > 4 && clientId.trim().length > 4 && clientSecret.trim().length > 4;
  return (
    <Modal
      opened={opened}
      onClose={close}
      title={existing ? `Update keys · ${existing.label}` : 'Add a Zoom account'}
      size={600}
      radius={24}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) void submit();
        }}
      >
        <Stack spacing="md">
          {!existing && (
            <ol className={styles.steps}>
              <li>
                Sign in to{' '}
                <Anchor href="https://marketplace.zoom.us/develop/create" target="_blank" rel="noreferrer">
                  marketplace.zoom.us
                </Anchor>{' '}
                with the Zoom account that hosts your classes.
              </li>
              <li>
                Build app → <b>Server-to-Server OAuth</b>. Under Scopes add the{' '}
                <b>Recording</b> read scopes (view recordings) and <b>Meeting</b> → create
                meetings, then activate the app.
              </li>
              <li>Copy its Account ID, Client ID and Client Secret below.</li>
            </ol>
          )}
          {existing && (
            <Text size="sm" color="dimmed">
              Paste the new Client ID and Client Secret from this account&apos;s Server-to-Server
              app. The old keys are replaced as soon as Zoom accepts the new ones.
            </Text>
          )}
          <TextInput
            label="Account name"
            description="Shown in the LMS and used as the Vimeo folder name"
            placeholder="e.g. AIML Training"
            value={label}
            onChange={(e) => setLabel(e.currentTarget.value)}
            maxLength={120}
          />
          <TextInput
            label="Account ID"
            required
            value={accountId}
            autoComplete="off"
            readOnly={!!existing}
            onChange={(e) => setAccountId(e.currentTarget.value)}
          />
          <TextInput
            label="Client ID"
            required
            value={clientId}
            autoComplete="off"
            onChange={(e) => setClientId(e.currentTarget.value)}
          />
          <PasswordInput
            label="Client Secret"
            required
            value={clientSecret}
            autoComplete="new-password"
            onChange={(e) => setClientSecret(e.currentTarget.value)}
          />
          <Text size="xs" color="dimmed">
            Zoom checks the keys before anything is saved. They are stored encrypted and never
            shown again.
          </Text>
          {error && (
            <Alert color="red" role="alert">
              {error}
            </Alert>
          )}
          <Group position="right">
            <Button variant="default" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" loading={busy} disabled={!ready}>
              {existing ? 'Save new keys' : 'Connect account'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
