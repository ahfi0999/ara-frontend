'use client';

// Small in-app confirmation modal. Replaces window.confirm() at delete /
// destructive-action sites so the dialog matches the rest of the UI and
// supports a "danger" variant for destructive intent.
//
// Usage:
//   const [open, setOpen] = useState(false);
//   <ConfirmDialog
//     open={open}
//     title="Delete lead LEAD-9788?"
//     body="This hides the lead but keeps history…"
//     confirmLabel="Delete"
//     variant="danger"
//     onConfirm={async () => { await doIt(); setOpen(false); }}
//     onCancel={() => setOpen(false)}
//   />

import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '@crm/lib/cn';

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'default' | 'danger';
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const [error, setError] = useState('');

  // Esc closes; focus the cancel button on open so Enter doesn't accidentally
  // confirm a destructive action.
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    dialog?.showModal();
    setError('');
    cancelRef.current?.focus();
    return () => {
      dialog?.close();
      previousFocus?.focus();
    };
  }, [open]);

  if (!open) return null;

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch {
      setError('The action could not be completed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="ui-confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={body ? bodyId : undefined}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onMouseDown={(e) => {
        // A native dialog also receives clicks on its padding; only the backdrop cancels.
        const bounds = e.currentTarget.getBoundingClientRect();
        const outside =
          e.clientX < bounds.left ||
          e.clientX > bounds.right ||
          e.clientY < bounds.top ||
          e.clientY > bounds.bottom;
        if (e.target === e.currentTarget && outside && !busy) onCancel();
      }}
    >
      <div>
        <h2 id={titleId} className="mb-2 text-xl font-semibold text-ink">
          {title}
        </h2>
        {body && (
          <div id={bodyId} className="mb-5 text-sm leading-relaxed text-ink2">
            {body}
          </div>
        )}
        {error && (
          <p role="alert" className="mb-4 text-sm text-state-warn">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2.5">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-md border border-rule bg-paper px-3.5 py-1.5 text-[12.5px] font-semibold text-ink2 hover:border-rule2 hover:text-ink disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className={cn(
              'rounded-md px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition disabled:opacity-60',
              variant === 'danger'
                ? 'bg-state-warn hover:bg-state-warn/90'
                : 'bg-ink hover:bg-ink/90'
            )}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
