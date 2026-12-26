import Link from 'next/link';
import { MapPin } from '@/components/icons';
import { CITY_HUBS, cityHubPath, type CityHubSlug } from '@/lib/cities';
import { CITY_HUB_COPY } from '@/lib/cityPages';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';

/** Pill link class shared by the city hub and related-page links. */
export const PILL_CLASS =
  'rounded-full border border-line bg-surface px-4 py-2 text-xs font-bold text-ink/80 transition hover:border-brand hover:text-brand';

interface InfoBreadcrumbProps {
  ariaLabel: string;
  homeHref: string;
  homeLabel: string;
  currentLabel: string;
  /** Optional middle step, e.g. Home → Guides → article. */
  parent?: { href: string; label: string };
}

/** Home → page (or Home → parent → page) breadcrumb shared by the info pages. */
export function InfoBreadcrumb({
  ariaLabel,
  homeHref,
  homeLabel,
  currentLabel,
  parent,
}: InfoBreadcrumbProps) {
  return (
    <nav aria-label={ariaLabel} className="mb-6 text-xs text-ink/65">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link href={homeHref} className="font-semibold hover:text-brand">
            {homeLabel}
          </Link>
        </li>
        {parent ? (
          <>
            <li aria-hidden="true">/</li>
            <li>
              <Link href={parent.href} className="font-semibold hover:text-brand">
                {parent.label}
              </Link>
            </li>
          </>
        ) : null}
        <li aria-hidden="true">/</li>
        <li aria-current="page" className="text-ink/80">
          {currentLabel}
        </li>
      </ol>
    </nav>
  );
}

interface CityHubLinksProps {
  lang: Language;
  title: string;
  /** Current hub on a city page: the other cities are shown instead. */
  excludeSlug?: CityHubSlug;
}

/** City-hub pill links shared by the info pages, guides and city hubs. */
export function CityHubLinks({ lang, title, excludeSlug }: CityHubLinksProps) {
  const hubs = excludeSlug ? CITY_HUBS.filter((hub) => hub.slug !== excludeSlug) : CITY_HUBS;
  return (
    <nav aria-label={title} className="mt-12 border-t border-line pt-8">
      <h2 className="display text-xl text-ink">{title}</h2>
      <ul className="mt-4 flex flex-wrap gap-2.5">
        {hubs.map((hub) => (
          <li key={hub.slug}>
            <Link
              href={localizedHref(lang, cityHubPath(hub.slug))}
              className={`inline-flex items-center gap-1.5 ${PILL_CLASS}`}
            >
              <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span>{CITY_HUB_COPY[hub.slug][lang].cityLabel}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
