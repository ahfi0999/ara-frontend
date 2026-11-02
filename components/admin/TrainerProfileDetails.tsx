import { UserStatusBadge } from './UserStatusFilter';
import type { UserStatus } from '../../types/backend';
import PersonAvatar from './PersonAvatar';
import styles from './People.module.css';

type Assignment = { value: string; label: string };
export type TrainerDirectoryEntry = {
  value: string;
  label: string;
  status: UserStatus;
  email?: string;
  address?: string;
  phone?: string;
  assignedCourses?: Assignment[];
  runningBatches?: Assignment[];
  completedBatches?: Assignment[];
};

export default function TrainerProfileDetails({
  trainer,
  showHead = true,
}: {
  trainer: TrainerDirectoryEntry;
  /** False when the dialog title already shows the avatar, name and status. */
  showHead?: boolean;
}) {
  return (
    <div className={styles.profileBody}>
      {showHead && (
        <div className={styles.profileHead}>
          <PersonAvatar name={trainer.label} size={60} />
          <div>
            <h3>{trainer.label}</h3>
            <div className={styles.profileHeadMeta}>
              <UserStatusBadge status={trainer.status} />
            </div>
          </div>
        </div>
      )}
      <div className={styles.infoGrid}>
        {[
          ['Name', trainer.label],
          ['Email ID', trainer.email],
          ['Phone Number', trainer.phone],
          ['Address', trainer.address],
        ].map(([label, value]) => (
          <div key={label} className={styles.metric}>
            <div className={styles.metricLabel}>{label}</div>
            <div className={value ? styles.metricValue : styles.muted}>
              {value || 'Not provided'}
            </div>
          </div>
        ))}
      </div>
      {[
        { title: 'Assigned courses', items: trainer.assignedCourses },
        { title: 'Currently running batches', items: trainer.runningBatches },
        { title: 'Completed batches', items: trainer.completedBatches },
      ].map(({ title, items }) => (
        <section key={title} aria-label={title}>
          <div className={styles.subhead}>
            {title} <span className={styles.countPill}>{items?.length ?? 0}</span>
          </div>
          {items === undefined ? (
            <p className={styles.muted} style={{ margin: 0 }}>
              Details unavailable. Refresh after restarting the backend.
            </p>
          ) : items.length ? (
            <ul className={styles.chipList}>
              {items.map((item) => (
                <li className={styles.chip} key={item.value}>
                  {item.label}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted} style={{ margin: 0 }}>
              None assigned.
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
