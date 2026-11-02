import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Modal, Pagination } from '@mantine/core';
import { IconClock, IconPlus } from '@tabler/icons-react';
import { confirmAction } from '../../lib/confirm-action';
import Link from 'next/link';
import type { TraineeDirectoryEntry } from '../../types/backend';
import { UserStatusBadge } from './UserStatusFilter';
import DirectoryStatusTabs from './DirectoryStatusTabs';
import TraineeProfilePanel from './TraineeProfilePanel';
import { SearchField, EmptyState, LoadingState, ErrorState } from '../ui/Patterns';
import PersonAvatar from './PersonAvatar';
import usePersistentState from '../../lib/use-persistent-state';
import styles from './People.module.css';
import ProfileDialogTitle from './ProfileDialogTitle';
import { dialogClassNames } from './admin-dialog';

const PAGE_SIZE = 10;

export default function TraineeList({
  initialData,
  initialSearch = '',
  initialStatus = '',
  onStatusChanged,
  searchOpen = true,
  showActions = true,
}: {
  initialData?: TraineeDirectoryEntry[];
  initialSearch?: string;
  initialStatus?: string;
  onStatusChanged?: () => void;
  searchOpen?: boolean;
  showActions?: boolean;
}) {
  const queryClient = useQueryClient();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = usePersistentState('trainees:search', initialSearch);
  const [status, setStatus] = usePersistentState('trainees:status', initialStatus);
  const [page, setPage] = usePersistentState('trainees:page', 1);
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  // A deep link (?search= / ?status=) wins over the filters kept from an earlier visit.
  const firstRun = useRef(true);
  useEffect(() => {
    const deepLinked = Boolean(initialSearch || initialStatus);
    if (firstRun.current && !deepLinked) {
      firstRun.current = false;
      return;
    }
    firstRun.current = false;
    setSearch(initialSearch);
    setStatus(initialStatus);
    setPage(1);
  }, [initialSearch, initialStatus, setSearch, setStatus, setPage]);
  const query = useQuery({
    queryKey: ['trainee-directory'],
    initialData,
    staleTime: 15000,
    queryFn: async ({ signal }) => {
      const response = await fetch('/api/admin/trainees', { signal, cache: 'no-store' });
      if (!response.ok) throw new Error('Could not load trainees');
      return (await response.json()) as TraineeDirectoryEntry[];
    },
    retry: false,
  });
  const trainees = query.data || [];
  const selectedRow = trainees.find((row) => row.email === selectedEmail);
  const term = search.trim().toLowerCase();
  const matching = trainees.filter((row) =>
    [row.name, row.email, row.traineeId, row.id].some((value) =>
      (value || '').toLowerCase().includes(term)
    )
  );
  const filtered = matching.filter((row) => !status || row.status === status);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  async function toggleBlocked(row: TraineeDirectoryEntry) {
    const blocked = !(row.identityBlocked ?? row.status === 'Blocked');
    if (
      !(await confirmAction(
        `${blocked ? 'Block' : 'Unblock'} ${
          row.email
        }? This changes whether the account can sign in.`,
        blocked ? 'Block' : 'Unblock',
        blocked ? 'Block trainee?' : 'Unblock trainee?'
      ))
    )
      return;
    setPendingId(row.id);
    setActionError('');
    try {
      const response = await fetch('/api/users/block', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: row.id, blocked }),
      });
      if (!response.ok) throw new Error('Unable to change account access. Please try again.');
      await Promise.all(
        [
          'trainee-directory',
          'users-with-roles',
          'admin-global-search',
          'user-activity',
          'trainee-management',
          'dashboard-alerts',
        ].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))
      );
      onStatusChanged?.();
    } catch {
      setActionError('Unable to change account access. Please try again.');
    } finally {
      setPendingId(null);
    }
  }
  return (
    <section aria-label="Trainees">
      {showActions && (
        <div className={styles.cardHead}>
          <div>
            <h2 className={styles.cardTitle}>
              Trainees <span className={styles.countPill}>{filtered.length}</span>
            </h2>
          </div>
          <Button
            component={Link}
            href="/admin/trainees/create-user"
            leftIcon={<IconPlus size={16} />}
          >
            Add
          </Button>
        </div>
      )}
      <div className={styles.toolbar}>
        <DirectoryStatusTabs
          rows={matching}
          includeCompleted
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <div className={styles.toolbarEnd}>
          {(searchOpen || Boolean(search)) && (
            <div className={styles.toolbarSearch}>
              <SearchField
                id="trainee-search"
                aria-label="Search trainees"
                placeholder="Search ID, name or email"
                autoFocus={!showActions && !search}
                value={search}
                onChange={(event) => {
                  setSearch(event.currentTarget.value);
                  setPage(1);
                }}
              />
            </div>
          )}
          {(search || status) && (
            <Button
              variant="subtle"
              onClick={() => {
                setSearch('');
                setStatus('');
                setPage(1);
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </div>
      {actionError && (
        <Alert color="red" role="alert" mb="md">
          {actionError}
        </Alert>
      )}
      {query.isError ? (
        <ErrorState message="Unable to load trainees." onRetry={() => void query.refetch()} />
      ) : query.isLoading ? (
        <LoadingState label="Loading trainees" />
      ) : (
        <>
          <div className={styles.peopleList}>
            {visible.map((row) => {
              const isBlocked = row.identityBlocked ?? row.status === 'Blocked';
              const progress = row.progressPct ?? 0;
              return (
                <article key={row.id} className={styles.person}>
                  <PersonAvatar name={row.name} />
                  <div className={styles.personMain}>
                    <div className={styles.personName}>
                      {row.name} <UserStatusBadge status={row.status} />
                    </div>
                    <div className={styles.personEmail}>
                      {row.email} · {row.traineeId || 'ID not assigned'}
                    </div>
                  </div>
                  <div className={styles.statMini}>
                    <span className={styles.statMiniLabel}>Courses</span>
                    <strong>{row.enrolled}</strong>
                  </div>
                  <div className={styles.statMini}>
                    <span className={styles.statMiniLabel}>Certificates</span>
                    <strong>{row.trainingCertificates}</strong>
                  </div>
                  <div className={styles.statMini}>
                    <span className={styles.statMiniLabel}>Progress</span>
                    {progress > 0 ? (
                      <strong aria-label={`${row.name} progress ${progress}%`}>{progress}%</strong>
                    ) : (
                      <span className={styles.stateNote}>
                        <IconClock size={15} stroke={2} aria-hidden="true" />
                        Not started
                      </span>
                    )}
                  </div>
                  <div className={styles.personActions}>
                    <Button
                      variant="default"
                      size="sm"
                      className={styles.btnSm}
                      onClick={() => setSelectedEmail(row.email)}
                      aria-label={`View profile for ${row.name}`}
                    >
                      View profile
                    </Button>
                    <Button
                      component={Link}
                      href={`/admin/trainees/manage-user?${new URLSearchParams({
                        email: row.email,
                      })}`}
                      size="sm"
                      variant="default"
                      className={styles.btnSm}
                    >
                      Manage
                    </Button>
                    <Button
                      size="sm"
                      variant="subtle"
                      color={isBlocked ? 'blue' : 'red'}
                      className={`${styles.btnSm} ${styles.ghostSm} ${
                        isBlocked ? '' : styles.dangerText
                      }`}
                      loading={pendingId === row.id}
                      disabled={pendingId !== null}
                      onClick={() => toggleBlocked(row)}
                    >
                      {isBlocked ? 'Unblock' : 'Block'}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
          {visible.length === 0 && (
            <EmptyState
              title="No trainees match these filters."
              description="Try another name or clear the status filter."
            />
          )}
          <div className={styles.pager}>
            <span className={styles.pagerInfo}>
              {filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–
              {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} trainees
            </span>
            {filtered.length > PAGE_SIZE && (
              <Pagination
                value={currentPage}
                onChange={setPage}
                total={Math.ceil(filtered.length / PAGE_SIZE)}
                getControlProps={(control) =>
                  control === 'previous'
                    ? { 'aria-label': 'Previous page' }
                    : control === 'next'
                    ? { 'aria-label': 'Next page' }
                    : {}
                }
              />
            )}
          </div>
        </>
      )}
      <Modal
        opened={Boolean(selectedEmail)}
        onClose={() => setSelectedEmail(null)}
        title={
          selectedRow ? (
            <ProfileDialogTitle
              title={selectedRow.name}
              name={selectedRow.name}
              meta={
                <>
                  {selectedRow.email}
                  <span className={styles.tag}>{selectedRow.traineeId || 'ID not assigned'}</span>
                </>
              }
            />
          ) : (
            'Trainee profile'
          )
        }
        size={880}
        classNames={dialogClassNames}
      >
        {selectedEmail && (
          <TraineeProfilePanel key={selectedEmail} email={selectedEmail} showHead={!selectedRow} />
        )}
      </Modal>
    </section>
  );
}
