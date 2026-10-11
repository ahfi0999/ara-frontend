import { useEffect, useState } from 'react';
import { withPageAuthRequired } from '../../lib/page-auth';
import {
  Alert,
  Group,
  Table,
  TextInput,
  Button,
  Checkbox,
  MultiSelect,
  Paper,
  Select,
  Stack,
  Text,
  Textarea,
} from '@mantine/core';
import { useRouter } from 'next/router';
import AdminLayout from '../../layouts/admin-layout';
import { checkAuthorizationForPage } from '../../lib/auth-utils';
import { backendForPage } from '../../lib/backend';
import UserStatusFilter, { UserStatusBadge } from '../../components/admin/UserStatusFilter';
import type { UserStatus } from '../../types/backend';
import http from '../../lib/http-client';
import { notify } from '../../lib/notify';

type Profile = {
  userId: string;
  bio: string;
  expertise: string[];
  active: boolean;
  programAssignments: { trainingProgramId: number }[];
  batchAssignments: { trainingBatchId: number }[];
};
type Props = {
  trainers: { value: string; label: string; status: UserStatus }[];
  programs: { value: string; label: string }[];
  batches: { value: string; label: string }[];
  profiles: Profile[];
};

export default function TrainersPage({ trainers, programs, batches, profiles }: Props) {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [bio, setBio] = useState('');
  const [expertise, setExpertise] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [programIds, setProgramIds] = useState<string[]>([]);
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const requestedUserId = typeof router.query.userId === 'string' ? router.query.userId : '';
  useEffect(() => {
    if (requestedUserId && trainers.some((trainer) => trainer.value === requestedUserId))
      selectTrainer(requestedUserId);
  }, [requestedUserId, trainers, profiles]);
  const filtered = trainers.filter(
    (trainer) =>
      (!status || trainer.status === status) &&
      (trainer.label + ' ' + trainer.value).toLowerCase().includes(search.trim().toLowerCase())
  );
  function selectTrainer(id: string | null) {
    setUserId(id);
    const profile = profiles.find((item) => item.userId === id);
    setBio(profile?.bio || '');
    setExpertise(profile?.expertise || []);
    setActive(profile?.active ?? true);
    setProgramIds(profile?.programAssignments.map((item) => String(item.trainingProgramId)) || []);
    setBatchIds(profile?.batchAssignments.map((item) => String(item.trainingBatchId)) || []);
  }
  async function save() {
    if (!userId) return;
    setSaving(true);
    try {
      await http.put('/api/trainers', {
        userId,
        bio,
        expertise,
        active,
        trainingProgramIds: programIds.map(Number),
        trainingBatchIds: batchIds.map(Number),
      });
      notify({ type: 'success', message: 'Trainer profile and assignments saved.' });
      await router.replace(router.asPath);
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
      subtitle="Maintain trainer profiles and control access to assigned training."
    >
      <Paper p="lg" withBorder radius="md" mb="lg" sx={{ overflowX: 'auto' }}>
        <Group mb="md">
          <TextInput
            aria-label="Search trainers"
            placeholder="Search trainers"
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
          />
          <UserStatusFilter value={status} onChange={setStatus} />
          {(search || status) && (
            <Button
              variant="subtle"
              onClick={() => {
                setSearch('');
                setStatus('');
              }}
            >
              Clear
            </Button>
          )}
        </Group>
        <Text size="xs" color="dimmed" mb="md">
          Blocked overrides profile status. Trainer completion is not tracked, so Completed has no
          matches.
        </Text>
        <Table highlightOnHover>
          <thead>
            <tr>
              <th>Trainer</th>
              <th>Status</th>
              <th>Profile</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((trainer) => (
              <tr key={trainer.value}>
                <td>{trainer.label}</td>
                <td>
                  <UserStatusBadge status={trainer.status} />
                </td>
                <td>
                  <Button
                    size="xs"
                    variant={userId === trainer.value ? 'filled' : 'light'}
                    onClick={() => selectTrainer(trainer.value)}
                  >
                    Manage
                  </Button>
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={3}>No trainers match these filters.</td>
              </tr>
            )}
          </tbody>
        </Table>
        <Text size="xs" color="dimmed" mt="sm">
          {filtered.length} trainers
        </Text>
      </Paper>
      <Paper p="xl" withBorder radius="md">
        <Stack>
          {trainers.length === 0 && (
            <Alert>
              Assign the Trainer role in Users &amp; Roles to add trainers here. The role must first
              be configured in Auth0.
            </Alert>
          )}
          <Select
            label="Trainer"
            placeholder="Select a trainer"
            searchable
            data={trainers}
            value={userId}
            onChange={selectTrainer}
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
            data={programs}
            searchable
            value={programIds}
            onChange={setProgramIds}
            disabled={!userId}
          />
          <MultiSelect
            label="Batches"
            data={batches}
            searchable
            value={batchIds}
            onChange={setBatchIds}
            disabled={!userId}
          />
          <Text size="sm" color="dimmed">
            A whole-program assignment includes all its batches. Select only individual batches to
            limit a trainer to those trainees.
          </Text>
          <Checkbox
            label="Active trainer profile"
            checked={active}
            onChange={(event) => setActive(event.currentTarget.checked)}
            disabled={!userId}
          />
          <Button onClick={save} loading={saving} disabled={!userId}>
            Save Profile &amp; Assignments
          </Button>
        </Stack>
      </Paper>
    </AdminLayout>
  );
}

export const getServerSideProps = withPageAuthRequired<Props>({
  getServerSideProps: async (context) => {
    await checkAuthorizationForPage(context, 'admin:dashboards');
    return { props: await backendForPage<Props>(context, '/api/lms/admin/trainer-setup') };
  },
});
