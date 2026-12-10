import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Group, Loader, PasswordInput, TextInput } from '@mantine/core';
import { IconAlertCircle, IconShieldCheck } from '@tabler/icons-react';
import { AuthenticatorQr, BackupCodeList, cleanCode } from '../auth/BackupCodes';
import ui from '../../styles/learner-ui.module.css';
import twoStep from '../../styles/two-step.module.css';

type Status = { enabled: boolean; required: boolean; backupCodesLeft: number };
type Mode =
  | { kind: 'idle' }
  | { kind: 'setup'; qr: string; secret: string }
  | { kind: 'codes'; codes: string[] }
  | { kind: 'renew' }
  | { kind: 'off' };

async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'That did not work. Try again.'), { status: response.status });
  return data as T;
}

/** 2-step login in the account's own settings: turn it on or off, and replace the backup codes. */
export default function TwoStepSettings() {
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: ['two-step-status'],
    queryFn: async () => {
      try {
        return await call<Status>('two-step');
      } catch (error) {
        if ((error as { status?: number }).status === 404) return null; // another sign-in provider
        throw error;
      }
    },
    retry: false,
  });
  const [mode, setMode] = useState<Mode>({ kind: 'idle' });
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function show(next: Mode) {
    setMode(next);
    setCode('');
    setPassword('');
    setError('');
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof TypeError ? 'The service is not reachable. Check your connection.' : (failure as Error).message);
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['two-step-status'] });
  const start = () => run(async () => show({ kind: 'setup', ...(await call<{ qr: string; secret: string }>('two-step/setup', {})) }));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mode.kind === 'setup')
      run(async () => {
        const result = await call<{ backupCodes: string[] }>('two-step/enable', { code });
        show({ kind: 'codes', codes: result.backupCodes });
        refresh();
      });
    else if (mode.kind === 'renew')
      run(async () => {
        const result = await call<{ backupCodes: string[] }>('two-step/backup-codes', { code });
        show({ kind: 'codes', codes: result.backupCodes });
        refresh();
      });
    else if (mode.kind === 'off')
      run(async () => {
        await call('two-step/disable', { password, code });
        show({ kind: 'idle' });
        refresh();
      });
  }

  if (status.data === null) return null;
  const info = status.data;
  const backupAllowed = mode.kind === 'off';
  const codeReady = backupAllowed ? code.replace(/-/g, '').length === 10 || code.length === 6 : code.length === 6;

  return (
    <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="two-step-title" style={{ marginTop: 20 }}>
      <Group position="apart" align="center" noWrap>
        <h2 id="two-step-title" className={ui.cardTitle}>
          2-step login
        </h2>
        {info && (
          <span className={ui.pill} data-tone={info.enabled ? 'green' : 'amber'}>
            {info.enabled ? 'On' : 'Off'}
          </span>
        )}
      </Group>

      {status.isLoading ? (
        <Loader size="sm" mt="md" aria-label="Loading 2-step login" />
      ) : status.isError || !info ? (
        <Alert color="red" mt="md" icon={<IconAlertCircle size={18} />}>
          2-step login settings could not be loaded. Reload the page to try again.
        </Alert>
      ) : (
        <>
          <p className={ui.cardSub} style={{ marginTop: 8 }}>
            {info.enabled
              ? 'After your password, signing in asks for the code from your authenticator app.'
              : 'Add a code from your phone to your password, so a stolen password alone cannot open your account.'}
            {info.required && ' It is required for your account.'}
          </p>
          {info.enabled && mode.kind === 'idle' && (
            <p className={ui.cardSub} style={{ marginTop: 6 }}>
              Backup codes left: <strong>{info.backupCodesLeft}</strong>
              {info.backupCodesLeft <= 3 && '. Make new ones so you are not locked out if you lose your phone.'}
            </p>
          )}

          {mode.kind === 'idle' && (
            <Group spacing="sm" mt="lg">
              {info.enabled ? (
                <>
                  <Button variant="default" onClick={() => show({ kind: 'renew' })}>
                    Make new backup codes
                  </Button>
                  {!info.required && (
                    <Button variant="subtle" color="red" onClick={() => show({ kind: 'off' })}>
                      Turn off
                    </Button>
                  )}
                </>
              ) : (
                <Button leftIcon={<IconShieldCheck size={17} aria-hidden />} loading={busy} onClick={start}>
                  Turn on 2-step login
                </Button>
              )}
            </Group>
          )}
          {mode.kind === 'idle' && error && (
            <Alert color="red" mt="sm" icon={<IconAlertCircle size={18} />} role="alert">
              {error}
            </Alert>
          )}

          {mode.kind === 'codes' && (
            <div style={{ marginTop: 18 }}>
              <p className={ui.cardSub} style={{ marginBottom: 12 }}>
                Save these backup codes now; they are shown only once. If you lose your phone, each code lets you
                sign in once. Earlier codes no longer work.
              </p>
              <BackupCodeList codes={mode.codes} />
              <Button mt="lg" onClick={() => show({ kind: 'idle' })}>
                Done
              </Button>
            </div>
          )}

          {(mode.kind === 'setup' || mode.kind === 'renew' || mode.kind === 'off') && (
            <form onSubmit={submit} noValidate style={{ marginTop: 18, maxWidth: 520 }}>
              {mode.kind === 'setup' && (
                <ol className={twoStep.steps} style={{ marginTop: 0, marginBottom: 18 }}>
                  <li>Install an authenticator app, such as Google Authenticator or Microsoft Authenticator.</li>
                  <li>
                    In the app, add an account and scan this QR code.
                    <AuthenticatorQr qr={mode.qr} secret={mode.secret} />
                  </li>
                  <li>Enter the 6-digit code the app shows.</li>
                </ol>
              )}
              {mode.kind === 'off' && (
                <PasswordInput
                  label="Your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.currentTarget.value)}
                  mb="sm"
                  required
                />
              )}
              <TextInput
                label={mode.kind === 'off' ? 'Code from your app, or a backup code' : 'Code from your app'}
                className={twoStep.codeInput}
                value={code}
                onChange={(e) => setCode(cleanCode(e.currentTarget.value, backupAllowed))}
                inputMode={backupAllowed ? 'text' : 'numeric'}
                autoComplete="one-time-code"
                placeholder="123456"
                required
                autoFocus={mode.kind !== 'setup'}
              />
              {error && (
                <Alert color="red" mt="sm" icon={<IconAlertCircle size={18} />} role="alert">
                  {error}
                </Alert>
              )}
              <Group spacing="sm" mt="md">
                <Button
                  type="submit"
                  loading={busy}
                  color={mode.kind === 'off' ? 'red' : undefined}
                  disabled={!codeReady || (mode.kind === 'off' && !password)}
                >
                  {mode.kind === 'setup' ? 'Turn on' : mode.kind === 'renew' ? 'Make new codes' : 'Turn off 2-step login'}
                </Button>
                <Button variant="default" onClick={() => show({ kind: 'idle' })} disabled={busy}>
                  Cancel
                </Button>
              </Group>
            </form>
          )}
        </>
      )}
    </section>
  );
}
