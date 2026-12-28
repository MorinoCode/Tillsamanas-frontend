'use client';

import React, { useMemo } from 'react';
import { CurvedCarousel } from '@/components/app/CurvedCarousel';
import { FeaturedCard } from '@/components/app/FeaturedEvents';
import type { Language } from '@/lib/i18n';
import type { HomeMember } from '@/lib/types';

/** Words of a member card, shared with the cards of the nearby page. */
export const COPY: Record<
  Language,
  { role: string; meet: string; age: string; city: string; interest: string; number: (n: number) => string }
> = {
  fa: {
    role: 'کارت عضو',
    meet: 'آشنا شو',
    age: 'سن',
    city: 'شهر',
    interest: 'علاقه‌مندی',
    number: (n) => n.toLocaleString('fa-IR'),
  },
  sv: { role: 'medlemskort', meet: 'Lär känna', age: 'Ålder', city: 'Stad', interest: 'Intresse', number: String },
  en: { role: 'member card', meet: 'Get to know', age: 'Age', city: 'City', interest: 'Interest', number: String },
};

/** The member in the words of an event card: age, city and first interest are its three facts. */
function memberText(member: HomeMember, lang: Language) {
  const { name, city, bio, interests } = member.content[lang];
  const copy = COPY[lang];
  return {
    title: name,
    subtitle: interests.slice(1).join(' · '),
    description: bio,
    buttonLabel: copy.meet,
    stats: [
      ...(member.age === null ? [] : [{ value: copy.number(member.age), label: copy.age }]),
      { value: city, label: copy.city },
      ...interests.slice(0, 1).map((value) => ({ value, label: copy.interest })),
    ],
  };
}

/** Admin-managed member cards, drawn as event cards; a guest can only go on to create an account. */
export function HomeMembers({ members, lang }: { members: HomeMember[]; lang: Language }) {
  // The card measures itself again whenever its texts change identity.
  const texts = useMemo(() => members.map((member) => memberText(member, lang)), [members, lang]);
  return (
    <CurvedCarousel
      count={members.length}
      renderCard={(index) => (
        <FeaturedCard
          text={texts[index]}
          imageUrl={members[index].imageUrl}
          linkUrl="/auth/register"
          roleDescription={COPY[lang].role}
          lang={lang}
        />
      )}
    />
  );
}
