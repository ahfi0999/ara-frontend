import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Group,
  Skeleton,
  Modal,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { IconSearch } from '@tabler/icons-react';
import Link from 'next/link';

type Category = 'trainees' | 'trainers' | 'batches' | 'courses';
type Result = { id: string; label: string; detail: string; href: string };
type Response = { groups: Record<Category, Result[]>; hasMore: Record<Category, boolean> };
const categories: { key: Category; label: string }[] = [
  { key: 'trainees', label: 'Trainees' },
  { key: 'trainers', label: 'Trainers' },
  { key: 'batches', label: 'Batches' },
  { key: 'courses', label: 'Courses' },
];

export default function AdminGlobalSearch() {
  const [opened, setOpened] = useState(false);
  const [query, setQuery] = useState('');
  const [term] = useDebouncedValue(query.trim(), 400);
  const resultsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpened((current) => !current);
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const results = useQuery({
    queryKey: ['admin-global-search', term],
    enabled: opened && term.length >= 2,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/admin/search?${new URLSearchParams({ q: term })}`, {
        signal,
        cache: 'no-store',
      });
      if (!response.ok) throw new Error('Search is unavailable. Please try again.');
      return (await response.json()) as Response;
    },
    retry: false,
    staleTime: 15000,
  });
  const pending = query.trim() !== term || results.isFetching;
  const ready = query.trim().length >= 2 && !pending;
  const count = categories.reduce(
    (total, { key }) => total + (results.data?.groups[key].length || 0),
    0
  );
  return (
    <>
      <UnstyledButton
        onClick={() => setOpened(true)}
        aria-label="Search trainees, trainers, batches and courses"
        aria-haspopup="dialog"
        sx={{
          height: 44,
          padding: '0 18px',
          border: '1px solid rgba(17,19,34,.12)',
          borderRadius: 999,
          background: '#ffffff',
          color: '#4a5068',
          transition:
            'background-color var(--ui-dur-base) ease, transform var(--ui-dur-fast) var(--ui-ease-spring)',
          '&:hover': { color: 'var(--ui-text)', borderColor: 'rgba(17,19,34,.24)' },
          '&:active': { transform: 'scale(0.96)' },
        }}
      >
        <Group noWrap spacing={8}>
          <IconSearch size={17} aria-hidden />
          <Text size="sm" weight={500}>
            Search
          </Text>
        </Group>
      </UnstyledButton>
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title="Search the LMS"
        size="lg"
        radius="lg"
      >
        <Stack spacing="md">
          <TextInput
            data-autofocus
            aria-label="Search all four categories"
            placeholder="Enter a name, email, ID, batch or course"
            icon={<IconSearch size={18} />}
            value={query}
            maxLength={120}
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                resultsRef.current?.querySelector('a')?.focus();
              }
              if (event.key === 'Enter' && ready) resultsRef.current?.querySelector('a')?.click();
            }}
          />
          <Box role="status" aria-live="polite">
            {query.trim().length < 2 ? (
              <Text size="sm" color="dimmed">
                Type at least 2 characters. Use Tab to navigate results and Escape to close.
              </Text>
            ) : pending ? (
              <Stack spacing="sm">
                <Text size="sm">Searching all four categories…</Text>
                {[0, 1, 2].map((row) => (
                  <Skeleton key={row} height={58} aria-hidden />
                ))}
              </Stack>
            ) : results.isError ? (
              <Alert color="red">
                Search could not load.{' '}
                <Button variant="subtle" size="xs" onClick={() => results.refetch()}>
                  Retry
                </Button>
              </Alert>
            ) : (
              <Text size="sm" color="dimmed">
                {count ? `${count} results shown` : 'No matching records found.'}
              </Text>
            )}
          </Box>
          {ready && !results.isError && results.data && (
            <Stack ref={resultsRef} spacing="lg">
              {categories.map(({ key, label }) => (
                <Box key={key} component="section" aria-label={label}>
                  <Text size="xs" weight={700} color="dimmed" mb={6}>
                    {label}
                  </Text>
                  {results.data.groups[key].length === 0 ? (
                    <Text size="sm" color="dimmed">
                      No matches
                    </Text>
                  ) : (
                    results.data.groups[key].map((result) => (
                      <UnstyledButton
                        key={result.id}
                        component={Link}
                        href={result.href}
                        onClick={() => setOpened(false)}
                        sx={{
                          display: 'block',
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: 8,
                          '&:hover, &:focus-visible': {
                            background: '#edf5ff',
                            outline: '2px solid #b6d6fa',
                          },
                        }}
                      >
                        <Text size="sm" weight={600}>
                          {result.label}
                        </Text>
                        <Text size="xs" color="dimmed">
                          {result.detail}
                        </Text>
                      </UnstyledButton>
                    ))
                  )}
                  {results.data.hasMore[key] && (
                    <Text size="xs" color="dimmed" mt={6}>
                      More matches available. Refine your search.
                    </Text>
                  )}
                </Box>
              ))}
            </Stack>
          )}
        </Stack>
      </Modal>
    </>
  );
}
