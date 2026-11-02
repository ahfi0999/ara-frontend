import { useState, type ReactNode } from 'react';
import { Button, Group, Stack, Text, TextInput } from '@mantine/core';
import { ChevronDown } from 'lucide-react';
import css from './BatchPicker.module.css';

type Option = { value: string; label: string };
export default function BatchPicker({
  label,
  options,
  selected,
  onChange,
  multiple = false,
  disabled = false,
  labelAction,
}: {
  label: string;
  options: Option[];
  selected: string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  /** Optional control shown at the right of the label, e.g. "+ Create course". */
  labelAction?: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const matches = options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(matches.length / 10));
  const current = Math.min(page, pages - 1);
  return (
    <Stack spacing={8}>
      <Group position="apart" spacing="xs" noWrap>
        <Text className={css.label}>
          {label}
          {!multiple && <span> *</span>}
        </Text>
        {labelAction}
      </Group>
      <div className={css.box} data-single={!multiple || undefined} data-disabled={disabled || undefined}>
        {selected.map((value) => (
          <button
            key={value}
            type="button"
            className={css.chip}
            disabled={disabled}
            aria-label={`Remove ${options.find((o) => o.value === value)?.label || value}`}
            onClick={() => onChange(selected.filter((id) => id !== value))}
          >
            {options.find((o) => o.value === value)?.label || value} {!disabled && '×'}
          </button>
        ))}
        {!disabled && (
          <TextInput
            variant="unstyled"
            className={css.search}
            aria-label={`Search ${label.toLowerCase()}`}
            placeholder={`Search ${label.toLowerCase()}...`}
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.currentTarget.value);
              setPage(0);
              setOpen(true);
            }}
          />
        )}
        {!multiple && !disabled && <ChevronDown size={16} className={css.chevron} aria-hidden />}
      </div>
      {!disabled && (
        <>
          {open && (
            <Stack
              spacing={4}
              p="xs"
              style={{
                border: '1px solid var(--ui-border)',
                borderRadius: 16,
                background: 'var(--ui-surface)',
                boxShadow: 'var(--ui-shadow-card)',
              }}
            >
              {matches.slice(current * 10, current * 10 + 10).map((o) => (
                <Button
                  key={o.value}
                  variant={selected.includes(o.value) ? 'light' : 'subtle'}
                  styles={{
                    inner: {
                      justifyContent: 'flex-start',
                      whiteSpace: 'normal',
                      textAlign: 'left',
                    },
                    root: { height: 'auto', minHeight: 36 },
                  }}
                  aria-pressed={selected.includes(o.value)}
                  onClick={() => {
                    onChange(
                      multiple
                        ? selected.includes(o.value)
                          ? selected.filter((id) => id !== o.value)
                          : [...selected, o.value]
                        : [o.value]
                    );
                    if (!multiple) {
                      setOpen(false);
                      setQuery('');
                    }
                  }}
                >
                  {selected.includes(o.value) ? '✓ ' : ''}
                  {o.label}
                </Button>
              ))}
              {!matches.length && (
                <Text size="sm" p="xs">
                  No matches found. Try another search.
                </Text>
              )}
              <Group position="apart">
                <Text size="xs" color="dimmed">
                  {matches.length} results
                </Text>
                <Group spacing="xs">
                  <Button
                    size="xs"
                    variant="subtle"
                    disabled={current === 0}
                    onClick={() => setPage(current - 1)}
                  >
                    Previous
                  </Button>
                  <Text size="xs">
                    {current + 1} / {pages}
                  </Text>
                  <Button
                    size="xs"
                    variant="subtle"
                    disabled={current + 1 >= pages}
                    onClick={() => setPage(current + 1)}
                  >
                    Next
                  </Button>
                  <Button size="xs" variant="subtle" onClick={() => setOpen(false)}>
                    Done
                  </Button>
                </Group>
              </Group>
            </Stack>
          )}
        </>
      )}
    </Stack>
  );
}
