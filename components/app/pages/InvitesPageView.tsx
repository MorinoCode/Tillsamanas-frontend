'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { InvitesTab } from '@/components/app/InvitesTab';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Mail } from 'lucide-react';
import { localizedHref } from '@/lib/routes';

export function InvitesPageView() {
  const router = useRouter();
  const {
    invites,
    invitesError,
    handleAcceptInvite,
    handleDeclineInvite,
    conversations,
    setActiveConvId,
    refreshInvites,
    lang,
    t,
  } = useApp();

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6 border-b border-line pb-6">
          <span className="eyebrow">
            <Mail className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>
              {lang === 'fa'
                ? 'مرکز مدیریت دعوت‌نامه‌ها'
                : lang === 'sv'
                  ? 'Inbjudningscenter'
                  : 'Invitation center'}
            </span>
          </span>
          <h1 className="display mt-2 text-2xl text-ink sm:text-3xl">{t.invites}</h1>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-ink/70 sm:text-sm">
            {lang === 'fa'
              ? 'دعوت به ایونت‌ها و پیشنهادات فیکا و قرارهای دریافتی و ارسالی خود را مدیریت کنید.'
              : lang === 'sv'
                ? 'Hantera dina inkommande och utgående evenemangsinbjudningar och fikaplaner.'
                : 'Manage your incoming and outgoing event invites and fika plans.'}
          </p>
        </div>

        <InvitesTab
          receivedInvites={invites.received}
          sentInvites={invites.sent}
          onAccept={handleAcceptInvite}
          onDecline={handleDeclineInvite}
          loadError={invitesError}
          onOpenChatWith={(uid) => {
            const conv = conversations.find((c) => c.participant.id === uid);
            if (conv) setActiveConvId(conv.id);
            router.push(localizedHref(lang, '/chat'));
          }}
          onRefresh={refreshInvites}
          lang={lang}
        />
      </div>
    </ProtectedRoute>
  );
}
