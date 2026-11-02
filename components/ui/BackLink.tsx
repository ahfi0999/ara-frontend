import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { readTrail, TRAIL_EVENT, type TrailEntry } from '../../lib/back-trail';

/**
 * "← Previous page" for inner pages. Goes back to the page the user came
 * from when there is one, otherwise to the page's normal parent.
 */
export default function BackLink({ fallback }: { fallback: { href: string; label: string } }) {
  const [previous, setPrevious] = useState<TrailEntry | null>(null);

  useEffect(() => {
    const update = () => {
      const trail = readTrail();
      setPrevious(trail.length ? trail[trail.length - 1] : null);
    };
    update();
    window.addEventListener(TRAIL_EVENT, update);
    return () => window.removeEventListener(TRAIL_EVENT, update);
  }, []);

  const href = previous?.url || fallback.href;
  const label = previous?.title || fallback.label;
  return (
    <Link href={href} className="ui-back-link">
      <ArrowLeft size={16} aria-hidden="true" />
      <span>
        <span className="ui-sr-only">Back to </span>
        {label}
      </span>
    </Link>
  );
}
