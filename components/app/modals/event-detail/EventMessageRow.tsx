'use client';

import React from 'react';
import type { Language } from '@/lib/i18n';
import { formatMessageTime } from '@/lib/time';
import type { EventChatMessageItem } from '@/lib/types';
import { MESSAGE_COPY } from './conversationCopy';

/** The server enforces the same window; this only hides a button that would fail. */
const EDIT_WINDOW_MS = 15 * 60 * 1000;

interface EventMessageRowProps {
  message: EventChatMessageItem;
  lang: Language;
  isMine: boolean;
  viewerIsHost: boolean;
  readOnly: boolean;
  onReply: (message: EventChatMessageItem) => void;
  onEdit: (message: EventChatMessageItem) => void;
  onDelete: (message: EventChatMessageItem) => void;
  onReport?: (messageId: string, label: string) => void;
}

function systemText(message: EventChatMessageItem, lang: Language): string {
  const copy = MESSAGE_COPY[lang];
  if (message.systemType === 'GUEST_JOINED') {
    return copy.joined(message.senderDeleted ? copy.formerMember : message.senderName);
  }
  if (message.systemType === 'EVENT_CANCELLED') return copy.cancelled;
  const parts = message.systemDetail?.split(',') ?? [];
  if (parts.includes('time') && parts.includes('place')) return copy.changed.both;
  if (parts.includes('time')) return copy.changed.time;
  return parts.includes('place') ? copy.changed.place : copy.changed.other;
}

export const EventMessageRow: React.FC<EventMessageRowProps> = ({
  message,
  lang,
  isMine,
  viewerIsHost,
  readOnly,
  onReply,
  onEdit,
  onDelete,
  onReport,
}) => {
  const copy = MESSAGE_COPY[lang];
  if (message.systemType) {
    return (
      <p className="py-1 text-center text-[11px] text-ink/65">
        {systemText(message, lang)}
        <span className="ms-1.5">{formatMessageTime(message.createdAt, lang)}</span>
      </p>
    );
  }

  const name = message.senderDeleted ? copy.formerMember : message.senderName;
  const quote = message.replyTo;
  const canEdit =
    isMine && !readOnly && Date.now() - new Date(message.createdAt).getTime() < EDIT_WINDOW_MS;
  const actions: { label: string; run: () => void }[] = message.deleted
    ? []
    : [
        ...(readOnly ? [] : [{ label: copy.reply, run: () => onReply(message) }]),
        ...(canEdit ? [{ label: copy.edit, run: () => onEdit(message) }] : []),
        ...(isMine || viewerIsHost ? [{ label: copy.remove, run: () => onDelete(message) }] : []),
        ...(!isMine && !message.senderDeleted && onReport
          ? [{ label: copy.reportMessage, run: () => onReport(message.id, name) }]
          : []),
      ];

  return (
    <article
      className={`rounded-lg px-2.5 py-2 text-xs text-ink ${
        isMine ? 'ms-6 bg-brand-wash' : 'me-6 bg-raised'
      }`}
    >
      <div className="mb-0.5 flex items-center justify-between gap-2 text-[11px] text-ink/65">
        <span className="min-w-0 truncate font-bold text-ink/80">{name}</span>
        <span className="shrink-0">
          {message.editedAt && !message.deleted ? `${copy.edited} · ` : ''}
          {formatMessageTime(message.createdAt, lang)}
        </span>
      </div>
      {quote && !message.deleted ? (
        <blockquote className="mb-1.5 rounded border-s-2 border-brand/50 bg-surface/80 px-2 py-1 text-[11px] leading-5 text-ink/70">
          {quote.deleted ? (
            <span className="italic">{copy.unavailable}</span>
          ) : (
            <>
              <span className="block font-bold">{quote.senderName}</span>
              <span dir="auto" className="line-clamp-2 break-words">
                {quote.text}
              </span>
            </>
          )}
        </blockquote>
      ) : null}
      {message.deleted ? (
        <p className="italic leading-5 text-ink/60">{copy.deleted}</p>
      ) : (
        <p dir="auto" className="whitespace-pre-wrap break-words leading-5">
          {message.text}
        </p>
      )}
      {actions.length > 0 ? (
        <div className="-mb-1 mt-0.5 flex flex-wrap gap-x-3">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={action.run}
              aria-label={`${action.label} — ${name}`}
              className="min-h-9 text-[11px] font-semibold text-ink/65 transition hover:text-brand"
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
    </article>
  );
};
