import { Select } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { IconVideo } from '@tabler/icons-react';
import dayjs from 'dayjs';
import http from '../lib/http-client';

type LessonRecording = {
  id: string;
  topic: string;
  /** What the class was about, suggested by AI from its captions (Setup -> AI). */
  aiTitle?: string | null;
  recordedAt: string;
  durationMinutes: number | null;
  batchName: string | null;
  playerUrl: string;
};

/**
 * "Use class recording": an occasional fallback for trainers that fills a lesson's video link with a class
 * recording. Lists only ready recordings already shared with this course's batches, grouped by
 * batch and searchable by date or title. Batch trainees see their recordings in the course
 * player automatically, so this is only needed to make a recording a lesson for every batch.
 */
export default function RecordingLinkPicker({
  trainingProgramId,
  onPick,
}: {
  trainingProgramId: number;
  onPick: (url: string, title: string) => void;
}) {
  const query = useQuery({
    queryKey: ['lesson-recordings', trainingProgramId],
    queryFn: async () =>
      (await http.get<{ items: LessonRecording[] }>(
        `/api/training-programs/${trainingProgramId}/lesson-recordings`
      )).data,
    staleTime: 60000,
    retry: false,
  });
  const items = query.data?.items ?? [];
  if (!items.length) return null;
  return (
    <Select
      size="xs"
      mt={6}
      radius="xl"
      icon={<IconVideo size={14} />}
      placeholder="Use a class recording…"
      aria-label="Use a class recording as this lesson's video"
      searchable
      value={null}
      maxDropdownHeight={260}
      nothingFound="No recording on that date or title"
      data={items.map((r) => ({
        value: r.id,
        group: r.batchName || 'Batch',
        label: `${dayjs(r.recordedAt).format('D MMM YYYY')} · ${r.aiTitle || r.topic}${r.durationMinutes ? ` · ${r.durationMinutes} min` : ''}`,
      }))}
      onChange={(id) => {
        const pick = items.find((r) => r.id === id);
        if (pick) onPick(pick.playerUrl, `${pick.topic} (${dayjs(pick.recordedAt).format('D MMM YYYY')})`);
      }}
    />
  );
}
