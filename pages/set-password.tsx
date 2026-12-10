import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Alert, Button, Loader, PasswordInput } from '@mantine/core';
import { IconAlertCircle, IconArrowRight } from '@tabler/icons-react';
import styles from '../styles/login.module.css';
import AuthShell from '../components/auth/AuthShell';
import TwoStepSignIn, { type TwoStepChallenge } from '../components/auth/TwoStepSignIn';

type LinkInfo = { name: string; email: string; purpose: 'account_setup' | 'password_reset' };
const MIN = 8;

/** Opened from the welcome email (new account) or the reset email. The token is in the URL fragment,
 *  which browsers never send to servers or put in Referer headers. */
export default function SetPasswordPage() {
  const [token, setToken] = useState('');
  const [info, setInfo] = useState<LinkInfo | null>(null);
  const [linkError, setLinkError] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [twoStep, setTwoStep] = useState<TwoStepChallenge | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // development runs effects twice; the token is read once
    started.current = true;
    const value = new URLSearchParams(window.location.hash.slice(1)).get('token') || '';
    // Keep the token in memory only; the address bar no longer shows it.
    window.history.replaceState(null, '', window.location.pathname);
    if (!value) {
      setLinkError('This page needs the link from your email. Open the email and use its button.');
      return;
    }
    setToken(value);
    fetch('/api/auth/password/link-info', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: value }),
    })
      .then(async response => {
        const data = await response.json().catch(() => ({}));
        if (response.ok) setInfo(data as LinkInfo);
        else setLinkError(data.error || 'This link is invalid or has expired.');
      })
      .catch(() => setLinkError('The sign-in service is not reachable. Check your connection and reload.'));
  }, []);

  const tooShort = password.length > 0 && password.length < MIN;
  const mismatch = confirm.length > 0 && confirm !== password;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password.length < MIN || password !== confirm) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/password/set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || 'The password could not be saved. Try again.');
        setBusy(false);
        return;
      }
      if (data.twoStep) {
        // The password is saved; 2-step login is on (or required), so the code comes next.
        setTwoStep({ step: data.twoStep, challenge: data.challenge });
        return;
      }
      window.location.assign(data.redirectTo || '/');
    } catch {
      setError('The sign-in service is not reachable. Check your connection and try again.');
      setBusy(false);
    }
  }

  const back = (
    <p className={styles.contact}>
      <Link href="/" className={styles.forgot}>
        Back to sign in
      </Link>
    </p>
  );

  if (twoStep) {
    // The link is used up; going back means signing in with the new password.
    return <TwoStepSignIn challenge={twoStep} onRestart={() => window.location.assign('/?reason=password-set')} />;
  }

  if (linkError) {
    return (
      <AuthShell title="This link does not work" pageTitle="Set password" footer={back}>
        <Alert icon={<IconAlertCircle size={18} />} color="red" radius="md" mt={24}>
          {linkError}
        </Alert>
        <p className={styles.hint}>
          Links work only once and expire after a while. <Link href="/forgot-password">Ask for a new link</Link>.
        </p>
      </AuthShell>
    );
  }

  if (!info) {
    return (
      <AuthShell title="Checking your link" pageTitle="Set password">
        <Loader size="sm" mt={28} aria-label="Checking your link" />
      </AuthShell>
    );
  }

  const welcome = info.purpose === 'account_setup';
  return (
    <AuthShell
      title={welcome ? 'Set your password' : 'Choose a new password'}
      pageTitle="Set password"
      intro={welcome ? 'Your learning account is ready. Choose a password to finish setting it up.' : undefined}
      footer={back}
    >
      <div className={styles.account}>
        <strong>{info.name}</strong>
        {info.email}
      </div>
      <form className={styles.form} onSubmit={submit} noValidate>
        {error && (
          <Alert icon={<IconAlertCircle size={18} />} color="red" radius="md" role="alert">
            {error}
          </Alert>
        )}
        {/* Lets password managers save the new password against the right account. */}
        <input type="email" name="username" autoComplete="username" value={info.email} readOnly hidden />
        <div>
          <PasswordInput
            label="New password"
            autoComplete="new-password"
            value={password}
            onChange={e => setPassword(e.currentTarget.value)}
            size="md"
            required
            autoFocus
            error={tooShort ? `Use at least ${MIN} characters.` : undefined}
          />
          {!tooShort && <p className={styles.rules}>At least {MIN} characters. A short sentence is easy to remember.</p>}
        </div>
        <PasswordInput
          label="Type it again"
          autoComplete="new-password"
          value={confirm}
          onChange={e => setConfirm(e.currentTarget.value)}
          size="md"
          required
          error={mismatch ? 'The two passwords are not the same.' : undefined}
        />
        <Button
          type="submit"
          fullWidth
          size="md"
          className={styles.primary}
          loading={busy}
          disabled={password.length < MIN || password !== confirm}
          rightIcon={<IconArrowRight size={15} aria-hidden />}
        >
          {welcome ? 'Save and sign in' : 'Save new password'}
        </Button>
      </form>
    </AuthShell>
  );
}
