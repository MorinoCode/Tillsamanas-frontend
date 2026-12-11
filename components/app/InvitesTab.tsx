'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Coffee, Check, Mail, MessageCircle, Ticket } from 'lucide-react';
import { InviteItem } from '@/lib/types';
import { DICTIONARY, Language, planTypeLabel } from '@/lib/i18n';
import { formatEventDate, formatInviteTime } from '@/lib/time';
import { formatLocation, formatPlanWhenAndLocation } from '@/lib/location';
import { DemoBadge } from '@/components/app/DemoData';

interface InvitesTabProps {
  receivedInvites: InviteItem[];
  sentInvites: InviteItem[];
  onAccept: (inviteId: string) => Promise<void>;
  onDecline: (inviteId: string) => Promise<void>;
  onOpenChatWith: (userId: string) => void;
  lang: Language;
}

export const InvitesTab: React.FC<InvitesTabProps> = ({
  receivedInvites,
  sentInvites,
  onAccept,
  onDecline,
  onOpenChatWith,
  lang,
}) => {
  const t = DICTIONARY[lang];
  const [activeSubTab, setActiveSubTab] = useState<'received' | 'sent'>('received');
  // One decision per invite at a time. The two buttons share this guard: a
  // second action while the first is in flight used to race the optimistic
  // state, and a late rollback could put an accepted card back to PENDING.
  const [pending, setPending] = useState<{ id: string; action: 'accept' | 'decline' } | null>(null);

  const decide = async (inviteId: string, action: 'accept' | 'decline') => {
    if (pending?.id === inviteId) return;
    setPending({ id: inviteId, action });
    try {
      await (action === 'accept' ? onAccept(inviteId) : onDecline(inviteId));
    } finally {
      setPending((current) => (current?.id === inviteId ? null : current));
    }
  };

  const list = activeSubTab === 'received' ? receivedInvites : sentInvites;

  return (
    <div className="pb-16">
      <div className="mb-5 flex border-b border-line">
        <button
          onClick={() => setActiveSubTab('received')}
          className={`relative flex-1 border-b-2 py-3 text-xs font-bold transition ${
            activeSubTab === 'received'
              ? 'border-brand text-brand'
              : 'border-transparent text-ink/65 hover:text-ink'
          }`}
        >
          {t.receivedInvites} ({receivedInvites.length})
        </button>

        <button
          onClick={() => setActiveSubTab('sent')}
          className={`relative flex-1 border-b-2 py-3 text-xs font-bold transition ${
            activeSubTab === 'sent'
              ? 'border-brand text-brand'
              : 'border-transparent text-ink/65 hover:text-ink'
          }`}
        >
          {t.sentInvites} ({sentInvites.length})
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-surface/60 px-6 py-16 text-center">
            <Mail className="h-8 w-8 text-ink/25" />
            <p className="text-xs font-semibold text-ink/70">
              {lang === 'fa'
                ? 'در حال حاضر دعوتی در این بخش ندارید.'
                : lang === 'sv'
                  ? 'Inga inbjudningar i den här fliken än.'
                  : 'No invites in this section yet.'}
            </p>
          </div>
        ) : (
          list.map((inv) => {
            const user = activeSubTab === 'received' ? inv.sender : inv.recipient;
            const isPlan = inv.type === 'PLAN';
            const cancelled = !isPlan && Boolean(inv.event?.cancelledAt);
            const decisionBusy = pending?.id === inv.id;

            return (
              <div
                key={inv.id}
                data-testid="invite-card"
                className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Image
                      src={user?.avatarUrl || '/assets/images/avatar-placeholder.png'}
                      alt=""
                      width={40}
                      height={40}
                      sizes="40px"
                      className="h-10 w-10 rounded-full border border-line object-cover"
                    />
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-bold leading-tight text-ink">
                        {user?.name ||
                          (lang === 'fa' ? 'عضو' : lang === 'sv' ? 'Medlem' : 'Member')}
                        {user?.age ? `, ${user.age}` : ''}
                      </h4>
                      <span className="text-[10px] font-semibold uppercase tracking-stamp text-ink/70">
                        {[
                          formatLocation(undefined, user?.city, lang),
                          formatInviteTime(inv.createdAt, inv.timestamp),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  </div>

                  {inv.status === 'ACCEPTED' ? (
                    <span className="stamp border-forest/35 bg-brand-wash text-brand-deep">
                      {t.accepted}
                    </span>
                  ) : inv.status === 'DECLINED' ? (
                    <span className="stamp border-berry/30 bg-berry/10 text-berry">
                      {t.declined}
                    </span>
                  ) : (
                    <span className="stamp border-saffron/50 bg-saffron-wash text-saffron-ink">
                      {t.pending}
                    </span>
                  )}
                </div>

                {/* Context */}
                <div className="flex items-center gap-3 rounded-xl border border-line bg-raised p-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${
                      isPlan ? 'bg-saffron-wash text-saffron-ink' : 'bg-brand-wash text-brand'
                    }`}
                  >
                    {isPlan ? <Coffee className="h-5 w-5" /> : <Ticket className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h5 className="mb-0.5 flex items-center gap-1.5 truncate text-xs font-bold text-ink">
                      <span className="truncate">
                        {isPlan
                          ? planTypeLabel(inv.plan?.type, lang) ||
                            planTypeLabel('Coffee / Fika', lang)
                          : inv.event?.title ||
                            (lang === 'fa' ? 'رویداد' : lang === 'sv' ? 'Evenemang' : 'Event')}
                      </span>
                      {!isPlan && inv.event?.isDemo && <DemoBadge lang={lang} />}
                      {cancelled && (
                        <span className="stamp border-berry/30 bg-berry/10 text-berry">
                          {lang === 'fa' ? 'لغو شد' : lang === 'sv' ? 'Inställt' : 'Cancelled'}
                        </span>
                      )}
                    </h5>
                    <p className="truncate text-[11px] text-ink/70">
                      {isPlan
                        ? formatPlanWhenAndLocation(inv.plan?.when, inv.plan?.location, lang)
                        : [
                            inv.event?.startsAt
                              ? formatEventDate(inv.event.startsAt, lang)
                              : '',
                            formatLocation(undefined, inv.event?.city, lang),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </p>
                    {isPlan && inv.plan?.note && (
                      <p className="mt-1.5 border-s-2 border-saffron/50 ps-2 text-[11px] leading-5 text-ink/70">
                        «{inv.plan.note}»
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                {activeSubTab === 'received' && inv.status === 'PENDING' && (
                  <div className="flex justify-end gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => void decide(inv.id, 'decline')}
                      disabled={decisionBusy}
                      className="rounded-[8px] border border-line px-4 py-1.5 text-xs font-semibold text-ink/70 transition hover:border-berry/40 hover:bg-berry/5 hover:text-berry disabled:opacity-50"
                    >
                      {t.decline}
                    </button>
                    {!cancelled && (
                      <button
                        type="button"
                        onClick={() => void decide(inv.id, 'accept')}
                        disabled={decisionBusy}
                        className="btn-primary px-5 py-1.5 text-xs disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{t.accept}</span>
                      </button>
                    )}
                  </div>
                )}

                {inv.status === 'ACCEPTED' && user?.id && (
                  <div className="flex justify-end pt-0.5">
                    <button
                      type="button"
                      onClick={() => onOpenChatWith(user.id)}
                      className="btn-ghost px-4 py-1.5 text-xs"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-brand" />
                      <span>{t.chat}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
