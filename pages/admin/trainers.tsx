import { useEffect, useState } from 'react';
import Link from 'next/link';
import { withPageAuthRequired } from '../../lib/page-auth';
import {
  Group,
  Modal,
  Pagination,
  SimpleGrid,
  TextInput,
  Button,
  Checkbox,
  MultiSelect,
  Stack,
  Text,
  Textarea,
} from '@mantine/core';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import AdminLayout from '../../layouts/admin-layout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import { UserStatusBadge } from '../../components/admin/UserStatusFilter';
import DirectoryStatusTabs from '../../components/admin/DirectoryStatusTabs';
import TrainerProfileDetails, {
  TrainerDirectoryEntry,
} from '../../components/admin/TrainerProfileDetails';
import { IconPlus, IconSearch } from '@tabler/icons-react';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';
import AssignmentWarnings from '../../components/admin/AssignmentWarnings';
import UserActivity from '../../components/admin/UserActivity';
import { SearchField, EmptyState } from '../../components/ui/Patterns';
import PersonAvatar from '../../components/admin/PersonAvatar';
import usePersistentState from '../../lib/use-persistent-state';
import styles from '../../components/admin/People.module.css';
import ProfileDialogTitle from '../../components/admin/ProfileDialogTitle';
import { dialogClassNames } from '../../components/admin/admin-dialog';

const PAGE_SIZE = 10;
// Selected values as soft navy chips, like the design.
const chipStyles = {
  value: { background: 'var(--ui-primary-soft)', color: 'var(--ui-primary)', fontWeight: 600 },
};

type Profile = {
  userId: string;
  bio: string;
  expertise: string[];
  active: boolean;
  programAssignments: { trainingProgramId: number }[];
  batchAssignments: { trainingBatchId: number }[];
};
type Props = {
  trainers: TrainerDirectoryEntry[];
  programs: { value: string; label: string }[];
  batches: { value: string; label: string }[];
  profiles: Profile[];
};

