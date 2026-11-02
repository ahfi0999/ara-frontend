'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ActionIcon } from '@mantine/core';
import { Bell, Check, RefreshCw, X } from 'lucide-react';
import styles from './Notifications.module.css';

type Item = { label: string; detail: string; href: string };
type GroupData = { title: string; count: number; items: Item[] };
type FollowUps = { count: number; items: { title: string; dueAt: string; leadNumber: string }[] };
async function read<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Notifications unavailable');
  return response.json();
}

export default function AdminNotifications() {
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
  const lms = useQuery({
    queryKey: ['dashboard-alerts'],
    staleTime: 30000,
    refetchInterval: 60000,
    retry: false,
    queryFn: ({ signal }) => read<{ groups: GroupData[] }>('/api/admin/dashboard-alerts', signal),
  });
  const crm = useQuery({
    queryKey: ['crm-follow-up-alerts'],
    staleTime: 30000,
    refetchInterval: 60000,
    retry: false,
    queryFn: ({ signal }) => read<FollowUps>('/admin/lead-management/api/dashboard-alerts', signal),
  });
  const groups: GroupData[] = [
    ...(lms.data?.groups || []),
    ...(crm.data
      ? [
          {
            title: 'Overdue lead follow-ups',
            count: crm.data.count,
            items: crm.data.items.map((item) => ({
              label: item.title,
              detail: item.dueAt
                ? `Due ${item.dueAt.slice(0, 16).replace('T', ' ')} UTC`
                : 'Follow-up due',
              href: `/admin/lead-management/records/${encodeURIComponent(item.leadNumber)}`,
            })),
          },
        ]
      : []),
  ];
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  // Panel sections: every LMS group, plus lead follow-ups (or a note when they cannot load).
  const sections: (GroupData & { unavailable?: boolean })[] = [
    ...groups,
    ...(crm.isError ? [{ title: 'Overdue lead follow-ups', count: 0, items: [], unavailable: true }] : []),
  ];
  const loading = lms.isLoading || crm.isLoading;
  const failed = lms.isError || crm.isError;
  const refresh = () => {
    void lms.refetch();
    void crm.refetch();
  };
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
            <p>Current items needing attention. Updates every minute.</p>
          </div>
          <div className={styles.headActions}>
            <ActionIcon
              aria-label="Refresh notifications"
              radius="xl"
              className={styles.roundButton}
              onClick={refresh}
              loading={lms.isFetching || crm.isFetching}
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
        {lms.isError && (
          <div role="alert" className={styles.alert}>
            LMS alerts could not load.
            <br />
            <button type="button" onClick={refresh}>
              Retry notifications
            </button>
          </div>
        )}
        {/* Every group keeps its place, so the panel reads the same with or without items. */}
        {!loading &&
          sections.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <div className={styles.groupHead}>
                {group.title}
                <span className={styles.groupCount}>{group.unavailable ? '–' : group.count}</span>
              </div>
              {group.unavailable ? (
                <p role="alert" className={styles.groupNote}>
                  Could not load right now.{' '}
                  <button type="button" onClick={refresh}>
                    Retry
                  </button>
                </p>
              ) : (
                group.count === 0 && (
                  <p className={styles.groupNote}>
                    <Check size={14} aria-hidden /> Nothing right now
                  </p>
                )
              )}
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
