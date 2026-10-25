'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@auth0/nextjs-auth0/client';
import { useQuery } from '@tanstack/react-query';
import { ActionIcon, Alert, Badge, Button, Group, Stack, Text } from '@mantine/core';
import { Bell, RefreshCw, X } from 'lucide-react';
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
  const groups: GroupData[] = [{ title: 'Your training updates', count: items.length, items }];
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  const loading = alerts.isLoading;
  const failed = alerts.isError;
  const refresh = () => {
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
        onClick={() => setOpened((value) => !value)}
        sx={{
          position: 'relative',
          background: '#fff',
          borderColor: 'rgba(17,19,34,.12)',
          color: '#4a5068',
        }}
      >
        <Bell size={19} aria-hidden />
        {total > 0 && (
          <Badge
            size="xs"
            color="red"
            variant="filled"
            aria-hidden
            sx={{ position: 'absolute', right: -5, top: -4, pointerEvents: 'none' }}
          >
            {total > 99 ? '99+' : total}
          </Badge>
        )}
      </ActionIcon>
      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-label="Notifications"
        className="learner-notifications-dialog"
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
        style={{
          position: 'fixed',
          left: 'auto',
          bottom: 'auto',
          margin: 0,
          width: 380,
          boxSizing: 'border-box',
          maxWidth: 'calc(100vw - 24px)',
          overflowY: 'auto',
          padding: 16,
          border: '1px solid #e5e7eb',
          borderRadius: 16,
          background: '#fff',
          color: '#172b3a',
          boxShadow: '0 12px 36px rgba(17,19,34,.16)',
        }}
      >
        <style>{'.learner-notifications-dialog::backdrop { background: transparent; }'}</style>
        <Group position="apart" mb="xs">
          <Text weight={600}>Notifications</Text>
          <Group spacing={4}>
            <ActionIcon
              aria-label="Refresh notifications"
              onClick={refresh}
              loading={alerts.isFetching}
            >
              <RefreshCw size={16} />
            </ActionIcon>
            <ActionIcon aria-label="Close notifications" onClick={() => setOpened(false)}>
              <X size={18} />
            </ActionIcon>
          </Group>
        </Group>
        <Text size="xs" color="dimmed" mb="md">
          Your access reminders and available certificates. Updates every minute.
        </Text>
        {loading && (
          <Text role="status" size="sm">
            Loading notifications…
          </Text>
        )}
        {failed && (
          <Alert color="orange" role="alert" mb="sm">
            Training updates could not load.
            <Button variant="subtle" size="xs" onClick={refresh}>
              Retry notifications
            </Button>
          </Alert>
        )}
        {!loading && !failed && total === 0 && (
          <Stack align="center" spacing="xs" py="xl">
            <Bell size={28} color="#7c8498" aria-hidden />
            <Text weight={500}>You're all caught up</Text>
            <Text size="sm" color="dimmed" align="center">
              No access reminders or certificates need attention.
            </Text>
          </Stack>
        )}
        <Stack spacing="md">
          {groups
            .filter((group) => group.count > 0)
            .map((group) => (
              <section key={group.title} aria-label={group.title}>
                <Group position="apart" mb="xs">
                  <Text size="sm" weight={600}>
                    {group.title}
                  </Text>
                  <Badge size="sm">{group.count}</Badge>
                </Group>
                <Stack spacing={6}>
                  {group.items.map((item, index) => (
                    <Link
                      key={`${item.href}-${index}`}
                      href={item.href}
                      onClick={() => setOpened(false)}
                      style={{
                        display: 'block',
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: '#f5f6fa',
                        color: '#172b3a',
                        textDecoration: 'none',
                      }}
                    >
                      <Text size="sm" weight={500}>
                        {item.label}
                      </Text>
                      <Text size="xs" color="dimmed">
                        {item.detail}
                      </Text>
                    </Link>
                  ))}
                </Stack>
                {group.count > group.items.length && (
                  <Text size="xs" color="dimmed" mt={6}>
                    Showing {group.items.length} of {group.count}.
                  </Text>
                )}
              </section>
            ))}
        </Stack>
      </dialog>
    </>
  );
}
