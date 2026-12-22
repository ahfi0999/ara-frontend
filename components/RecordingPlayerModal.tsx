import { Modal } from '@mantine/core';
import css from './RecordingPlayerModal.module.css';

/**
 * Plays a class recording inside the LMS. Vimeo copies only play when embedded on our own
 * site, so a recording's player link must never open in a new tab (Vimeo shows "Sorry").
 */
export default function RecordingPlayerModal({
  url,
  title,
  onClose,
}: {
  url: string | null | undefined;
  title: string;
  onClose: () => void;
}) {
  return (
    <Modal opened={!!url} onClose={onClose} size="xl" radius={24} title={title}>
      {url && (
        <div className={css.player}>
          <iframe src={url} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
        </div>
      )}
    </Modal>
  );
}
