import styles from './LoadingSkeleton.module.css';

export default function LoadingSkeleton({
  label,
  detail = false,
}: {
  label: string;
  detail?: boolean;
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className={styles.root}>
      <span className={styles.srOnly}>{label}</span>
      <div aria-hidden className={detail ? styles.detail : styles.list}>
        <div className={styles.summary}>
          {detail && <div />}
          <div />
          <div />
        </div>
        <div className={styles.rows}>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} />
          ))}
        </div>
      </div>
    </div>
  );
}
