import { useState } from 'react';
import { Button, Stack, Text } from '@mantine/core';
import http from '../lib/http-client';
import { notify } from '../lib/notify';

export default function CRMOnboarding({
  record,
  onDone,
}: {
  record: {
    id: number;
    status: string;
    enrollmentId?: number | null;
    trainingBatchId?: number | null;
  };
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [enrolled, setEnrolled] = useState(false);
  async function onboard() {
    setBusy(true);
    setError('');
    try {
      const { data } = await http.post(`/api/crm/${record.id}/onboard`, {
        trainingBatchId: record.trainingBatchId ?? null,
      });
      setEnrolled(true);
      notify({ type: 'success', message: `${data.traineeId}: ${data.message}` });
      onDone();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to connect. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={4}>
      <Button
        size="xs"
        variant="light"
        loading={busy}
        disabled={record.status === 'DROPPED' || !!record.enrollmentId || enrolled}
        onClick={onboard}
      >
        {record.enrollmentId || enrolled ? 'Enrolled' : 'Enroll'}
      </Button>
      {error && (
        <Text size="xs" color="red" role="alert">
          {error}
        </Text>
      )}
    </Stack>
  );
}
