import dayjs from 'dayjs';

/** Class recording states (backend "ClassRecording".status) and how admins see them. */
export type RecordingStatus = 'WAITING' | 'UPLOADING' | 'PROCESSING' | 'READY' | 'FAILED' | 'IGNORED' | 'DELETED';

export const recordingStatus: Record<RecordingStatus, string> = {
  WAITING: 'Waiting to copy',
  UPLOADING: 'Copying to Vimeo',
  PROCESSING: 'Vimeo processing',
  READY: 'Ready',
  FAILED: 'Copy failed',
  IGNORED: 'Not a class',
  DELETED: 'Deleted',
};

/** The calendar day of a recording in the viewer's time zone, e.g. "2026-12-18". */
export const recordingDay = (iso: string) => dayjs(iso).format('YYYY-MM-DD');

/** "1 recording" / "3 recordings". */
export const recordingCount = (n: number) => `${n} recording${n === 1 ? '' : 's'}`;

type AccountRef = { zoomAccountId?: string | null; zoomAccount: string | null };

/** Which Zoom account a recording came from: its id, else its name (older API replies). */
export const accountKey = (r: AccountRef) => r.zoomAccountId ?? r.zoomAccount ?? 'removed';

/** Dropdown entries for the Zoom accounts and days present in a list of recordings. */
export function accountOptions(items: AccountRef[]) {
  const seen = new Map<string, { label: string; count: number }>();
  items.forEach((r) => {
    const key = accountKey(r);
    const entry = seen.get(key) ?? { label: r.zoomAccount ?? 'Removed Zoom account', count: 0 };
    seen.set(key, { ...entry, count: entry.count + 1 });
  });
  return Array.from(seen, ([value, e]) => ({ value, label: `${e.label} · ${recordingCount(e.count)}` }));
}

export function dayOptions(items: { recordedAt: string }[]) {
  const counts = new Map<string, number>();
  items.forEach((r) => counts.set(recordingDay(r.recordedAt), (counts.get(recordingDay(r.recordedAt)) ?? 0) + 1));
  return Array.from(counts, ([value, count]) => ({
    value,
    label: `${dayjs(value).format('ddd, D MMM YYYY')} · ${recordingCount(count)}`,
  }));
}

