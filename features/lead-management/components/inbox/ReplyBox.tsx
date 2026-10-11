"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@crm/components/ui/Icon";
import { cn } from "@crm/lib/cn";
import { sendTwMessageInThread, suggestTwConversationReply } from "@crm/lib/api";
import type { InboxAiReplyDraft, MediaAsset, TwChannel } from "@crm/lib/types";
import { AttachmentPicker } from "@crm/components/media/AttachmentPicker";
import { StagedStrip } from "@crm/components/media/StagedStrip";
import { MessagePicker } from "./MessagePicker";

export function ReplyBox({
  conversationId, channel, canSend = false, canUpload = false, canAddToLibrary = false, aiAssistEnabled = false, onSent,
}: {
  conversationId: string;
  /** Thread's channel — used for per-channel media validation. */
  channel: TwChannel;
  /** messaging.send — gates managing (create/edit/delete) saved messages. */
  canSend?: boolean;
  canUpload?: boolean;
  canAddToLibrary?: boolean;
  aiAssistEnabled?: boolean;
  onSent: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [staged, setStaged] = useState<MediaAsset[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [msgPickerOpen, setMsgPickerOpen] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState<InboxAiReplyDraft | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  // A tab switch reuses this component instance. Never carry a human or AI
  // draft (or an attachment) from one learner's conversation into another.
  useEffect(() => {
    setText("");
    setError(null);
    setStaged([]);
    setSuggestion(null);
  }, [conversationId]);

  // Drop a saved message in at the caret (or append), so it composes with
  // whatever the user already typed rather than replacing it.
  function insertMessage(body: string) {
    setMsgPickerOpen(false);
    const ta = taRef.current;
    setText((prev) => {
      if (!ta) return prev ? `${prev}\n${body}` : body;
      const start = ta.selectionStart ?? prev.length;
      const end = ta.selectionEnd ?? prev.length;
      const next = prev.slice(0, start) + body + prev.slice(end);
      // Restore the caret after the inserted text on the next paint.
      requestAnimationFrame(() => {
        ta.focus();
        const pos = start + body.length;
        ta.setSelectionRange(pos, pos);
      });
      return next;
    });
  }

  async function submit() {
    const body = text.trim();
    if ((!body && staged.length === 0) || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await sendTwMessageInThread(conversationId, body, staged.map((a) => a.id));
      if (!r.ok) {
        setError(r.errorMessage ?? `Send failed${r.errorCode ? ` (${r.errorCode})` : ""}`);
        return;
      }
      setText("");
      setStaged([]);
      // Return focus to the textarea so the user can keep typing.
      requestAnimationFrame(() => taRef.current?.focus());
      onSent();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function suggestReply() {
    if (suggesting || busy) return;
    setSuggesting(true);
    setError(null);
    try {
      setSuggestion(await suggestTwConversationReply(conversationId));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSuggesting(false);
    }
  }

  function useSuggestion() {
    if (!suggestion) return;
    setText(suggestion.body);
    setSuggestion(null);
    requestAnimationFrame(() => taRef.current?.focus());
  }

  // WhatsApp-style key handling:
  //   Enter               → send
  //   Shift+Enter         → newline
  //   Ctrl/Cmd+Enter      → also send (kept for muscle memory)
  //   IME composition     → let the composition finish, don't send
  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter") return;
    // e.nativeEvent.isComposing is true while an IME is active (e.g. picking
    // a CJK candidate). Enter there confirms the character, not the message.
    if (e.nativeEvent.isComposing) return;
    if (e.shiftKey) return; // allow newline
    e.preventDefault();
    void submit();
  }

  return (
    <div>
      {suggestion && (
        <div className="mb-2 rounded-xl border border-brand-violet/25 bg-brand-violet/5 px-3 py-2.5">
          <div className="flex items-center gap-2">
            <Icon name="spark" size={13} strokeWidth={2} className="text-brand-violet" />
            <span className="text-[12px] font-semibold text-ink">AI suggested reply</span>
            <span className="ml-auto font-mono text-[9px] uppercase tracking-[.08em] text-mute">Review before sending</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-[13px] leading-[1.45] text-ink">{suggestion.body}</p>
          <p className="mt-1.5 text-[11px] text-mute">{suggestion.rationale}</p>
          <div className="mt-2 flex items-center gap-2">
            <button type="button" onClick={useSuggestion} className="rounded-md bg-brand-violet px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-violet/90">
              Use draft
            </button>
            <button type="button" onClick={() => setSuggestion(null)} className="rounded-md px-2 py-1 text-[11px] font-semibold text-mute hover:bg-warm hover:text-ink">
              Dismiss
            </button>
            <button type="button" onClick={() => void suggestReply()} disabled={suggesting} className="ml-auto rounded-md px-2 py-1 text-[11px] font-semibold text-brand-violet hover:bg-brand-violet/10 disabled:opacity-50">
              {suggesting ? "Drafting…" : "Try again"}
            </button>
          </div>
        </div>
      )}
      {staged.length > 0 && (
        <StagedStrip
          assets={staged}
          onRemove={(id) => setStaged((prev) => prev.filter((a) => a.id !== id))}
          className="mb-2 px-1"
        />
      )}
      <div className="flex items-end gap-2 rounded-full border border-rule bg-paper px-3 py-2 transition focus-within:border-state-ok/50">
        {canUpload && (
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="mb-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-mute transition hover:bg-warm hover:text-brand-violet"
            aria-label="Attach file"
            title="Attach file"
          >
            <Icon name="plus" size={18} strokeWidth={2} />
          </button>
        )}
        {aiAssistEnabled && (
          <button
            type="button"
            onClick={() => void suggestReply()}
            disabled={suggesting || busy}
            className="mb-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-brand-violet transition hover:bg-brand-violet/10 disabled:cursor-wait disabled:opacity-50"
            aria-label="Draft a reply with AI"
            title="Draft a reply with AI"
          >
            <Icon name="spark" size={16} strokeWidth={2} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setMsgPickerOpen(true)}
          className="mb-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-mute transition hover:bg-warm hover:text-brand-violet"
          aria-label="Insert saved message"
          title="Insert a saved message"
        >
          <Icon name="message-square" size={16} strokeWidth={2} />
        </button>
        <textarea
          ref={taRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          rows={1}
          placeholder="Type a message…"
          className="max-h-[160px] min-h-[24px] flex-1 resize-none bg-transparent py-1.5 text-[14px] leading-[1.35] text-ink placeholder:text-mute outline-none"
          disabled={busy}
        />
        {/* Right-side placeholder — kept empty for now to leave room for
            future actions (voice, emoji). No Send button — Enter sends. */}
        <span className="mb-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center text-mute">
          {busy ? (
            <span className="animate-pulse text-[10px] font-mono">…</span>
          ) : (
            <span className="mono-cap text-[8.5px] tracking-[.08em] text-hint" title="Press Enter to send · Shift+Enter for a new line">
              ↵
            </span>
          )}
        </span>
      </div>
      {error && (
        <div className="mt-2 rounded-lg border border-state-warn/30 bg-state-warn/10 px-3 py-2 text-[12px] text-state-warn">
          {error}
        </div>
      )}
      {pickerOpen && (
        <AttachmentPicker
          channel={channel}
          canUpload={canUpload}
          canAddToLibrary={canAddToLibrary}
          onSelected={(asset) => {
            if (staged.length >= 10) {
              setError("You can attach at most 10 files per message.");
            } else if (!staged.some((a) => a.id === asset.id)) {
              setStaged((prev) => [...prev, asset]);
            }
            setPickerOpen(false);
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
      {msgPickerOpen && (
        <MessagePicker
          canManage={canSend}
          onPick={insertMessage}
          onClose={() => setMsgPickerOpen(false)}
        />
      )}
    </div>
  );
}
