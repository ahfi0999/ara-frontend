import type { ReactNode } from 'react';
import Head from 'next/head';
import styles from '../../styles/login.module.css';
import Logo from '../Logo';
import { Eyebrow } from '../ui/Patterns';
import account from '../../lib/data/account';

/** The sign-in layout: brand art on the left, one task on the right (sign in, reset, set password). */
export default function AuthShell({
  title,
  intro,
  pageTitle,
  children,
  footer,
}: {
  title: string;
  intro?: ReactNode;
  pageTitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className={styles.page}>
      {pageTitle && (
        <Head>
          <title>{`${pageTitle} · ${account.name}`}</title>
        </Head>
      )}
      <section className={styles.art} aria-label={`${account.name} learning portal`}>
        <div className={styles.brand}>
          <Logo width={112} height={56} href="/" />
        </div>
        <div className={styles.copy}>
          <Eyebrow>{account.name} learning portal</Eyebrow>
          <h1>
            Learn something new <span className={styles.underline}>every day</span>
          </h1>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.illustration} src="/img/hero-illustration.png" alt="" />
      </section>
      <section className={styles.panel} aria-labelledby="auth-title">
        <div className={styles.card}>
          <h2 id="auth-title">{title}</h2>
          {intro && <p>{intro}</p>}
          {children}
          {footer}
        </div>
      </section>
    </div>
  );
}
