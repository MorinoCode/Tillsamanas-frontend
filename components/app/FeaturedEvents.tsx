'use client';

import React, { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import ReadingMorphCard from '@/components/ui/reading-morph-card';
import { CurvedCarousel } from '@/components/app/CurvedCarousel';
import { DOCUMENT_LANG, type Language } from '@/lib/i18n';
import { localizedHref, pathWithoutLocale } from '@/lib/routes';
import type { HomeCard, HomeCardText } from '@/lib/types';

const ROLE_DESCRIPTION: Record<Language, string> = {
  fa: 'کارت رویداد',
  sv: 'evenemangskort',
  en: 'event card',
};

/** One admin-managed card, event or member; the title and the button lead to the same link. */
export function FeaturedCard({
  text,
  imageUrl,
  linkUrl,
  roleDescription,
  lang,
}: {
  text: HomeCardText;
  imageUrl: string;
  linkUrl: string;
  roleDescription: string;
  lang: Language;
}) {
  const router = useRouter();
  // The card face has room for three facts once it is open.
  const stats = useMemo(
    () => text.stats.map((fact, i) => ({ ...fact, restOnly: i === 3 })),
    [text]
  );
  const isInternal = linkUrl.startsWith('/');
  const href = isInternal ? localizedHref(lang, pathWithoutLocale(linkUrl)) : linkUrl;
  const open = () => (isInternal ? router.push(href) : window.location.assign(href));

  return (
    <article onClick={open} className="cursor-pointer">
      <ReadingMorphCard
        title={text.title}
        author={text.subtitle}
        synopsis={text.description}
        stats={stats}
        scenes={[{ src: imageUrl, alt: text.title }]}
        resumeLabel={text.buttonLabel}
        actionAriaLabel={`${text.buttonLabel} — ${text.title}`}
        onResume={open}
        onOpen={open}
        openHref={href}
        width="100%"
        height="var(--card-height, 544px)"
        dir={DOCUMENT_LANG[lang].dir}
        labels={{ roleDescription }}
      />
    </article>
  );
}

/** The admin-managed cards of the featured events section. */
export function FeaturedEvents({ cards, lang }: { cards: HomeCard[]; lang: Language }) {
  return (
    <CurvedCarousel
      count={cards.length}
      renderCard={(index) => (
        <FeaturedCard
          text={cards[index].content[lang]}
          imageUrl={cards[index].imageUrl}
          linkUrl={cards[index].linkUrl}
          roleDescription={ROLE_DESCRIPTION[lang]}
          lang={lang}
        />
      )}
    />
  );
}
