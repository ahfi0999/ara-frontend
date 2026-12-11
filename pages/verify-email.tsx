import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Alert, Loader } from '@mantine/core';
import { IconAlertCircle, IconCircleCheck } from '@tabler/icons-react';
import styles from '../styles/login.module.css';
import AuthShell from '../components/auth/AuthShell';

/** Opened from the "Confirm your email address" email. The token is in the URL fragment. */
export default function VerifyEmailPage() {
  const [state, setState] = useState<{ done?: string; error?: string }>({});
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token') || '';
    window.history.replaceState(null, '', window.location.pathname);
    if (!token) {
      setState({ error: 'This page needs the link from your email. Open the email and use its button.' });
      return;
    }
    fetch('/api/auth/email/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async response => {
        const data = await response.json().catch(() => ({}));
        setState(response.ok ? { done: data.email } : { error: data.error || 'This link is invalid or has expired.' });
      })
      .catch(() => setState({ error: 'The sign-in service is not reachable. Check your connection and reload.' }));
  }, []);

  const back = (
    <p className={styles.contact}>
      <Link href="/" className={styles.forgot}>
        Go to the learning portal
      </Link>
    </p>
  );

  if (state.done) {
    return (
      <AuthShell title="Email confirmed" pageTitle="Confirm email" footer={back}>
        <Alert icon={<IconCircleCheck size={18} />} color="teal" radius="md" mt={24}>
          <strong>{state.done}</strong> is confirmed as your email address.
        </Alert>
      </AuthShell>
    );
  }
  if (state.error) {
    return (
      <AuthShell title="This link does not work" pageTitle="Confirm email" footer={back}>
        <Alert icon={<IconAlertCircle size={18} />} color="red" radius="md" mt={24}>
          {state.error}
        </Alert>
        <p className={styles.hint}>You can send a new link from your profile page.</p>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Confirming your email" pageTitle="Confirm email">
      <Loader size="sm" mt={28} aria-label="Confirming your email" />
    </AuthShell>
  );
}
