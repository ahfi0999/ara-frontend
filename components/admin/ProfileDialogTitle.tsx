import type { ReactNode } from 'react';
import PersonAvatar from './PersonAvatar';
import styles from './People.module.css';

/**
 * Head of a person profile dialog, as in the design: avatar, the dialog title,
 * and a line of details (name, status, email or ID) underneath.
 */
export default function ProfileDialogTitle({
  title,
  name,
  picture,
  meta,
}: {
  title: string;
  /** Name used for the avatar initials. */
  name: string;
  picture?: string | null;
  meta?: ReactNode;
}) {
  return (
    <span className={styles.dialogHead}>
      <PersonAvatar name={name} picture={picture} size={60} />
      <span className={styles.dialogHeadText}>
        <span>{title}</span>
        {meta && <span className={styles.dialogHeadMeta}>{meta}</span>}
      </span>
    </span>
  );
}
