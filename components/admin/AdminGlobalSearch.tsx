import { useEffect, useRef, useState } from 'react';
import { Modal, UnstyledButton } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { IconSearch, IconX } from '@tabler/icons-react';
import Link from 'next/link';
import styles from './AdminGlobalSearch.module.css';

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
  const initials = (label: string) =>
    label
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join('');
  return (
    <>
      <UnstyledButton
        onClick={() => setOpened(true)}
        aria-label="Search trainees, trainers, batches and courses"
        aria-haspopup="dialog"
        className={styles.trigger}
      >
        <IconSearch size={17} aria-hidden />
        Search
      </UnstyledButton>
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title="Search the LMS"
        size={640}
        radius="xl"
        centered={false}
        yOffset="90px"
        withCloseButton={false}
        classNames={{ content: styles.content, header: styles.header, body: styles.body }}
      >
        <div className={styles.bar}>
          <IconSearch size={20} className={styles.barIcon} aria-hidden />
          <input
            data-autofocus
            className={styles.input}
            aria-label="Search all four categories"
            placeholder="Enter a name, email, ID, batch or course"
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
          <button
            type="button"
            className={styles.close}
            aria-label="Close search"
            onClick={() => setOpened(false)}
          >
            <IconX size={16} aria-hidden />
          </button>
        </div>
        <div className={styles.results}>
          <div role="status" aria-live="polite">
            {query.trim().length < 2 ? (
              <p className={styles.note}>
                Type at least 2 characters. Use Tab to navigate results and Escape to close.
              </p>
            ) : pending ? (
              <>
                <p className={styles.note}>Searching all four categories…</p>
                <div className={styles.skeleton} aria-hidden>
                  <span />
                  <span />
                  <span />
                </div>
              </>
            ) : results.isError ? (
              <p className={styles.error}>
                Search could not load.{' '}
                <button type="button" onClick={() => results.refetch()}>
                  Retry
                </button>
              </p>
            ) : (
              <p className={styles.note}>
                {count ? `${count} results shown` : 'No matching records found.'}
              </p>
            )}
          </div>
          {ready && !results.isError && results.data && (
            <div ref={resultsRef}>
              {categories.map(({ key, label }) => (
                <section key={key} aria-label={label}>
                  <div className={styles.group}>{label}</div>
                  {results.data.groups[key].length === 0 ? (
                    <p className={styles.none}>No matches</p>
                  ) : (
                    results.data.groups[key].map((result) => (
                      <Link
                        key={result.id}
                        href={result.href}
                        className={styles.result}
                        onClick={() => setOpened(false)}
                      >
                        <span className={styles.initials} aria-hidden>
                          {initials(result.label)}
                        </span>
                        <span>
                          <strong>{result.label}</strong>
                          <small>{result.detail}</small>
                        </span>
                      </Link>
                    ))
                  )}
                  {results.data.hasMore[key] && (
                    <p className={styles.more}>More matches available. Refine your search.</p>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
