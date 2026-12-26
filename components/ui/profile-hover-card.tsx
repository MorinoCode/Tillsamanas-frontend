'use client';

import Image from 'next/image';
import { CheckCircle, Coffee, MapPin, Ticket, Walk } from '@/components/icons';
import { avatarImage } from '@/lib/images';

/**
 * ProfileHoverCard — adapted from the supplied profile hover card.
 *
 * A full-bleed portrait card with the member's real data over a frosted pine
 * ink fade. Hovering (or focusing any control) lifts the card and zooms the
 * portrait; under prefers-reduced-motion the card stays still.
 *
 * Changes for this product:
 * - No followers/following counters or Follow button: those features do not
 *   exist here. The card shows the member's city, distance, interests and the
 *   two real actions, Invite to Event and Suggest Plan, plus an accessible
 *   full-card opener for the profile dialog.
 * - The name is one string. Splitting it into per-letter spans (as the supplied
 *   card did) would break Persian cursive joining and read letter by letter.
 * - The Bjork/dark theme tokens were replaced with the "Solig fika" palette
 *   (paper, pine ink, turquoise and saffron) and the project's own 3D icons and
 *   button classes; the hover motion uses CSS transitions, so no animation
 *   library or remote assets are needed.
 */
export interface ProfileHoverCardProps {
  name: string;
  /** Age appended to the name when the member stated it. */
  age?: number | null;
  description?: string;
  image?: string;
  isVerified?: boolean;
  verifiedLabel?: string;
  location: string;
  distance: string;
  interests?: string[];
  /** Preload the portrait when the card is above the fold. */
  priority?: boolean;
  /** Opens the full profile. The card renders an accessible opener only when set. */
  onOpen?: () => void;
  openLabel?: string;
  inviteLabel?: string;
  onInvite: () => void;
  planLabel?: string;
  onPlan: () => void;
  className?: string;
}

const FALLBACK_IMAGE = '/assets/images/avatar-placeholder.png';

export function ProfileHoverCard({
  name,
  age,
  description,
  image,
  isVerified = false,
  verifiedLabel = 'Verified',
  location,
  distance,
  interests = [],
  priority = false,
  onOpen,
  openLabel = 'View profile',
  inviteLabel = 'Invite to Event',
  onInvite,
  planLabel = 'Suggest Plan',
  onPlan,
  className,
}: ProfileHoverCardProps) {
  const src = image || FALLBACK_IMAGE;
  // Three chips fit on one or two tidy rows at every grid width; the card owns
  // this cap so every consumer shows the same amount.
  const chips = interests.slice(0, 3);

  return (
    <article
      data-slot="profile-hover-card"
      className={`group relative z-0 h-[420px] w-full overflow-hidden rounded-[24px] border border-line bg-ink text-paper shadow-[0_20px_38px_-24px_rgba(21,36,32,0.5)] transition-[transform,box-shadow] duration-300 ease-out hover:z-10 focus-within:z-10 motion-safe:hover:-translate-y-1 motion-safe:hover:scale-[1.015] motion-safe:hover:shadow-[0_28px_46px_-24px_rgba(21,36,32,0.55)]${className ? ` ${className}` : ''}`}
    >
      <Image
        {...avatarImage(src)}
        alt=""
        fill
        priority={priority}
        sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
        className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out motion-safe:group-hover:scale-105 motion-safe:group-focus-within:scale-105"
      />

      {/* Ink fade like the supplied card: a full scrim plus a frosted band whose
          mask fades the blur out before its top edge. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(21,36,32,0)_0%,rgba(21,36,32,0.1)_32%,rgba(21,36,32,0.55)_60%,rgba(21,36,32,0.94)_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-60 bg-[linear-gradient(180deg,rgba(21,36,32,0)_0%,rgba(21,36,32,0.5)_55%,rgba(21,36,32,0.92)_100%)] backdrop-blur-[2px] [-webkit-mask-image:linear-gradient(to_top,black_55%,transparent)] [mask-image:linear-gradient(to_top,black_55%,transparent)]"
      />

      {isVerified && (
        <span className="stamp absolute start-4 top-4 z-[2] border-saffron/50 bg-ink/70 text-saffron-light backdrop-blur-sm">
          <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {verifiedLabel}
        </span>
      )}

      {onOpen && (
        <button
          type="button"
          onClick={onOpen}
          aria-label={openLabel}
          className="absolute inset-0 z-[1] cursor-pointer rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-paper"
        />
      )}

      <div className="animate-slide-up pointer-events-none absolute inset-x-0 bottom-0 z-[2] flex flex-col gap-2.5 p-5">
        <div className="min-w-0">
          <h3 className="text-xl font-extrabold leading-snug text-paper drop-shadow-[0_1px_10px_rgba(21,36,32,0.5)] [overflow-wrap:anywhere] [unicode-bidi:plaintext]">
            {name}
            {age ? `, ${age}` : ''}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-paper/80">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{location}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Walk className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-paper">{distance}</span>
            </span>
          </p>
        </div>

        {description && (
          <p className="line-clamp-2 text-xs leading-5 text-paper/80 [overflow-wrap:anywhere] [unicode-bidi:plaintext]">
            {description}
          </p>
        )}

        {chips.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((item, index) => (
              <span
                key={`${item}-${index}`}
                className="rounded-[5px] border border-paper/20 bg-paper/10 px-1.5 py-0.5 text-[10px] font-semibold text-paper/90 backdrop-blur-sm"
              >
                {item}
              </span>
            ))}
          </div>
        )}

        <div className="pointer-events-auto flex gap-2 pt-0.5">
          <button
            type="button"
            onClick={onInvite}
            className="btn-ghost min-h-11 flex-1 border-paper/25 bg-ink/35 px-2 py-2 text-[11px] text-paper backdrop-blur-sm hover:border-paper/45 hover:bg-paper/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
          >
            <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{inviteLabel}</span>
          </button>
          <button
            type="button"
            onClick={onPlan}
            className="btn-primary min-h-11 flex-1 px-2 py-2 text-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
          >
            <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{planLabel}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export default ProfileHoverCard;
