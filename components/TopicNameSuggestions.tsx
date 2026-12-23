import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { IconCheck, IconSparkles, IconX } from '@tabler/icons-react';
import http from '../lib/http-client';
import css from './TopicNameSuggestions.module.css';

type Answer = { titles: string[]; source?: 'vimeo' | 'zoom'; reason?: string };

/** The same Vimeo links the backend understands: player.vimeo.com/video/<id>, vimeo.com/<id>/<hash>, ... */
export const isVimeoLink = (link: string | null | undefined) =>
  /vimeo\.com\/(?:video\/|(?:[\w-]+\/)*)\d{6,12}(?=[/?#]|$)/i.test(link ?? '');

const problem = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

/**
 * Under a topic's name: when a Vimeo link is added, AI (Setup -> AI) reads what was said in that
 * class and suggests names. Nothing is filled in until the editor picks one.
 */
export default function TopicNameSuggestions({
  trainingProgramId,
  link,
  moduleTitle,
  earlierTopics,
  current,
  onUse,
  showSetupHint = false,
}: {
  trainingProgramId: number;
  /** The lesson's link, only when it was added or changed in this edit (saved links are not re-asked). */
  link: string | null;
  moduleTitle: string;
  /** Names of the topics above this one, so suggestions follow the same style and order. */
  earlierTopics: string[];
  current: string;
  onUse: (title: string) => void;
  showSetupHint?: boolean;
}) {
  const [debounced] = useDebouncedValue(link?.trim() ?? '', 600);
  const [hidden, setHidden] = useState(false);
  useEffect(() => setHidden(false), [debounced]);
  const asking = isVimeoLink(debounced);

  const query = useQuery({
    // Keyed on the link only: typing other topic names must not ask the AI again.
    queryKey: ['topic-suggestions', trainingProgramId, debounced],
    queryFn: async () =>
      (
        await http.post<Answer>('/api/topic-suggestions', {
          trainingProgramId,
          link: debounced,
          module: moduleTitle.slice(0, 200),
          topics: earlierTopics.map((t) => t.trim().slice(0, 200)).filter(Boolean).slice(-15),
        })
      ).data,
    enabled: asking,
    // Names are kept; "set up AI" or "no captions yet" is asked again, e.g. after AI is connected.
    staleTime: (q) => (q.state.data?.titles?.length ? Infinity : 0),
    refetchOnWindowFocus: (q) => !q.state.data?.titles?.length,
    gcTime: 30 * 60000,
    retry: false,
  });

  if (!asking || hidden) return null;
  if (query.isLoading) {
    return (
      <div className={css.row} role="status">
        <Loader size={14} />
        <span className={css.muted}>Suggesting a name from the class…</span>
      </div>
    );
  }
  if (query.isError) {
    const message = problem(query.error);
    return message ? (
      <div className={css.row}>
        <span className={css.muted}>No name suggestion: {message}</span>
      </div>
    ) : null;
  }
  const answer = query.data;
  if (!answer) return null;
  if (answer.reason === 'not-set-up') {
    return showSetupHint ? (
      <div className={css.row}>
        <IconSparkles size={15} className={css.spark} aria-hidden="true" />
        <span className={css.muted}>
          Get topic name suggestions from the class: <Link href="/admin/ai">set up AI</Link>
        </span>
      </div>
    ) : null;
  }
  if (answer.reason === 'no-transcript') {
    return (
      <div className={css.row}>
        <span className={css.muted}>No captions for this video yet, so no name suggestion.</span>
      </div>
    );
  }
  if (!answer.titles.length) return null;

  return (
    <div className={css.row} aria-label="Suggested topic names">
      <span className={css.label}>
        <IconSparkles size={15} className={css.spark} aria-hidden="true" />
        Suggested
      </span>
      {answer.titles.map((title) => {
        const used = current.trim() === title;
        return (
          <button
            key={title}
            type="button"
            className={css.chip}
            data-used={used || undefined}
            aria-pressed={used}
            onClick={() => onUse(title)}
            title={used ? 'In use' : 'Use this name'}
          >
            {used && <IconCheck size={13} stroke={2.4} aria-hidden="true" />}
            {title}
          </button>
        );
      })}
      <button type="button" className={css.dismiss} onClick={() => setHidden(true)} aria-label="Hide suggestions">
        <IconX size={13} />
      </button>
    </div>
  );
}
