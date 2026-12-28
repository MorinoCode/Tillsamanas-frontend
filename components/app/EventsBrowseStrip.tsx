import Link from 'next/link';
import { DROPDOWN_ROWS, LandingDropdown } from '@/components/app/LandingDropdown';
import { LandingSection } from '@/components/app/LandingSectionHeader';
import { CITY_HUBS, cityHubPath } from '@/lib/cities';
import {
  EVENT_BROWSE_LABELS,
  EVENT_CITY_LABELS,
  EVENT_GUIDE_LABELS,
} from '@/lib/eventBrowse';
import { GUIDE_SLUGS, guidePath } from '@/lib/guides';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';

const COPY: Record<Language, { titleLead: string; titleAccent: string; intro: string }> = {
  fa: {
    titleLead: 'ایونت‌ها ',
    titleAccent: 'شهر به شهر',
    intro:
      'صفحهٔ شهر خودت را باز کن، یا راهنماهای نوروز، یلدا، فیکا، کنسرت و میزبانی دورهمی در سوئد را بخوان.',
  },
  sv: {
    titleLead: 'Evenemang ',
    titleAccent: 'stad för stad',
    intro:
      'Öppna sidan för din stad, eller läs guiderna om nowruz, yalda, fika, konserter och att ordna träffar i Sverige.',
  },
  en: {
    titleLead: 'Events ',
    titleAccent: 'city by city',
    intro:
      'Open the page for your city, or read the guides to Nowruz, Yalda, fika, concerts and hosting a meetup in Sweden.',
  },
};

const LINK = 'block py-2 font-semibold transition-colors hover:text-saffron-light';

/**
 * City and guide links that close the public events list. Each language links
 * the four city hub pages and the editorial guides, so visitors (and crawlers)
 * can move from the live feed to the city pages and guides in one click.
 */
export function EventsBrowseStrip({ lang }: { lang: Language }) {
  const labels = EVENT_BROWSE_LABELS[lang];
  const copy = COPY[lang];

  return (
    <LandingSection
      id="browse"
      dark
      titleLead={copy.titleLead}
      titleAccent={copy.titleAccent}
      intro={<p>{copy.intro}</p>}
    >
      <div className={DROPDOWN_ROWS}>
        <nav aria-label={labels.citiesAria}>
          <LandingDropdown title={labels.citiesLead}>
            <ul className="grid grid-cols-2 gap-x-6">
              {CITY_HUBS.map((hub) => (
                <li key={hub.slug}>
                  <Link href={localizedHref(lang, cityHubPath(hub.slug))} className={LINK}>
                    {EVENT_CITY_LABELS[lang][hub.slug]}
                  </Link>
                </li>
              ))}
            </ul>
          </LandingDropdown>
        </nav>

        <nav aria-label={labels.guidesAria}>
          <LandingDropdown title={labels.guidesLead}>
            <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
              {GUIDE_SLUGS.map((slug) => (
                <li key={slug}>
                  <Link href={localizedHref(lang, guidePath(slug))} className={LINK}>
                    {EVENT_GUIDE_LABELS[lang][slug]}
                  </Link>
                </li>
              ))}
              <li>
                <Link href={localizedHref(lang, '/guides')} className={`text-saffron-light ${LINK}`}>
                  {labels.allGuides}
                </Link>
              </li>
            </ul>
          </LandingDropdown>
        </nav>
      </div>
    </LandingSection>
  );
}
