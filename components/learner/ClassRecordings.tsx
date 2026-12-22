import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { IconPlayerPlayFilled, IconVideo } from '@tabler/icons-react';
import dayjs from 'dayjs';
import http from '../../lib/http-client';
import RecordingPlayerModal from '../RecordingPlayerModal';
import ui from '../../styles/learner-ui.module.css';
import css from './ClassRecordings.module.css';

export type ClassRecording = {
  id: string;
  topic: string;
  recordedAt: string;
  durationMinutes: number | null;
  batchName: string | null;
  courseTitle: string | null;
  playerUrl?: string | null;
};

/**
 * Recordings of past live classes for the viewer's batches. Learners open them on the
 * watch page; trainers (source="trainer") get the same list for the batches they run and
 * watch in a player on this page (Vimeo copies only play embedded on our own site).
 * Renders nothing when there are no recordings yet.
 */
export default function ClassRecordings({ source = 'learner' }: { source?: 'learner' | 'trainer' }) {
  const [watching, setWatching] = useState<ClassRecording | null>(null);
  const query = useQuery({
    queryKey: ['class-recordings', source],
    queryFn: async () =>
      (await http.get<{ items: ClassRecording[] }>(
        source === 'trainer' ? '/api/trainer/recordings' : '/api/learner/recordings'
      )).data,
    retry: false,
    staleTime: 60000,
  });
  const items = query.data?.items ?? [];
  if (!items.length) return null;
  return (
    <section className={`${ui.card} ${ui.cardPad}`} aria-labelledby="class-recordings-title">
      <div className={css.head}>
        <span className={ui.iconCircle} data-tone="navy" aria-hidden="true">
          <IconVideo size={20} stroke={1.8} />
        </span>
        <div>
          <h2 id="class-recordings-title" className={ui.cardTitle}>
            Class recordings
          </h2>
          <p className={ui.cardSub}>Missed a class or want a recap? Watch it again.</p>
        </div>
      </div>
      <ul className={css.list}>
        {items.slice(0, 6).map((item) => {
          const body = (
            <>
              <span className={css.play} aria-hidden="true">
                <IconPlayerPlayFilled size={16} />
              </span>
              <span>
                <strong>{item.topic}</strong>
                <small>
                  {dayjs(item.recordedAt).format('D MMM YYYY')}
                  {item.durationMinutes ? ` · ${item.durationMinutes} min` : ''}
                  {item.batchName ? ` · ${item.batchName}` : ''}
                </small>
              </span>
            </>
          );
          return (
            <li key={item.id}>
              {source === 'learner' ? (
                <Link href={`/recordings/${item.id}`} className={css.item}>
                  {body}
                </Link>
              ) : (
                <button
                  type="button"
                  className={css.item}
                  disabled={!item.playerUrl}
                  onClick={() => setWatching(item)}
                >
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <RecordingPlayerModal
        url={watching?.playerUrl}
        title={watching ? `${watching.topic} · ${dayjs(watching.recordedAt).format('D MMM YYYY')}` : ''}
        onClose={() => setWatching(null)}
      />
    </section>
  );
}
