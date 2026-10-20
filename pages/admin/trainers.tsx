import { useEffect, useState } from 'react';
import Link from 'next/link';
import { withPageAuthRequired } from '../../lib/page-auth';
import {
  Group,
  Avatar,
  Modal,
  Pagination,
  SimpleGrid,
  TextInput,
  Button,
  Checkbox,
  MultiSelect,
  Paper,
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
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [page, setPage] = useState(1);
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
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 9)));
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
      subtitle="Find a trainer and view their profile, courses and batch history."
      actionButton={
        <Group spacing="sm">
          <Button
            variant="outline"
            leftIcon={<IconSearch size={16} />}
            aria-expanded={searchOpen}
            aria-controls="trainer-search"
            onClick={() => setSearchOpen((open) => !open)}
          >
            Search
          </Button>
          <Button component={Link} href="/admin/trainers/create" leftIcon={<IconPlus size={16} />}>
            Add
          </Button>
        </Group>
      }
    >
      <Paper p="lg" withBorder radius="md">
        <Stack spacing="lg">
          {searchOpen && (
            <SearchField
              id="trainer-search"
              aria-label="Search trainers"
              placeholder="Search by name, email, phone or ID"
              autoFocus
              value={search}
              onChange={(event) => {
                setSearch(event.currentTarget.value);
                setPage(1);
              }}
            />
          )}
          <Group position="apart">
            <DirectoryStatusTabs
              rows={matching}
              value={status}
              onChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            />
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
          </Group>
          {search && (
            <Text size="sm" color="dimmed">
              Results for “{search}”
            </Text>
          )}
          <SimpleGrid
            cols={3}
            breakpoints={[
              { maxWidth: 'lg', cols: 2 },
              { maxWidth: 'sm', cols: 1 },
            ]}
          >
            {filtered.slice((currentPage - 1) * 9, currentPage * 9).map((trainer) => (
              <Paper key={trainer.value} p="md" withBorder radius="md">
                <Stack spacing="sm">
                  <Group position="apart">
                    <Avatar radius="xl" color="blue">
                      {trainer.label.slice(0, 1).toUpperCase()}
                    </Avatar>
                    <UserStatusBadge status={trainer.status} />
                  </Group>
                  <div>
                    <Text weight={600}>{trainer.label}</Text>
                    <Text size="sm" color="dimmed" sx={{ overflowWrap: 'anywhere' }}>
                      {trainer.email || 'Email not provided'}
                    </Text>
                  </div>
                  <Button
                    variant="light"
                    aria-label={`View profile for ${trainer.label}`}
                    onClick={() => setUserId(trainer.value)}
                  >
                    View profile
                  </Button>
                </Stack>
              </Paper>
            ))}
          </SimpleGrid>
          {!filtered.length && (
            <EmptyState
              title={
                trainers.length
                  ? 'No trainers match these filters.'
                  : 'No trainers yet. Use Add to create a trainer.'
              }
            />
          )}
          <Group position="apart">
            <Text size="sm" color="dimmed">
              {filtered.length} trainers
            </Text>
            {filtered.length > 9 && (
              <Pagination
                value={currentPage}
                onChange={setPage}
                total={Math.ceil(filtered.length / 9)}
              />
            )}
          </Group>
        </Stack>
      </Paper>
      <Modal
        opened={Boolean(selected)}
        onClose={() => {
          if (!saving) {
            setUserId(null);
            setEditing(false);
          }
        }}
        title={editing ? 'Edit trainer profile & assignments' : 'Trainer profile'}
        size="lg"
      >
        {selected && !editing && (
          <Stack>
            <TrainerProfileDetails trainer={selected} />
            {selectedProfile?.bio && (
              <div>
                <Text size="xs" color="dimmed">
                  Biography
                </Text>
                <Text size="sm" sx={{ whiteSpace: 'pre-line' }}>
                  {selectedProfile.bio}
                </Text>
              </div>
            )}
            {!!selectedProfile?.expertise?.length && (
              <div>
                <Text size="xs" color="dimmed">
                  Expertise
                </Text>
                <Text size="sm">{selectedProfile.expertise.join(', ')}</Text>
              </div>
            )}
            <Group position="right">
              <Button variant="light" onClick={editProfile}>
                Edit profile &amp; assignments
              </Button>
            </Group>
            <UserActivity userId={selected.value} />
          </Stack>
        )}
        {selected && editing && (
          <Stack>
            <Text weight={600}>{selected.label}</Text>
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
            />
            <Textarea
              label="Profile biography"
              maxLength={2000}
              value={bio}
              onChange={(event) => setBio(event.currentTarget.value)}
              disabled={!userId}
            />
            <MultiSelect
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
            <Text size="sm" color="dimmed">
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
