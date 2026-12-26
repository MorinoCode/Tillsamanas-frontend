import Link from 'next/link';
import { Compass, MapPin } from '@/components/icons';
import { CITY_HUBS, cityHubPath } from '@/lib/cities';
import {
  EVENT_BROWSE_LABELS,
  EVENT_CITY_LABELS,
  EVENT_GUIDE_LABELS,
} from '@/lib/eventBrowse';
import { GUIDE_SLUGS, guidePath } from '@/lib/guides';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';

/**
 * City and guide browse strip on the public events list. Each language links
 * the four city hub pages and the editorial guides, so visitors (and crawlers)
 * can move from the live feed to the city pages and guides in one click.
 */
export function EventsBrowseStrip({ lang }: { lang: Language }) {
  const copy = EVENT_BROWSE_LABELS[lang];

  return (
    <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-line bg-surface px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
      <nav aria-label={copy.citiesAria} className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
          <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>{copy.citiesLead}</span>
        </span>
        <ul className="flex flex-wrap items-center gap-2">
          {CITY_HUBS.map((hub) => (
            <li key={hub.slug}>
              <Link
                href={localizedHref(lang, cityHubPath(hub.slug))}
                className="inline-flex rounded-full border border-line bg-paper px-3 py-1.5 text-[11px] font-semibold text-ink/75 transition hover:border-brand hover:text-brand"
              >
                {EVENT_CITY_LABELS[lang][hub.slug]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <nav aria-label={copy.guidesAria} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
          <Compass className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>{copy.guidesLead}</span>
        </span>
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {GUIDE_SLUGS.map((slug) => (
            <li key={slug}>
              <Link
                href={localizedHref(lang, guidePath(slug))}
                className="text-[11px] font-semibold text-brand hover:underline"
              >
                {EVENT_GUIDE_LABELS[lang][slug]}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href={localizedHref(lang, '/guides')}
              className="text-[11px] font-semibold text-ink/70 hover:text-brand hover:underline"
            >
              {copy.allGuides}
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}
