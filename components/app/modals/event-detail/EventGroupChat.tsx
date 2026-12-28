'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { flowErrorMessage } from '@/lib/flowErrors';
import type { Language } from '@/lib/i18n';
import type { EventChatMessageItem, EventMessageChannel } from '@/lib/types';
import { CHANNEL_COPY, MESSAGE_COPY } from './conversationCopy';
import { EventMessageRow } from './EventMessageRow';
import { upsertMessage, useEventConversation } from './useEventConversation';

interface EventGroupChatProps {
  eventId: string;
  lang: Language;
  /** CHAT: host and approved guests. PUBLIC: comments every member can read. */
  channel?: EventMessageChannel;
  currentUserId?: string;
  viewerIsHost?: boolean;
  /** One mute covers the whole event, so only one of the two sections shows it. */
  showMute?: boolean;
  onReportMessage?: (messageId: string, label: string) => void;
}

type Composer = { mode: 'reply' | 'edit'; message: EventChatMessageItem } | null;

/** Mount with `key={event.id}`: drafts and messages belong to one event. */
export const EventGroupChat: React.FC<EventGroupChatProps> = ({
  eventId,
  lang,
  channel = 'CHAT',
  currentUserId,
  viewerIsHost = false,
  showMute = true,
  onReportMessage,
}) => {
  const copy = CHANNEL_COPY[channel][lang];
  const shared = MESSAGE_COPY[lang];
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [composer, setComposer] = useState<Composer>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const heightBeforeOlder = useRef<number | null>(null);
  // The guard must be synchronous: Enter twice arrives before a re-render.
  const busyRef = useRef(false);
  const conversation = useEventConversation(eventId, channel, expanded);
  const { page, loadFailed, loadingOlder } = conversation;
  const messages = page?.messages ?? [];
  const archived = page?.archived ?? false;
  const muted = page?.muted ?? false;
  const newestId = messages[messages.length - 1]?.id;
  const oldestId = messages[0]?.id;
  const panelId = `event-${channel.toLowerCase()}-${eventId}`;

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && expanded) list.scrollTop = list.scrollHeight;
  }, [expanded, newestId]);

  // Older messages appear above; keep the one being read where it was.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || heightBeforeOlder.current === null) return;
    list.scrollTop += list.scrollHeight - heightBeforeOlder.current;
    heightBeforeOlder.current = null;
  }, [oldestId]);

  const run = async (work: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await work();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const startComposer = (next: Composer) => {
    // Leaving an edit must not leave the edited text behind as a new message.
    if (next?.mode === 'edit') setDraft(next.message.text);
    else if (composer?.mode === 'edit') setDraft('');
    setComposer(next);
    setError(null);
    inputRef.current?.focus();
  };

  const submit = () =>
    run(async () => {
      const text = draft.trim();
      if (!text || archived) return;
      const result =
        composer?.mode === 'edit'
          ? await api.editEventMessage(eventId, composer.message.id, text)
          : await api.sendEventChatMessage(
              eventId,
              text,
              `ev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              { channel, replyToId: composer?.message.id }
            );
      if (result.success && result.message) {
        const saved = result.message;
        setDraft('');
        setComposer(null);
        conversation.patch((current) => ({
          ...current,
          messages: upsertMessage(current.messages, saved),
        }));
        return;
      }
      if (result.archived) {
        conversation.patch((current) => ({ ...current, archived: true }));
        return;
      }
      setError(flowErrorMessage(result.code, lang, result.error, shared.sendFailed));
    });

  const remove = (message: EventChatMessageItem) => {
    if (!window.confirm(shared.confirmDelete)) return;
    void run(async () => {
      const result = await api.deleteEventMessage(eventId, message.id);
      if (!result.success) {
        setError(flowErrorMessage(result.code, lang, result.error, shared.deleteFailed));
        return;
      }
      if (composer?.message.id === message.id) startComposer(null);
      // Other messages may quote this one, so read the server's copy again.
      await conversation.reload();
    });
  };

  const toggleMute = () =>
    run(async () => {
      if (await api.setEventMuted(eventId, !muted)) {
        conversation.patch((current) => ({ ...current, muted: !muted }));
      } else setError(shared.muteFailed);
    });

  const showOlder = async () => {
    heightBeforeOlder.current = listRef.current?.scrollHeight ?? null;
    setError(null);
    if (!(await conversation.loadOlder())) {
      heightBeforeOlder.current = null;
      setError(shared.olderFailed);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape' && composer) {
      // Escape leaves the reply or edit first; the next one closes the dialog.
      event.preventDefault();
      event.nativeEvent.stopImmediatePropagation();
      startComposer(null);
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <section className="mb-6 rounded-xl border border-line bg-raised p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-ink">{copy.title}</h3>
          <p className="text-[11px] leading-5 text-ink/65">{copy.subtitle}</p>
        </div>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((value) => !value)}
          className="btn-ghost min-h-11 shrink-0 px-3 py-1.5 text-[11px]"
        >
          {expanded ? copy.toggleHide : copy.toggleShow}
        </button>
      </div>

      {expanded && (
        <div id={panelId} className="mt-3 space-y-2.5 border-t border-line pt-3">
          {showMute && page ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void toggleMute()}
              className="min-h-11 text-[11px] font-semibold text-ink/70 underline underline-offset-4 hover:text-brand disabled:opacity-60"
            >
              {muted ? shared.unmute : shared.mute}
            </button>
          ) : null}
          {archived && (
            <p
              role="status"
              className="rounded-lg border border-saffron/25 bg-saffron/10 px-3 py-2 text-[11px] text-ink/75"
            >
              {copy.archived}
            </p>
          )}

          <div
            ref={listRef}
            role="log"
            aria-live="polite"
            aria-label={copy.title}
            tabIndex={0}
            className="max-h-72 space-y-2 overflow-y-auto rounded-lg bg-surface p-2.5"
          >
            {loadFailed ? (
              <div role="alert" className="flex flex-col items-center gap-2 py-4 text-center">
                <p className="text-[11px] text-berry">{copy.loadFailed}</p>
                <button
                  type="button"
                  onClick={() => void conversation.reload()}
                  className="btn-ghost min-h-11 px-3 py-1.5 text-[11px]"
                >
                  {shared.retry}
                </button>
              </div>
            ) : !page ? (
              <p className="py-4 text-center text-[11px] text-ink/65">{shared.loading}</p>
            ) : messages.length === 0 ? (
              <p className="py-4 text-center text-[11px] text-ink/65">{copy.empty}</p>
            ) : null}
            {page?.nextCursor ? (
              <button
                type="button"
                disabled={loadingOlder}
                onClick={() => void showOlder()}
                className="btn-ghost mx-auto min-h-11 px-3 py-1.5 text-[11px] disabled:opacity-60"
              >
                {loadingOlder ? shared.loading : shared.older}
              </button>
            ) : null}
            {messages.map((message) => (
              <EventMessageRow
                key={message.id}
                message={message}
                lang={lang}
                isMine={Boolean(currentUserId && message.senderId === currentUserId)}
                viewerIsHost={viewerIsHost}
                readOnly={archived}
                onReply={(target) => startComposer({ mode: 'reply', message: target })}
                onEdit={(target) => startComposer({ mode: 'edit', message: target })}
                onDelete={remove}
                onReport={onReportMessage}
              />
            ))}
          </div>

          {error && (
            <p role="alert" className="text-[11px] text-berry">
              {error}
            </p>
          )}

          {page && !archived && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              {composer ? (
                <div className="mb-1.5 flex items-center justify-between gap-2 rounded-lg border-s-2 border-brand/50 bg-surface px-2.5 text-[11px]">
                  <div className="min-w-0 py-1.5 leading-5">
                    <strong className="block text-ink/80">
                      {composer.mode === 'edit'
                        ? shared.editing
                        : shared.replyingTo(composer.message.senderName)}
                    </strong>
                    <span dir="auto" className="block truncate text-ink/65">
                      {composer.message.text}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => startComposer(null)}
                    className="min-h-11 shrink-0 font-semibold text-ink/70 hover:text-brand"
                  >
                    {shared.cancel}
                  </button>
                </div>
              ) : null}
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  dir={draft ? 'auto' : undefined}
                  rows={1}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={onKeyDown}
                  maxLength={2000}
                  placeholder={copy.placeholder}
                  aria-label={copy.placeholder}
                  className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-lg border border-line bg-surface px-3 py-2.5 text-xs text-ink [field-sizing:content] placeholder:text-ink/45 focus:border-brand focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  className="btn-primary min-h-11 rounded-lg px-3.5 py-2 text-xs disabled:opacity-50"
                >
                  {composer?.mode === 'edit' ? shared.save : shared.send}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
};
