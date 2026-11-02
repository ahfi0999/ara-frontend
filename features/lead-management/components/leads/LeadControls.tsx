'use client';

import { useEffect, useId, useRef } from 'react';
import { ActionIcon, Group, NativeSelect, NativeSelectProps, Title } from '@mantine/core';
import { IconChevronDown, IconX } from '@tabler/icons-react';

// Native controls avoid Mantine 6's legacy element.ref reads in App Router.
export function LeadSelect({
  data,
  value,
  onChange,
  clearable,
  placeholder,
  ...props
}: Omit<NativeSelectProps, 'data' | 'value' | 'onChange'> & {
  data: (string | { value: string; label: string })[];
  value: string | null;
  onChange: (value: string | null) => void;
  clearable?: boolean;
  placeholder?: string;
}) {
  return (
    <NativeSelect
      rightSection={<IconChevronDown size={16} aria-hidden />}
      {...props}
      value={value ?? ''}
      onChange={(event) => onChange(event.currentTarget.value || null)}
      data={[
        { value: '', label: placeholder || 'Choose an option', disabled: !clearable },
        ...data.map((item) => (typeof item === 'string' ? { value: item, label: item } : item)),
      ]}
    />
  );
}

export function LeadModal({
  opened,
  onClose,
  title,
  size,
  closeOnEscape = true,
  closeOnClickOutside = true,
  children,
}: {
  opened: boolean;
  onClose: () => void;
  title: string;
  size?: string;
  closeOnEscape?: boolean;
  closeOnClickOutside?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!opened) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      previous?.focus();
    };
  }, [opened]);
  if (!opened) return null;
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="lead-dialog"
      style={{
        width: size === 'lg' ? 720 : 520,
        maxWidth: 'calc(100vw - 32px)',
        maxHeight: '90vh',
        overflowY: 'auto',
        padding: 28,
        border: '1px solid var(--ui-border)',
        borderRadius: 'var(--ui-radius-dialog, 28px)',
        background: 'var(--ui-surface)',
        color: 'var(--ui-text)',
        boxShadow: 'var(--ui-shadow-overlay)',
        margin: 'auto',
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (closeOnEscape) onClose();
      }}
      onMouseDown={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          closeOnClickOutside &&
          event.target === event.currentTarget &&
          (event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom)
        )
          onClose();
      }}
    >
      <style>
        {
          '.lead-dialog::backdrop { background: rgba(17, 19, 34, .18); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }'
        }
      </style>
      <Group
        position="apart"
        align="flex-start"
        noWrap
        mb="lg"
        pb="md"
        style={{ borderBottom: '1px solid var(--ui-border)' }}
      >
        <Title
          id={titleId}
          order={2}
          style={{ fontFamily: 'var(--ui-display)', fontSize: 22, fontWeight: 600 }}
        >
          {title}
        </Title>
        <ActionIcon
          variant="default"
          radius="xl"
          size={38}
          aria-label="Close"
          disabled={!closeOnEscape}
          onClick={onClose}
        >
          <IconX size={18} aria-hidden="true" />
        </ActionIcon>
      </Group>
      {children}
    </dialog>
  );
}
