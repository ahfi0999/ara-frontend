import { useState } from 'react';
import { Alert, Button, Group, Modal, PasswordInput, Stack, Text, TextInput } from '@mantine/core';
import http from '../../../lib/http-client';

/**
 * Connect a Zoom account with its own Server-to-Server OAuth app (Account ID, Client ID,
 * Client Secret). No browser sign-in or public callback is needed, so accounts can be
 * swapped any time: add the new one here, deactivate the old one.
 */
export default function ZoomKeysDialog({
  opened,
  onClose,
  onConnected,
}: {
  opened: boolean;
  onClose: () => void;
  onConnected: () => void;
}) {
  const [accountId, setAccountId] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => {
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
      setAccountId('');
      setClientId('');
      setClientSecret('');
      setLabel('');
      onConnected();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Zoom could not be reached. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  const ready = accountId.trim().length > 4 && clientId.trim().length > 4 && clientSecret.trim().length > 4;
  return (
    <Modal opened={opened} onClose={close} title="Add Zoom account with app keys" size={560} radius={24}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) void submit();
        }}
      >
        <Stack spacing="md">
          <Text size="sm" color="dimmed">
            In that Zoom account, open marketplace.zoom.us → Develop → Build app → Server-to-Server
            OAuth app, then copy its Account ID, Client ID and Client Secret here. Keys are stored
            encrypted and never shown again.
          </Text>
          <TextInput label="Account name (optional)" placeholder="e.g. AIML Training" value={label}
            onChange={(e) => setLabel(e.currentTarget.value)} maxLength={120} />
          <TextInput label="Account ID" required value={accountId} autoComplete="off"
            onChange={(e) => setAccountId(e.currentTarget.value)} />
          <TextInput label="Client ID" required value={clientId} autoComplete="off"
            onChange={(e) => setClientId(e.currentTarget.value)} />
          <PasswordInput label="Client Secret" required value={clientSecret} autoComplete="new-password"
            onChange={(e) => setClientSecret(e.currentTarget.value)} />
          {error && (
            <Alert color="red" role="alert">
              {error}
            </Alert>
          )}
          <Group position="right">
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={busy} disabled={!ready}>
              Connect account
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
