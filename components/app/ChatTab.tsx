'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { Send, Lock, ArrowLeft, ArrowRight, MessageCircle, Ban, Flag } from 'lucide-react';
import { ChatConversation, ChatMessage } from '@/lib/types';
import { DICTIONARY, Language } from '@/lib/i18n';
import { DemoBadge } from '@/components/app/DemoData';

interface ChatTabProps {
  conversations: ChatConversation[];
  activeConversationId: string | null;
  messages: ChatMessage[];
  /** The API reported older rows for this thread. */
  hasMoreHistory?: boolean;
  /** Fetch the next older page; resolves false when it failed. */
  onLoadOlder?: (conversationId: string) => Promise<boolean>;
  onSelectConversation: (conversationId: string | null) => void;
  onSendMessage: (conversationId: string, text: string) => Promise<boolean>;
  onBlockUser?: (userId: string, blocked: boolean) => void;
  onReportMessage?: (message: ChatMessage) => void;
  onOpenEvent?: (eventId: string) => void;
  lang: Language;
}

export const ChatTab: React.FC<ChatTabProps> = ({
  conversations,
  activeConversationId,
  messages,
  hasMoreHistory = false,
  onLoadOlder,
  onSelectConversation,
  onSendMessage,
  onBlockUser,
  onReportMessage,
  onOpenEvent,
  lang,
}) => {
  const t = DICTIONARY[lang];
  // One source for every string of this screen: the shared dictionary.
  const surface = t.chatUi;
  const [inputText, setInputText] = useState('');
  const [loadingOlder, setLoadingOlder] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastMessageKeyRef = useRef<string | null>(null);

  // Only the selected conversation may render as open: falling back to
  // conversations[0] showed a thread that was never joined, loaded or read.
  const activeConv = conversations.find((c) => c.id === activeConversationId) || null;
  const participantDeleted = Boolean(
    activeConv?.participantDeleted || activeConv?.participant?.deleted
  );

  useEffect(() => {
    const newest = messages[messages.length - 1];
    const key = `${activeConversationId ?? ''}:${newest?.id ?? ''}`;
    // Loading an older page does not change the newest message. Scrolling to
    // the bottom then would hide the rows that were just loaded.
    if (key === lastMessageKeyRef.current) return;
    lastMessageKeyRef.current = key;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeConversationId]);

  // A draft belongs to the thread it was typed in. Keeping it while switching
  // threads sent a personal note to the wrong member.
  useEffect(() => {
    setInputText('');
    setLoadingOlder(false);
  }, [activeConversationId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputText.trim();
    if (!text || !activeConv) return;
    setInputText('');
    const sent = await onSendMessage(activeConv.id, text);
    // The optimistic bubble is removed on failure; put the text back so the
    // member can retry without retyping it.
    if (!sent) setInputText(text);
  };

  return (
    <div className="flex h-[600px] flex-col overflow-hidden rounded-2xl border border-line bg-paper md:flex-row">
      {/* Conversations sidebar */}
      <div
        className={`flex w-full flex-col border-line bg-surface md:w-80 md:border-e ${
          activeConversationId ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="border-b border-line p-4">
          <h3 className="text-lg font-extrabold text-ink">{t.chat}</h3>
          <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-saffron/30 bg-saffron-wash p-2.5 text-[11px] leading-5 text-saffron-ink">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{surface.gatedAlert}</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 ? (
            <div className="flex flex-col items-center gap-2 p-8 text-center text-xs text-ink/65">
              <MessageCircle className="h-8 w-8 text-ink/20" />
              <span>{surface.emptyList}</span>
            </div>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelectConversation(conv.id)}
                className={`flex w-full items-center gap-3 border-b border-line p-3.5 text-start transition ${
                  activeConv?.id === conv.id
                    ? 'border-s-2 border-s-brand bg-brand-wash'
                    : 'hover:bg-raised'
                }`}
              >
                <div className="relative shrink-0">
                  <Image
                    src={conv.participant?.avatarUrl || '/assets/images/avatar-placeholder.png'}
                    alt=""
                    width={44}
                    height={44}
                    sizes="44px"
                    className="h-11 w-11 rounded-full border border-line object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="mb-0.5 flex items-center justify-between">
                    <h4 className="truncate text-xs font-bold text-ink">{conv.participant?.name}</h4>
                    <span className="flex items-center gap-1 text-[10px] text-ink/65">
                      {conv.lastMessageTime}
                      {conv.unreadCount > 0 && (
                        <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-berry px-1 text-[9px] font-bold text-white">
                          {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                        </span>
                      )}
                    </span>
                  </div>
                  <span className="mb-1 flex items-center gap-1.5 truncate text-[10px] font-semibold text-brand">
                    <span className="truncate">{conv.contextTitle}</span>
                    {conv.isDemo && <DemoBadge lang={lang} />}
                  </span>
                  <p className="truncate text-[11px] text-ink/70">{conv.lastMessage}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Thread */}
      <div className={`flex-1 flex-col bg-paper ${!activeConversationId ? 'hidden md:flex' : 'flex'}`}>
        {activeConv ? (
          <>
            <div className="flex items-center justify-between border-b border-line bg-surface p-3.5 px-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectConversation(null)}
                  className="rounded-full p-1.5 text-ink/70 hover:bg-raised md:hidden"
                  aria-label={surface.backToConversations}
                >
                  {lang === 'fa' ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
                </button>
                <Image
                  src={activeConv.participant?.avatarUrl || '/assets/images/avatar-placeholder.png'}
                  alt=""
                  width={36}
                  height={36}
                  sizes="36px"
                  className="h-9 w-9 rounded-full border border-line object-cover"
                />
                <div>
                  <h4 className="text-xs font-bold text-ink">{activeConv.participant?.name}</h4>
                </div>
              </div>

              <span className="stamp inline-flex max-w-[45%] truncate border-brand/25 bg-brand-wash text-brand-deep">
                {activeConv.eventId && onOpenEvent ? (
                  <button
                    type="button"
                    data-testid="chat-event-context"
                    onClick={() => onOpenEvent(activeConv.eventId!)}
                    className="max-w-full truncate hover:underline"
                  >
                    {activeConv.contextTitle}
                  </button>
                ) : (
                  <span className="truncate">{activeConv.contextTitle}</span>
                )}
              </span>
              {activeConv.isDemo && <DemoBadge lang={lang} className="hidden sm:inline-flex" />}
              {onBlockUser && activeConv.participant?.id && !activeConv.isBlocked && !participantDeleted && (
                <button
                  type="button"
                  onClick={() => {
                    const confirmed = window.confirm(surface.blockConfirm);
                    if (confirmed) onBlockUser(activeConv.participant.id, true);
                  }}
                  aria-label={surface.blockAria}
                  className="rounded-full p-1.5 text-ink/60 transition hover:bg-berry/10 hover:text-berry"
                >
                  <Ban className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {participantDeleted && (
              <div
                role="status"
                className="flex items-start gap-2 border-b border-line bg-raised px-4 py-2.5 text-[11px] leading-5 text-ink/70"
              >
                <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{surface.deletedMember}</span>
              </div>
            )}

            {activeConv.isBlocked && (
              <div
                role="status"
                className="flex items-start gap-2 border-b border-berry/20 bg-berry/10 px-4 py-2.5 text-[11px] leading-5 text-berry"
              >
                <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{activeConv.blockedByMe ? surface.blockedByMe : surface.blockedByOther}</span>
              </div>
            )}

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
              {hasMoreHistory && onLoadOlder && (
                <div className="flex justify-center" aria-live="polite">
                  <button
                    type="button"
                    disabled={loadingOlder}
                    aria-busy={loadingOlder}
                    onClick={() => {
                      setLoadingOlder(true);
                      void onLoadOlder(activeConv.id).finally(() =>
                        setLoadingOlder(false)
                      );
                    }}
                    className="btn-ghost px-3 py-1.5 text-[11px]"
                  >
                    {loadingOlder ? surface.loadingOlder : surface.loadOlder}
                  </button>
                </div>
              )}
              <div className="mx-auto max-w-md rounded-xl border border-line bg-surface px-3 py-2 text-center text-[11px] leading-5 text-ink/65">
                🔒{' '}
                {surface.gatedIntro}{' '}
                <strong className="text-ink/80">«{activeConv.contextTitle}»</strong>
                {activeConv.isDemo && (
                  <>
                    {' '}
                    <DemoBadge lang={lang} />
                  </>
                )}
                {surface.gatedEnding}
              </div>

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex max-w-[82%] flex-col rounded-2xl p-3 text-xs leading-6 ${
                    m.isFromMe
                      ? 'self-end rounded-ee-[4px] bg-brand text-paper'
                      : 'self-start rounded-es-[4px] border border-line bg-surface text-ink'
                  }`}
                >
                  <span>{m.text}</span>
                  <span
                    className={`mt-1.5 flex items-center gap-1 text-[9px] ${
                      m.isFromMe ? 'self-end text-paper/70' : 'self-start text-ink/65'
                    }`}
                  >
                    <span>{m.time}</span>
                    {m.isFromMe && <span>✓✓</span>}
                    {!m.isFromMe && onReportMessage && (
                      <button
                        type="button"
                        onClick={() => onReportMessage(m)}
                        className="ms-1 inline-flex items-center gap-0.5 hover:text-berry"
                      >
                        <Flag className="h-2.5 w-2.5" aria-hidden="true" />
                        {surface.report}
                      </button>
                    )}
                  </span>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {activeConv.isBlocked && onBlockUser && activeConv.blockedByMe && !participantDeleted && (
              <div className="border-t border-line bg-surface p-3 px-4">
                <button
                  type="button"
                  onClick={() => onBlockUser(activeConv.participant.id, false)}
                  className="btn-ghost w-full py-2 text-xs"
                >
                  <Ban className="h-3.5 w-3.5 text-berry" aria-hidden="true" />
                  {surface.unblock}
                </button>
              </div>
            )}

            <form
              onSubmit={handleSend}
              className={`flex items-center gap-2.5 border-t border-line bg-surface p-3 px-4 ${
                activeConv.isBlocked || participantDeleted ? 'hidden' : ''
              }`}
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={surface.typeMessage}
                className="field flex-1 !rounded-full !bg-raised text-xs"
              />
              <button
                type="submit"
                disabled={!inputText.trim()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink bg-ink text-paper transition hover:border-brand hover:bg-brand disabled:opacity-40"
                aria-label={surface.sendMessage}
              >
                <Send className={`h-4 w-4 ${lang === 'fa' ? 'rotate-180' : ''}`} />
              </button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-xs text-ink/70">
            {surface.noSelection}
          </div>
        )}
      </div>
    </div>
  );
};
