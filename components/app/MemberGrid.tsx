'use client';

import React, { useMemo } from 'react';
import ReadingMorphCard, { type ReadingStat } from '@/components/ui/reading-morph-card';
import { COPY as CARD_COPY } from '@/components/app/HomeMembers';
import { RefreshButton } from '@/components/app/RefreshButton';
import { LANDING_BUTTON } from '@/components/app/landingStyles';
import { DOCUMENT_LANG, interestLabel, type Language } from '@/lib/i18n';
import { avatarImage } from '@/lib/images';
import { formatDistance, formatLocation } from '@/lib/location';
import styles from './EventsTab.module.css';

const MAX_INTERESTS = 3;
// The shared button in this page's style, without its icon.
const REFRESH_BUTTON = `${LANDING_BUTTON} disabled:opacity-60 [&>svg]:hidden`;

interface MemberCardProps {
  name: string;
  imageUrl: string;
  city: string;
  interests?: string[];
  age?: number | null;
  distanceKm?: number | null;
  /** Shown before the interests; only members see who is verified. */
  verifiedLabel?: string;
  synopsis: string;
  actionLabel: string;
  onAction: () => void;
  onOpen: () => void;
  priority: boolean;
  lang: Language;
}

/** A member drawn as an event card: the pill acts, the rest of the card opens the profile. */
export function MemberCard({
  name,
  imageUrl,
  city,
  interests,
  age,
  distanceKm,
  verifiedLabel,
  synopsis,
  actionLabel,
  onAction,
  onOpen,
  priority,
  lang,
}: MemberCardProps) {
  const copy = CARD_COPY[lang];
  const shownInterests = (Array.isArray(interests) ? interests : [])
    .slice(0, MAX_INTERESTS)
    .map((interest) => interestLabel(interest, lang));

  // The card measures itself again whenever its stats change identity.
  const stats = useMemo<ReadingStat[]>(() => {
    const distance = formatDistance(distanceKm, lang);
    return [
      ...(typeof age === 'number' ? [{ value: copy.number(age), label: copy.age }] : []),
      { value: formatLocation(undefined, city, lang), label: copy.city },
      ...(distance ? [{ value: distance.value, label: distance.suffix }] : []),
    ];
  }, [age, city, distanceKm, copy, lang]);

  return (
    <article data-testid="nearby-card" onClick={onOpen} className="cursor-pointer">
      <ReadingMorphCard
        title={name}
        author={[verifiedLabel, ...shownInterests].filter(Boolean).join(' · ')}
        synopsis={synopsis}
        stats={stats}
        scenes={[{ src: avatarImage(imageUrl).src, alt: '' }]}
        resumeLabel={actionLabel}
        actionAriaLabel={`${actionLabel} — ${name}`}
        onResume={onAction}
        onOpen={onOpen}
        priority={priority}
        width="100%"
        height="var(--card-height, 544px)"
        dir={DOCUMENT_LANG[lang].dir}
        labels={{ roleDescription: copy.role }}
      />
    </article>
  );
}

export function MemberCards({ children }: { children: React.ReactNode }) {
  return <div className={styles.cards}>{children}</div>;
}

/** What stands in for the cards while there are none: loading, empty or failed. */
export function MembersNotice({
  text,
  failed = false,
  onRefresh,
  lang,
}: {
  text: string;
  failed?: boolean;
  onRefresh?: () => Promise<void> | void;
  lang: Language;
}) {
  return (
    <div
      role={failed ? 'alert' : 'status'}
      className="flex flex-col items-center gap-4 rounded-[22px] bg-surface px-6 py-14 text-center"
    >
      <p className="text-base font-semibold text-ink/80 sm:text-lg">{text}</p>
      {onRefresh && (
        <RefreshButton
          onRefresh={onRefresh}
          lang={lang}
          kind={failed ? 'retry' : 'refresh'}
          className={REFRESH_BUTTON}
        />
      )}
    </div>
  );
}
