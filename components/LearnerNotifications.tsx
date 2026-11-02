'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@auth0/nextjs-auth0/client';
import { useQuery } from '@tanstack/react-query';
import { ActionIcon } from '@mantine/core';
import { Bell, Check, RefreshCw, X } from 'lucide-react';
import styles from './admin/Notifications.module.css';
import useRABC from '../hooks/useRABC';
import type { TraineeTrainingProgram } from '../types/backend';

type Item = { label: string; detail: string; href: string };
type GroupData = { title: string; count: number; items: Item[] };
async function read<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Notifications unavailable');
  return response.json();
}

export default function LearnerNotifications() {
  const [opened, setOpened] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogId = useId();
  useEffect(() => {
    if (!opened) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const position = () => {
      const anchor = triggerRef.current?.getBoundingClientRect();
      if (!anchor) return;
      dialog.style.top = `${Math.min(anchor.bottom + 8, window.innerHeight - 80)}px`;
      const width = Math.min(380, window.innerWidth - 24);
      dialog.style.right = `${Math.min(
        window.innerWidth - width - 12,
        Math.max(12, window.innerWidth - anchor.right)
      )}px`;
      dialog.style.maxHeight = `${Math.max(60, window.innerHeight - anchor.bottom - 20)}px`;
    };
    position();
    dialog.showModal();
    window.addEventListener('resize', position);
    return () => {
      window.removeEventListener('resize', position);
      dialog.close();
      triggerRef.current?.focus();
    };
  }, [opened]);
  const rabc = useRABC();
  const { user } = useUser();
  const enabled = rabc.check('read:my-training');
  const alerts = useQuery({
    queryKey: ['learner-training-notifications', user?.sub],
    staleTime: 30000,
    refetchInterval: 60000,
    retry: false,
    enabled: enabled && Boolean(user?.sub),
    queryFn: ({ signal }) =>
      read<{ trainingPrograms: TraineeTrainingProgram[] }>('/api/learner/training', signal),
  });
  const now = Date.now();
  const items: Item[] = (alerts.data?.trainingPrograms || []).flatMap((program) => {
    const entries: Item[] = [];
    if (program.accessRestricted)
      entries.push({
        label: 'Training access needs attention',
        detail: program.title + ': contact your training administrator.',
        href: '/my-training',
      });
    else if (
      program.expiresAt &&
      Date.parse(program.expiresAt) > now &&
      Date.parse(program.expiresAt) - now <= 30 * 86400000
    )
      entries.push({
        label: 'Training access ends soon',
        detail: program.title + ' - ' + new Date(program.expiresAt).toLocaleDateString(),
        href: '/my-training',
      });
    if (program.trainingCertificateSerial)
      entries.push({ label: 'Certificate available', detail: program.title, href: '/my-training' });
    return entries;
  });
  // Announcements from the trainers of the learner's batches (last 14 days). Optional:
  // if they cannot load, the training updates above still show.
  const notices = useQuery({
    queryKey: ['learner-announcements', user?.sub],
    staleTime: 30000,
    refetchInterval: 60000,
    retry: false,
    enabled: enabled && Boolean(user?.sub),
    queryFn: ({ signal }) =>
      read<{ items: { id: number; title: string; authorName: string; batchName?: string; createdAt: string }[] }>(
        '/api/learner/announcements',
        signal
      ),
  });
  const announcements: Item[] = (notices.data?.items || [])
    .filter((item) => now - Date.parse(item.createdAt) <= 14 * 86400000)
    .map((item) => ({
      label: item.title,
      detail: `${item.authorName}${item.batchName ? ' · ' + item.batchName : ''}`,
      href: '/dashboard#announcements',
    }));
  const groups: GroupData[] = [
    { title: 'From your trainers', count: announcements.length, items: announcements.slice(0, 5) },
    { title: 'Your training updates', count: items.length, items },
  ];
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  const loading = alerts.isLoading;
  const failed = alerts.isError;
  const refresh = () => {
    void notices.refetch();
    void alerts.refetch();
  };
  if (!enabled) return null;
  return (
    <>
      <ActionIcon
        ref={triggerRef}
        aria-controls={dialogId}
        aria-label={total ? `Notifications, ${total} need attention` : 'Notifications'}
        aria-expanded={opened}
        aria-haspopup="dialog"
        size={44}
        radius="xl"
        variant="default"
        className={styles.trigger}
        onClick={() => setOpened((value) => !value)}
      >
        <Bell size={19} aria-hidden />
        {total > 0 && (
          <span className={styles.count} aria-hidden>
            {total > 99 ? '99+' : total}
          </span>
        )}
      </ActionIcon>
      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-label="Notifications"
        className={styles.panel}
        onCancel={(event) => {
          event.preventDefault();
          setOpened(false);
        }}
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.target === event.currentTarget &&
            (event.clientX < rect.left ||
              event.clientX > rect.right ||
              event.clientY < rect.top ||
              event.clientY > rect.bottom)
          )
            setOpened(false);
        }}
      >
        <div className={styles.head}>
          <div>
            <h2>Notifications</h2>
            <p>Trainer announcements, access reminders and certificates. Updates every minute.</p>
          </div>
          <div className={styles.headActions}>
            <ActionIcon
              aria-label="Refresh notifications"
              radius="xl"
              className={styles.roundButton}
              onClick={refresh}
              loading={alerts.isFetching}
            >
              <RefreshCw size={15} />
            </ActionIcon>
            <ActionIcon
              aria-label="Close notifications"
              radius="xl"
              className={styles.roundButton}
              onClick={() => setOpened(false)}
            >
              <X size={16} />
            </ActionIcon>
          </div>
        </div>
        {loading && (
          <p role="status" className={styles.status}>
            Loading notifications…
          </p>
        )}
        {failed && (
          <div role="alert" className={styles.alert}>
            Training updates could not load.
            <br />
            <button type="button" onClick={refresh}>
              Retry notifications
            </button>
          </div>
        )}
        {!loading && !failed && total === 0 && (
          <div className={styles.empty}>
            <span className={styles.emptyIcon} aria-hidden>
              <Check size={22} />
            </span>
            <strong>You're all caught up</strong>
            <span>No access reminders or certificates need attention.</span>
          </div>
        )}
        {groups
          .filter((group) => group.count > 0)
          .map((group) => (
            <section key={group.title} aria-label={group.title}>
              <div className={styles.groupHead}>
                {group.title}
                <span className={styles.groupCount}>{group.count}</span>
              </div>
              {group.items.map((item, index) => (
                <Link
                  key={`${item.href}-${index}`}
                  href={item.href}
                  className={styles.item}
                  onClick={() => setOpened(false)}
                >
                  <span className={styles.itemIcon} aria-hidden>
                    <Bell size={17} />
                  </span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.detail}</small>
                  </span>
                </Link>
              ))}
              {group.count > group.items.length && (
                <p className={styles.more}>
                  Showing {group.items.length} of {group.count}.
                </p>
              )}
            </section>
          ))}
      </dialog>
    </>
  );
}
