'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flag, MessageCircle, Send } from '@/components/icons';
import { api } from '@/lib/api';
import { socketService } from '@/lib/socket';
import { EventChatMessageItem } from '@/lib/types';
import { Language } from '@/lib/i18n';
import { formatMessageTime } from '@/lib/time';

interface EventGroupChatProps {
  eventId: string;
  lang: Language;
  currentUserId?: string;
  onReportMember?: (userId: string, label: string) => void;
}

const COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    toggleShow: string;
    toggleHide: string;
    loading: string;
    loadFailed: string;
    retry: string;
    empty: string;
    archived: string;
    placeholder: string;
    send: string;
    sendFailed: string;
    reportMessage: string;
  }
> = {
  fa: {
    title: 'چت گروهی ایونت',
    subtitle: 'فقط برای میزبان و مهمان‌های تأییدشده',
    toggleShow: 'باز کردن چت',
    toggleHide: 'بستن چت',
    loading: 'در حال بارگذاری پیام‌ها…',
    loadFailed: 'بارگذاری پیام‌های چت گروهی ناموفق بود.',
    retry: 'تلاش دوباره',
    empty: 'هنوز پیامی ارسال نشده؛ اولین پیام هماهنگی را بنویسید!',
    archived: 'این چت گروهی پس از پایان یا لغو رویداد آرشیو شده و فقط قابل مشاهده است.',
    placeholder: 'پیامی برای گروه بنویسید…',
    send: 'ارسال',
    sendFailed: 'ارسال پیام ناموفق بود. دوباره تلاش کنید.',
    reportMessage: 'گزارش پیام',
  },
  sv: {
    title: 'Evenemangets gruppchatt',
    subtitle: 'Endast för värden och godkända gäster',
    toggleShow: 'Öppna chatten',
    toggleHide: 'Stäng chatten',
    loading: 'Laddar meddelanden…',
    loadFailed: 'Kunde inte hämta gruppchatten.',
    retry: 'Försök igen',
    empty: 'Inga meddelanden än — börja koordinera med gruppen!',
    archived: 'Gruppchatten är arkiverad och skrivskyddad efter att evenemanget avslutats eller ställts in.',
    placeholder: 'Skriv ett meddelande till gruppen…',
    send: 'Skicka',
    sendFailed: 'Kunde inte skicka meddelandet. Försök igen.',
    reportMessage: 'Anmäl meddelande',
  },
  en: {
    title: 'Event group chat',
    subtitle: 'Host & approved guests only',
    toggleShow: 'Open chat',
    toggleHide: 'Hide chat',
    loading: 'Loading messages…',
    loadFailed: 'Could not load the group chat.',
    retry: 'Retry',
    empty: 'No messages yet — say hi or coordinate meeting up!',
    archived: 'This group chat is archived and read-only after the event ended or was cancelled.',
    placeholder: 'Message the group…',
    send: 'Send',
    sendFailed: 'Could not send message. Please try again.',
    reportMessage: 'Report message',
  },
};

