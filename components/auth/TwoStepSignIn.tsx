import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Button, Loader, TextInput } from '@mantine/core';
import { IconAlertCircle, IconArrowRight, IconInfoCircle } from '@tabler/icons-react';
import AuthShell from './AuthShell';
import { AuthenticatorQr, BackupCodeList, cleanCode } from './BackupCodes';
import styles from '../../styles/login.module.css';
import twoStep from '../../styles/two-step.module.css';

export type TwoStepChallenge = { step: 'code' | 'setup'; challenge: string };

type Done = { redirectTo: string; backupCodes?: string[]; backupCodesLeft?: number };

const UNREACHABLE = 'The sign-in service is not reachable. Check your connection and try again.';

async function post(path: string, body: unknown) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'That did not work. Try again.');
  return data;
}

/**
 * The step after a right password when 2-step login is on (enter the code) or required but not set
 * up yet (connect an authenticator app first). The session starts only once this step succeeds.
 */
export default function TwoStepSignIn({
  challenge,
  returnTo,
  onRestart,
}: {
  challenge: TwoStepChallenge;
  returnTo?: string;
  onRestart: () => void;
}) {
  const [done, setDone] = useState<Done | null>(null);
  const back = (
    <p className={styles.contact}>
      <button type="button" className={twoStep.switch} onClick={onRestart}>
        Back to sign in
      </button>
    </p>
  );

  if (done?.backupCodes) {
    return (
      <AuthShell
        title="Save your backup codes"
        pageTitle="2-step login"
        intro="If you lose your phone, each code lets you sign in once. Keep them somewhere safe, such as a password manager."
      >
        <div className={twoStep.saved}>
          <BackupCodeList codes={done.backupCodes} />
        </div>
        <Button
          fullWidth
          size="md"
          mt={24}
          className={styles.primary}
          onClick={() => window.location.assign(done.redirectTo)}
          rightIcon={<IconArrowRight size={15} aria-hidden />}
        >
          I&apos;ve saved them, continue
        </Button>
      </AuthShell>
    );
  }

  if (done && typeof done.backupCodesLeft === 'number') {
    const left = done.backupCodesLeft;
    return (
      <AuthShell title="You're signed in" pageTitle="2-step login">
        <Alert icon={<IconInfoCircle size={18} />} color={left <= 3 ? 'orange' : 'blue'} radius="md" mt={24}>
          You used a backup code. You have {left} {left === 1 ? 'code' : 'codes'} left.
          {left <= 3 && ' Make new ones from your profile, under Security & Password.'}
        </Alert>
        <Button
          fullWidth
          size="md"
          mt={24}
          className={styles.primary}
          onClick={() => window.location.assign(done.redirectTo)}
          rightIcon={<IconArrowRight size={15} aria-hidden />}
        >
          Continue
        </Button>
      </AuthShell>
    );
  }

  return challenge.step === 'setup' ? (
    <SetupStep challenge={challenge.challenge} returnTo={returnTo} onDone={setDone} footer={back} />
  ) : (
    <CodeStep challenge={challenge.challenge} returnTo={returnTo} onDone={setDone} footer={back} />
  );
}

