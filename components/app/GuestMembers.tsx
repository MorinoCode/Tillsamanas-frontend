'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { COPY as CARD_COPY } from '@/components/app/HomeMembers';
import { MemberCard, MemberCards, MembersNotice } from '@/components/app/MemberGrid';
import { LOAD_FAILED, LOADING } from '@/components/app/NearbyTab';
import { api } from '@/lib/api';
import type { Language } from '@/lib/i18n';
import type { MemberPreview } from '@/lib/types';

const COPY: Record<Language, { empty: string; locked: (name: string) => string }> = {
  fa: {
    empty: 'هنوز عضوی برای نمایش نیست.',
    locked: (name) => `برای دیدن پروفایل ${name} و دعوت به ایونت یا فیکا، وارد شوید یا حساب بسازید.`,
  },
  sv: {
    empty: 'Det finns inga medlemmar att visa än.',
    locked: (name) =>
      `Logga in eller skapa ett konto för att se profilen för ${name} och bjuda in till ett evenemang eller en fika.`,
  },
  en: {
    empty: 'There are no members to show yet.',
    locked: (name) =>
      `Sign in or create an account to see ${name}’s profile and send an invite to an event or a fika.`,
  },
};

/**
 * What a guest sees of the members: the reduced cards of `/users/preview`.
 * Loaded in the browser only, so no member is written into the page's HTML.
 */
export function GuestMembers({ onSignIn, lang }: { onSignIn: () => void; lang: Language }) {
  const [members, setMembers] = useState<MemberPreview[] | null>(null);
  const [failed, setFailed] = useState(false);
  const copy = COPY[lang];

  const load = useCallback(async () => {
    const result = await api.getMemberPreviews();
    setFailed(!result);
    setMembers(result);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (failed) return <MembersNotice failed text={LOAD_FAILED[lang]} onRefresh={load} lang={lang} />;
  if (!members) return <MembersNotice text={LOADING[lang]} lang={lang} />;
  if (members.length === 0) return <MembersNotice text={copy.empty} lang={lang} />;

  return (
    <MemberCards>
      {members.map((member, index) => (
        <MemberCard
          // The API sends no id to a guest, and the list never reorders.
          key={index}
          name={member.name}
          imageUrl={member.avatarUrl}
          city={member.city}
          interests={member.interests}
          synopsis={copy.locked(member.name)}
          actionLabel={CARD_COPY[lang].meet}
          onAction={onSignIn}
          onOpen={onSignIn}
          priority={index === 0}
          lang={lang}
        />
      ))}
    </MemberCards>
  );
}
