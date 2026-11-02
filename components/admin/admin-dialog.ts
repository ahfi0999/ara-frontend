import css from './AdminDialog.module.css';

/** Mantine Modal `classNames` that give admin dialogs the approved design's head, close button and fields. */
export const dialogClassNames = {
  header: css.header,
  title: css.title,
  close: css.close,
  body: css.body,
};

/** Design dialog width (640px; the browser narrows it on small screens). */
export const DIALOG_WIDTH = 640;

/** Wrapper class for admin form pages: 48px inputs, 14px corners, 14px labels, as in the design. */
export const fieldsClass = css.fields;

/** Class for a destructive confirm button (red filled). */
export const confirmDanger = css.danger;

/** Mantine confirm-modal `classNames`: as dialogClassNames, message tight under the title. */
export const confirmClassNames = { ...dialogClassNames, body: css.confirmBody };