export default function TrainersPage({ trainers, programs, batches, profiles }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [bio, setBio] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [expertise, setExpertise] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [programIds, setProgramIds] = useState<string[]>([]);
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = usePersistentState('trainers:search', '');
  const [status, setStatus] = usePersistentState('trainers:status', '');
  const [searchOpen, setSearchOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [page, setPage] = usePersistentState('trainers:page', 1);
  // A search kept from an earlier visit stays visible.
  useEffect(() => {
    if (search) setSearchOpen(true);
  }, [search]);
  const requestedUserId = typeof router.query.userId === 'string' ? router.query.userId : '';
  useEffect(() => {
    if (requestedUserId && trainers.some((trainer) => trainer.value === requestedUserId))
      setUserId(requestedUserId);
  }, [requestedUserId, trainers]);
  const matching = trainers.filter((trainer) =>
    [trainer.label, trainer.value, trainer.email, trainer.phone].some((value) =>
      (value || '').toLowerCase().includes(search.trim().toLowerCase())
    )
  );
  const filtered = matching.filter((trainer) => !status || trainer.status === status);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const selected = trainers.find((trainer) => trainer.value === userId);
  const selectedProfile = profiles.find((profile) => profile.userId === userId);
  function editProfile() {
    const profile = profiles.find((item) => item.userId === userId);
    setBio(profile?.bio || '');
    setPhone(selected?.phone || '');
    setAddress(selected?.address || '');
    setExpertise(profile?.expertise || []);
    setActive(profile?.active ?? false);
    setProgramIds(profile?.programAssignments.map((item) => String(item.trainingProgramId)) || []);
    setBatchIds(profile?.batchAssignments.map((item) => String(item.trainingBatchId)) || []);
    setEditing(true);
  }
  async function save() {
    if (!userId) return;
    setSaving(true);
    try {
      await http.put('/api/trainers', {
        userId,
        bio,
        phone,
        address,
        expertise,
        active,
        trainingProgramIds: programIds.map(Number),
        trainingBatchIds: batchIds.map(Number),
      });
      notify({ type: 'success', message: 'Trainer profile and assignments saved.' });
      await router.replace(router.asPath);
      await Promise.all(
        ['user-activity', 'dashboard-alerts', 'admin-global-search'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] })
        )
      );
      setEditing(false);
    } catch {
      notify({
        type: 'error',
        message: 'Unable to save. Check the trainer role and selected programs/batches.',
      });
    } finally {
      setSaving(false);
    }
  }
  return (
    <AdminLayout
      title="Trainers"
      eyebrow="Teaching team"
      subtitle="Find a trainer and view their profile, courses and batch history."
      actionButton={
        <Group spacing="sm">
          <Button
            variant="default"
            leftIcon={<IconSearch size={16} />}
            aria-expanded={searchOpen}
            aria-controls="trainer-search"
            onClick={() => setSearchOpen((open) => !open)}
          >
            Search
          </Button>
          <Button
            component={Link}
            href="/admin/trainers/create"
            rightIcon={<IconPlus size={15} stroke={2.4} />}
          >
            Add
          </Button>
        </Group>
      }
    >
      <div className={styles.toolbar}>
        <DirectoryStatusTabs
          rows={matching}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <div className={styles.toolbarEnd}>
          {searchOpen && (
            <div className={styles.toolbarSearch}>
              <SearchField
                id="trainer-search"
                aria-label="Search trainers"
                placeholder="Search by name, email, phone or ID"
                autoFocus={!search}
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
      {search && <p className={styles.resultsFor}>Results for “{search}”</p>}
      <section aria-label="Trainer list">
        <div className={styles.peopleList}>
          {filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map((trainer) => (
            <article key={trainer.value} className={`${styles.person} ${styles.personTrainer}`}>
              <PersonAvatar name={trainer.label} />
              <div className={styles.personMain}>
                <div className={styles.personName}>
                  {trainer.label} <UserStatusBadge status={trainer.status} />
                </div>
                <div className={styles.personEmail}>{trainer.email || 'Email not provided'}</div>
              </div>
              <div className={styles.statMini}>
                <span className={styles.statMiniLabel}>Running batches</span>
                <strong>{trainer.runningBatches?.length ?? '—'}</strong>
              </div>
              <div className={styles.personActions}>
                <Button
                  variant="default"
                  size="sm"
                  className={styles.btnSm}
                  aria-label={`View profile for ${trainer.label}`}
                  onClick={() => setUserId(trainer.value)}
                >
                  View profile
                </Button>
              </div>
            </article>
          ))}
        </div>
        {!filtered.length && (
          <EmptyState
            title={
              trainers.length
                ? 'No trainers match these filters.'
                : 'No trainers yet. Use Add to create a trainer.'
            }
          />
        )}
        {filtered.length > 0 && (
          <div className={styles.pager}>
            <span className={styles.pagerInfo}>
              {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length}{' '}
              {filtered.length === 1 ? 'trainer' : 'trainers'}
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
        )}
      </section>
      <Modal
        opened={Boolean(selected)}
        onClose={() => {
          if (!saving) {
            setUserId(null);
            setEditing(false);
          }
        }}
        title={
          editing || !selected ? (
            'Edit trainer profile & assignments'
          ) : (
            <ProfileDialogTitle
              title="Trainer profile"
              name={selected.label}
              meta={
                <>
                  <strong>{selected.label}</strong>
                  <UserStatusBadge status={selected.status} />
                </>
              }
            />
          )
        }
        size={880}
        classNames={dialogClassNames}
      >
        {selected && !editing && (
          <Stack>
            <TrainerProfileDetails trainer={selected} showHead={false} />
            {selectedProfile?.bio && (
              <div>
                <div className={styles.subhead}>Biography</div>
                <Text size="sm" sx={{ whiteSpace: 'pre-line', color: 'var(--ui-text-2)' }}>
                  {selectedProfile.bio}
                </Text>
              </div>
            )}
            {!!selectedProfile?.expertise?.length && (
              <div>
                <div className={styles.subhead}>Expertise</div>
                <ul className={styles.chipList} aria-label="Expertise">
                  {selectedProfile.expertise.map((item) => (
                    <li key={item} className={styles.chip}>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Group>
              <Button size="sm" className={styles.btnSm} onClick={editProfile}>
                Edit profile &amp; assignments
              </Button>
            </Group>
            <UserActivity userId={selected.value} />
          </Stack>
        )}
        {selected && editing && (
          <Stack>
            <Text weight={600}>{selected.label}</Text>
            <SimpleGrid cols={2} breakpoints={[{ maxWidth: 'xs', cols: 1 }]}>
              <TextInput
                label="Phone number"
                type="tel"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.currentTarget.value)}
                disabled={saving}
              />
              <Textarea
                label="Address"
                maxLength={1000}
                value={address}
                onChange={(e) => setAddress(e.currentTarget.value)}
                disabled={saving}
                autosize
                minRows={1}
              />
            </SimpleGrid>
            <Textarea
              label="Profile biography"
              minRows={4}
              maxLength={2000}
              value={bio}
              onChange={(event) => setBio(event.currentTarget.value)}
              disabled={!userId}
            />
            <MultiSelect
              styles={chipStyles}
              label="Expertise"
              data={expertise}
              searchable
              creatable
              getCreateLabel={(value) => `Add ${value}`}
              onCreate={(value) => {
                setExpertise((current) => [...current, value]);
                return value;
              }}
              value={expertise}
              onChange={setExpertise}
              disabled={!userId}
            />
            <MultiSelect
              styles={chipStyles}
              label="Courses"
              data={[
                ...programs,
                ...(selected.assignedCourses || [])
                  .filter((item) => !programs.some((p) => p.value === item.value))
                  .map((item) => ({ ...item, label: `${item.label} (archived)`, disabled: true })),
              ]}
              searchable
              value={programIds}
              onChange={setProgramIds}
              disabled={!userId}
            />
            <MultiSelect
              styles={chipStyles}
              label="Batches"
              data={[
                ...batches,
                ...[...(selected.runningBatches || []), ...(selected.completedBatches || [])]
                  .filter((item) => !batches.some((b) => b.value === item.value))
                  .map((item) => ({ ...item, label: `${item.label} (archived)`, disabled: true })),
              ]}
              searchable
              value={batchIds}
              onChange={setBatchIds}
              disabled={!userId}
            />
            <Text fz={13} color="dimmed">
              A whole-program assignment includes all its batches. Select only individual batches to
              limit a trainer to those trainees.
            </Text>
            <AssignmentWarnings
              preview={{
                userId: selected.value,
                role: 'trainer',
                trainingProgramIds: programIds.map(Number),
                trainingBatchIds: batchIds.map(Number),
              }}
            />
            <Checkbox
              label="Active trainer profile"
              checked={active}
              onChange={(event) => setActive(event.currentTarget.checked)}
              disabled={!userId}
            />
            <Group position="right">
              <Button variant="default" disabled={saving} onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button onClick={save} loading={saving} disabled={!userId}>
                Save Profile &amp; Assignments
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired<Props>({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return { props: await backendForPage<Props>(context, '/api/lms/admin/trainer-setup') };
  },
});
