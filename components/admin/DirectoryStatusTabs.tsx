import type { UserStatus } from '../../types/backend';
import styles from './People.module.css';

/** Pill status tabs with counts: navy for the selected status. */
export default function DirectoryStatusTabs({
  rows,
  value,
  onChange,
  includeCompleted = false,
}: {
  rows: { status: UserStatus }[];
  value: string;
  onChange: (value: string) => void;
  includeCompleted?: boolean;
}) {
  const statuses = [
    'All',
    'Active',
    'Inactive',
    ...(includeCompleted ? ['Completed'] : []),
    'Blocked',
  ];
  return (
    <div role="group" aria-label="Directory status" className={styles.tabs}>
      {statuses.map((status) => {
        const key = status === 'All' ? '' : status;
        const count = key ? rows.filter((row) => row.status === key).length : rows.length;
        const active = value === key;
        return (
          <button
            key={status}
            type="button"
            className={`${styles.tab} ${active ? styles.tabActive : ''}`}
            aria-pressed={active}
            onClick={() => onChange(key)}
          >
            <span>{status}</span>
            {/* Not inline, so screen readers announce "Active 3" rather than "Active3". */}
            <span className={styles.count} style={{ display: 'inline-grid' }}>
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
