import { Avatar } from '@mantine/core';
import { profilePicture } from '../../lib/avatar';
import styles from './People.module.css';

/** Up to two initials from a display name or email. */
export function initials(name: string) {
  const words = (name || '?')
    .replace(/@.*/, '')
    .split(/[\s._-]+/)
    .filter(Boolean);
  const letters =
    words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0]?.slice(0, 2) || '?';
  return letters.toUpperCase();
}

/** Navy or red initials circle (stable per name); real uploaded photos are shown as-is. */
export default function PersonAvatar({
  name,
  picture,
  size = 44,
}: {
  name: string;
  picture?: string | null;
  size?: number;
}) {
  const hash = Array.from(name || '').reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (
    <Avatar
      src={profilePicture(picture)}
      alt=""
      aria-hidden="true"
      radius="xl"
      size={size}
      className={`${styles.avatar} ${hash % 2 ? styles.avatarRed : ''}`}
      styles={{ placeholder: { fontSize: Math.round(size * 0.34) } }}
    >
      {initials(name)}
    </Avatar>
  );
}
