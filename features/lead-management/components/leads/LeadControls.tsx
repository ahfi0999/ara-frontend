'use client';

import { useEffect, useId, useRef } from 'react';
import { Button, Group, NativeSelect, NativeSelectProps, Title } from '@mantine/core';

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
        width: size === 'lg' ? 680 : 480,
        maxWidth: 'calc(100vw - 32px)',
        maxHeight: '90vh',
        overflowY: 'auto',
        padding: 24,
        border: 0,
        borderRadius: 16,
        background: 'white',
        color: '#172b3a',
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
      <Group position="apart" mb="lg">
        <Title id={titleId} order={3}>
          {title}
        </Title>
        <Button variant="subtle" compact disabled={!closeOnEscape} onClick={onClose}>
          Close
        </Button>
      </Group>
      {children}
    </dialog>
  );
}
