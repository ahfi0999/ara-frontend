import type { ReactNode } from 'react';
import useCountUp from './useCountUp';

/** A missing observation is not a measured zero. */
export function metricCount(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const count = Number(value);
  return Number.isFinite(count) && count >= 0 ? count : null;
}

export function metricText(value: unknown): string {
  const count = metricCount(value);
  return count === null ? 'Unavailable' : count.toLocaleString('en-US');
}

/** Presentational only: metric definitions and aggregation stay with the caller. */
export default function MetricCard({
  label,
  value,
  description,
  icon,
  distinguishUnavailable = false,
}: {
  label: string;
  value: unknown;
  description?: string;
  icon?: ReactNode;
  distinguishUnavailable?: boolean;
}) {
  const count = Number(value);
  const measured = distinguishUnavailable
    ? metricCount(value)
    : Number.isFinite(count)
    ? count
    : 0;
  const shown = useCountUp(measured);
  return (
    <div className="ui-metric">
      {icon && (
        <span className="ui-metric-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <h3>{label}</h3>
      <p
        className="ui-metric-value"
        data-unavailable={(distinguishUnavailable && metricCount(value) === null) || undefined}
      >
        {shown === null ? 'Unavailable' : shown.toLocaleString('en-US')}
      </p>
      {description && <p className="ui-metric-detail">{description}</p>}
    </div>
  );
}
