import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Loader, Tooltip } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import { IconCheck, IconSparkles, IconX } from '@tabler/icons-react';
import http from '../lib/http-client';
import css from './TopicNameSuggestions.module.css';

type Answer = { titles: string[]; source?: 'vimeo' | 'zoom'; reason?: string };

/** The same Vimeo links the backend understands: player.vimeo.com/video/<id>, vimeo.com/<id>/<hash>, ... */
export const isVimeoLink = (link: string | null | undefined) =>
  /vimeo\.com\/(?:video\/|(?:[\w-]+\/)*)\d{6,12}(?=[/?#]|$)/i.test(link ?? '');

/**
 * A topic nobody has named yet: no name, or the class's own name that "Add link" fills in,
 * like "FionaSolutions-005(ServiceNow-8pm) (21 Dec 2026)".
 */
export const needsName = (title: string | null | undefined) =>
  !title?.trim() || /\(\d{1,2} [A-Z][a-z]{2} \d{4}\)$/.test(title.trim());

const problem = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

/** "Set up AI" and failures are asked again soon; "no captions yet" after a while. */
const askAgainSoon = (data?: Answer) => !data || data.reason === 'not-set-up';

/** The ✨ in a topic's name box: suggest names for a topic, also one that already has a name. */
export function SuggestNamesButton({ topic, onClick }: { topic: number; onClick: () => void }) {
  return (
    <Tooltip label="Suggest names from the class" withinPortal>
      <button
        type="button"
        className={css.ask}
        onClick={onClick}
        aria-label={`Suggest names for topic ${topic}`}
      >
        <IconSparkles size={16} aria-hidden="true" />
      </button>
    </Tooltip>
  );
}

/**
 * Under a topic's name: AI (Setup -> AI) reads what was said in the class video and suggests names.
 * It asks by itself when a Vimeo link is added or changed, or when the topic has no real name yet;
 * for a named topic, the editor asks with ✨. Nothing is filled in until a name is picked.
 */
export default function TopicNameSuggestions({
  trainingProgramId,
  link,
  autoAsk = true,
  requested = 0,
  moduleTitle,
  earlierTopics,
  current,
  onUse,
  showSetupHint = false,
}: {
  trainingProgramId: number;
  /** The lesson's link; names are suggested for Vimeo videos only. */
  link: string | null;
  /** Ask without being told: the link was added or changed in this edit, or the topic needs a name. */
  autoAsk?: boolean;
  /** How many times the editor pressed ✨ (SuggestNamesButton) for this topic. */
  requested?: number;
  moduleTitle: string;
  /** Names of the topics above this one, so suggestions follow the same style and order. */
  earlierTopics: string[];
  current: string;
  onUse: (title: string) => void;
  showSetupHint?: boolean;
}) {
  const [debounced] = useDebouncedValue(link?.trim() ?? '', 600);
  const [open, setOpen] = useState(autoAsk);
  // Stays open once asked, also after a name is picked (the topic then no longer needs one).
  useEffect(() => {
    if (autoAsk) setOpen(true);
  }, [autoAsk, debounced]);
  const asking = open && isVimeoLink(debounced);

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
    // Names are kept; "set up AI" is asked again at once (e.g. after AI is connected).
    staleTime: (q) =>
      q.state.data?.titles?.length ? Infinity : askAgainSoon(q.state.data) ? 0 : 5 * 60000,
    refetchOnWindowFocus: (q) => askAgainSoon(q.state.data),
    gcTime: 30 * 60000,
    retry: false,
  });

  // ✨ opens the suggestions, and asks again when the last answer had no names.
  const latest = useRef(query);
  latest.current = query;
  useEffect(() => {
    if (!requested) return;
    setOpen(true);
    const { isError, data, refetch } = latest.current;
    if (isError || (data && !data.titles.length)) refetch();
  }, [requested]);

  if (!asking) return null;
  const note = (text: string) => (
    <div className={css.row}>
      <span className={css.muted}>{text}</span>
    </div>
  );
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
    if (message) return note(`No name suggestion: ${message}`);
    return requested ? note('No name suggestion right now. Try again in a moment.') : null;
  }
  const answer = query.data;
  if (!answer) return null;
  if (answer.reason === 'not-set-up') {
    if (showSetupHint) {
      return (
        <div className={css.row}>
          <IconSparkles size={15} className={css.spark} aria-hidden="true" />
          <span className={css.muted}>
            Get topic name suggestions from the class: <Link href="/admin/ai">set up AI</Link>
          </span>
        </div>
      );
    }
    return requested ? note('Name suggestions are off until an admin sets up AI.') : null;
  }
  if (answer.reason === 'no-transcript') {
    return note('No captions for this video yet, so no name suggestion.');
  }
  if (!answer.titles.length) return note('No name suggestion this time.');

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
      <button type="button" className={css.dismiss} onClick={() => setOpen(false)} aria-label="Hide suggestions">
        <IconX size={13} />
      </button>
    </div>
  );
}
