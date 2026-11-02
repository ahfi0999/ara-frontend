import { useQuery } from '@tanstack/react-query';
import { IconSpeakerphone } from '@tabler/icons-react';
import dayjs from 'dayjs';
import http from '../../lib/http-client';
import ui from '../../styles/learner-ui.module.css';
import css from './BatchAnnouncements.module.css';

type Announcement = {
  id: number;
  title: string;
  body: string;
  createdAt: string;
  authorName: string;
  batchName?: string;
};

/**
 * "From your trainers": the latest announcements for the learner's current batches.
 * Shows nothing when there are none, or when announcements are not enabled.
 */
export default function BatchAnnouncements() {
  const query = useQuery({
    queryKey: ['learner-announcements-card'],
    queryFn: async () =>
      (await http.get<{ available: boolean; items: Announcement[] }>('/api/learner/announcements')).data,
    retry: false,
    staleTime: 30000,
  });
  const items = query.data?.items ?? [];
  if (!items.length) return null;
  return (
    <section id="announcements" className={`${ui.card} ${ui.cardPad}`} aria-labelledby="announcements-title">
      <div className={css.head}>
        <span className={ui.iconCircle} data-tone="red" aria-hidden="true">
          <IconSpeakerphone size={20} stroke={1.8} />
        </span>
        <div>
          <h2 id="announcements-title" className={ui.cardTitle}>
            From your trainers
          </h2>
          <p className={ui.cardSub}>Latest updates for your batches</p>
        </div>
      </div>
      <ul className={css.list}>
        {items.slice(0, 3).map((item) => (
          <li key={item.id}>
            <strong>{item.title}</strong>
            <p>{item.body}</p>
            <small>
              {item.authorName}
              {item.batchName ? ` · ${item.batchName}` : ''} · {dayjs(item.createdAt).format('D MMM, h:mm A')}
            </small>
          </li>
        ))}
      </ul>
    </section>
  );
}