export const EventGroupChat: React.FC<EventGroupChatProps> = ({
  eventId,
  lang,
  currentUserId,
  onReportMember,
}) => {
  const copy = COPY[lang];
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [messages, setMessages] = useState<EventChatMessageItem[]>([]);
  const [archived, setArchived] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const panelId = `event-group-chat-${eventId}`;

  // Reset per-event state whenever the user opens a different event detail dialog.
  useEffect(() => {
    setMessages([]);
    setArchived(false);
    setDraft('');
    setError(null);
    setLoadError(false);
  }, [eventId]);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    setError(null);
    const page = await api.getEventChat(eventId);
    setLoading(false);
    if (page) {
      setMessages(page.messages);
      setArchived(page.archived);
    } else {
      setLoadError(true);
    }
  }, [eventId]);

  useEffect(() => {
    if (!expanded) return;
    let active = true;
    setLoading(true);
    setLoadError(false);
    setError(null);
    void api.getEventChat(eventId).then((page) => {
      if (!active) return;
      setLoading(false);
      if (page) {
        setMessages(page.messages);
        setArchived(page.archived);
      } else {
        setLoadError(true);
      }
    });

    socketService.joinEventChat(eventId);
    const off = socketService.onEventChatMessage((incoming) => {
      if (incoming.eventId !== eventId) return;
      setMessages((prev) => {
        if (
          prev.some(
            (m) =>
              m.id === incoming.id ||
              (incoming.clientMessageId && m.clientMessageId === incoming.clientMessageId)
          )
        ) {
          return prev;
        }
        return [...prev, incoming];
      });
    });

    return () => {
      active = false;
      off();
      socketService.leaveEventChat(eventId);
    };
  }, [expanded, eventId]);

  useEffect(() => {
    if (expanded && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [expanded, messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending || archived) return;
    setSending(true);
    setError(null);
    try {
      const clientMessageId = `ev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await api.sendEventChatMessage(eventId, text, clientMessageId);
      if (res.success && res.message) {
        setDraft('');
        setMessages((prev) => {
          if (
            prev.some(
              (m) =>
                m.id === res.message!.id ||
                (m.clientMessageId && m.clientMessageId === res.message!.clientMessageId)
            )
          ) {
            return prev;
          }
          return [...prev, res.message!];
        });
        return;
      }
      if (res.archived) {
        setArchived(true);
        return;
      }
      setError(res.error || copy.sendFailed);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mb-6 rounded-xl border border-line bg-raised p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-brand" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-bold text-ink">{copy.title}</h3>
            <p className="text-[10px] text-ink/60">{copy.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((v) => !v)}
          className="btn-ghost min-h-11 px-3 py-1.5 text-[11px]"
        >
          {expanded ? copy.toggleHide : copy.toggleShow}
        </button>
      </div>

      {expanded && (
        <div id={panelId} className="mt-3 space-y-2.5 border-t border-line pt-3">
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
            className="max-h-56 space-y-2 overflow-y-auto rounded-lg bg-surface p-2.5"
          >
            {loading ? (
              <p className="py-4 text-center text-[11px] text-ink/60">{copy.loading}</p>
            ) : loadError ? (
              <div role="alert" className="flex flex-col items-center gap-2 py-4 text-center">
                <p className="text-[11px] text-berry">{copy.loadFailed}</p>
                <button
                  type="button"
                  onClick={() => void fetchHistory()}
                  className="btn-ghost min-h-11 px-3 py-1.5 text-[11px]"
                >
                  {copy.retry}
                </button>
              </div>
            ) : messages.length === 0 ? (
              <p className="py-4 text-center text-[11px] text-ink/60">{copy.empty}</p>
            ) : (
              messages.map((msg) => {
                const isMine = Boolean(currentUserId && msg.senderId === currentUserId);
                return (
                  <div
                    key={msg.id}
                    className={`rounded-lg px-2.5 py-2 text-xs ${
                      isMine ? 'ms-6 bg-brand-wash text-ink' : 'me-6 bg-raised text-ink'
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] text-ink/60">
                      <span className="font-bold text-ink/80">{msg.senderName}</span>
                      <div className="flex items-center gap-2">
                        <span>{formatMessageTime(msg.createdAt, lang)}</span>
                        {!isMine && !msg.senderDeleted && onReportMember && (
                          <button
                            type="button"
                            onClick={() => onReportMember(msg.senderId, msg.senderName)}
                            aria-label={`${copy.reportMessage} — ${msg.senderName}`}
                            title={copy.reportMessage}
                            className="inline-flex h-6 w-6 items-center justify-center rounded text-ink/50 transition hover:bg-berry/10 hover:text-berry"
                          >
                            <Flag className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap break-words leading-5">{msg.text}</p>
                  </div>
                );
              })
            )}
          </div>

          {error && (
            <p role="alert" className="text-[11px] text-berry">
              {error}
            </p>
          )}

          {!archived && (
            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={2000}
                placeholder={copy.placeholder}
                aria-label={copy.placeholder}
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink/45 focus:border-brand focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                aria-label={copy.send}
                className="btn-primary inline-flex min-h-11 items-center gap-1 rounded-lg px-3.5 py-2 text-xs disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.send}</span>
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
};