function CodeStep({
  challenge,
  returnTo,
  onDone,
  footer,
}: {
  challenge: string;
  returnTo?: string;
  onDone: (done: Done) => void;
  footer: ReactNode;
}) {
  const [backup, setBackup] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = backup ? code.replace(/-/g, '').length === 10 : code.length === 6;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError('');
    try {
      const data = await post('/api/auth/login/two-step', { challenge, code, returnTo });
      if (typeof data.backupCodesLeft === 'number') onDone(data);
      else window.location.assign(data.redirectTo || '/');
    } catch (failure) {
      setError(failure instanceof TypeError ? UNREACHABLE : (failure as Error).message);
      setCode('');
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Enter your code"
      pageTitle="2-step login"
      intro={
        backup
          ? 'Enter one of the backup codes you saved when you turned on 2-step login. Each code works once.'
          : 'Open your authenticator app and enter the 6-digit code it shows for ARA Solutions.'
      }
      footer={footer}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        {error && (
          <Alert icon={<IconAlertCircle size={18} />} color="red" radius="md" role="alert">
            {error}
          </Alert>
        )}
        <TextInput
          key={backup ? 'backup' : 'app'}
          label={backup ? 'Backup code' : '6-digit code'}
          className={twoStep.codeInput}
          value={code}
          onChange={(e) => setCode(cleanCode(e.currentTarget.value, backup))}
          inputMode={backup ? 'text' : 'numeric'}
          autoComplete={backup ? 'off' : 'one-time-code'}
          autoCapitalize="off"
          spellCheck={false}
          placeholder={backup ? 'xxxxx-xxxxx' : '123456'}
          size="md"
          required
          autoFocus
        />
        <button
          type="button"
          className={twoStep.switch}
          onClick={() => {
            setBackup(!backup);
            setCode('');
            setError('');
          }}
        >
          {backup ? 'Use the code from my app' : 'Lost your phone? Use a backup code'}
        </button>
        <Button
          type="submit"
          fullWidth
          size="md"
          className={styles.primary}
          loading={busy}
          disabled={!ready}
          rightIcon={<IconArrowRight size={15} aria-hidden />}
        >
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}

function SetupStep({
  challenge,
  returnTo,
  onDone,
  footer,
}: {
  challenge: string;
  returnTo?: string;
  onDone: (done: Done) => void;
  footer: ReactNode;
}) {
  const [qr, setQr] = useState<{ qr: string; secret: string } | null>(null);
  const [loadError, setLoadError] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // each request makes a new key, so ask once
    started.current = true;
    post('/api/auth/login/two-step/setup', { challenge })
      .then(setQr)
      .catch((failure) => setLoadError(failure instanceof TypeError ? UNREACHABLE : failure.message));
  }, [challenge]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (code.length !== 6) return;
    setBusy(true);
    setError('');
    try {
      onDone(await post('/api/auth/login/two-step/enable', { challenge, code, returnTo }));
    } catch (failure) {
      setError(failure instanceof TypeError ? UNREACHABLE : (failure as Error).message);
      setCode('');
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Set up 2-step login"
      pageTitle="2-step login"
      intro="Your account needs a code from your phone as well as your password. Setting it up takes about a minute."
      footer={footer}
    >
      {loadError ? (
        <Alert icon={<IconAlertCircle size={18} />} color="red" radius="md" mt={24} role="alert">
          {loadError}
        </Alert>
      ) : !qr ? (
        <Loader size="sm" mt={28} aria-label="Preparing your QR code" />
      ) : (
        <form onSubmit={submit} noValidate>
          <ol className={twoStep.steps}>
            <li>Install an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator.</li>
            <li>
              In the app, add an account and scan this QR code.
              <AuthenticatorQr qr={qr.qr} secret={qr.secret} />
            </li>
            <li>
              Enter the 6-digit code the app shows.
              <div className={styles.form} style={{ marginTop: 12 }}>
                {error && (
                  <Alert icon={<IconAlertCircle size={18} />} color="red" radius="md" role="alert">
                    {error}
                  </Alert>
                )}
                <TextInput
                  aria-label="6-digit code"
                  className={twoStep.codeInput}
                  value={code}
                  onChange={(e) => setCode(cleanCode(e.currentTarget.value, false))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="123456"
                  size="md"
                  required
                />
              </div>
            </li>
          </ol>
          <Button
            type="submit"
            fullWidth
            size="md"
            mt={24}
            className={styles.primary}
            loading={busy}
            disabled={code.length !== 6}
            rightIcon={<IconArrowRight size={15} aria-hidden />}
          >
            Turn on and sign in
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
