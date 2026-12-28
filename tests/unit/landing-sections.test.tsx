import React from 'react';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HomeClient } from '@/components/app/HomeClient';
import { LandingClient } from '@/components/app/LandingClient';
import { LANDING_SECTIONS } from '@/lib/landingContent';
import { PERSIAN_HOW, PERSIAN_LANDING_SECTIONS } from '@/lib/persianLandingContent';
import { EVENT_CATEGORIES, categoryLabel } from '@/lib/i18n';
import { CITY_HUBS, SWEDISH_CITIES } from '@/lib/cities';
import { GUIDE_SLUGS } from '@/lib/guides';
import { renderWithApp } from './support/harness';
import { stubGuestBoundary } from './support/boundaries';

const PERSIAN = /[\u0600-\u06FF]/;

describe('prefixed landing about, how and FAQ sections', () => {
  it.each(['en', 'sv'] as const)(
    'renders the %s sections so the footer anchors resolve',
    async (lang) => {
      stubGuestBoundary({ events: [] });
      await renderWithApp(<LandingClient lang={lang} cards={[]} members={[]} />, { pathname: `/${lang}` });
      const copy = LANDING_SECTIONS[lang];

      const about = document.querySelector('section#about') as HTMLElement | null;
      const how = document.querySelector('section#how') as HTMLElement | null;
      const faq = document.querySelector('section#faq') as HTMLElement | null;
      expect(about).not.toBeNull();
      expect(how).not.toBeNull();
      expect(faq).not.toBeNull();

      // About: highlighted title, both paragraphs and the photo, with no icons or tags.
      expect(screen.getByRole('heading', {
        level: 2,
        name: `${copy.about.titleLead}${copy.about.titleAccent}`,
      })).toBeInTheDocument();
      for (const paragraph of copy.about.paragraphs) {
        expect(about?.textContent).toContain(paragraph);
      }
      const photo = about?.querySelector('img') as HTMLImageElement | null;
      expect(photo?.getAttribute('alt')).toBe(copy.about.imageAlt);
      expect(photo?.getAttribute('src')).toContain('dj-tillsamanas.jpg');
      expect(about?.querySelectorAll('svg, .stamp')).toHaveLength(0);

      // How: the lead and every topic as text only, and every link phrase found in the copy.
      expect(screen.getByRole('heading', {
        level: 2,
        name: `${copy.how.titleLead}${copy.how.titleAccent}`,
      })).toBeInTheDocument();
      expect(how?.textContent).toContain(copy.how.lead);
      expect(how?.querySelectorAll('h3')).toHaveLength(copy.how.topics.length);
      expect(how?.querySelectorAll('svg, img')).toHaveLength(0);
      expect(Array.from(how?.querySelectorAll('a') ?? [], (a) => a.getAttribute('href')).sort()).toEqual(
        copy.how.links.map((link) => `/${lang}${link.href}`).sort()
      );
      for (const topic of copy.how.topics) {
        expect(how?.textContent).toContain(topic.title);
        expect(how?.textContent).toContain(topic.body);
      }

      // FAQ: one heading + answer per question.
      expect(faq?.textContent).toContain(copy.faq.title);
      expect(faq?.querySelectorAll('svg')).toHaveLength(0);
      expect(faq?.querySelectorAll('h3')).toHaveLength(copy.faq.items.length);
      for (const item of copy.faq.items) {
        expect(faq?.textContent).toContain(item.q);
        expect(faq?.textContent).toContain(item.a);
      }

      // Footer links point at anchors that now exist on this page; About and
      // Contact are their own pages linked from the footer.
      for (const anchor of ['how', 'faq']) {
        expect(
          document.querySelector(`footer a[href="/${lang}#${anchor}"]`)
        ).not.toBeNull();
      }
      expect(document.querySelector(`footer a[href="/${lang}/about"]`)).not.toBeNull();
      expect(document.querySelector(`footer a[href="/${lang}/contact"]`)).not.toBeNull();

      // The prefixed landings must never fall back to Persian copy.
      for (const section of [about, how, faq]) {
        expect(section?.textContent ?? '').not.toMatch(PERSIAN);
      }
    }
  );
});

describe('prefixed landing category, city, safety and hosting sections', () => {
  function section(id: string): HTMLElement {
    const node = document.querySelector(`section#${id}`) as HTMLElement | null;
    expect(node, `section#${id} must exist`).not.toBeNull();
    return node as HTMLElement;
  }

  it.each(['en', 'sv'] as const)(
    'matches the Persian landing order and adds the %s concrete sections',
    async (lang) => {
      stubGuestBoundary({ events: [] });
      await renderWithApp(<LandingClient lang={lang} cards={[]} members={[]} />, { pathname: `/${lang}` });

      const ids = Array.from(document.querySelectorAll('section[id]')).map((node) => node.id);
      expect(ids).toEqual(['about', 'how', 'categories', 'cities', 'safety', 'hosting', 'faq']);

      const words = ['categories', 'cities', 'safety', 'hosting']
        .map((id) => section(id).textContent ?? '')
        .join(' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      expect(words.length).toBeGreaterThan(450);
      for (const id of ['categories', 'cities', 'safety', 'hosting']) {
        expect(section(id).textContent ?? '').not.toMatch(PERSIAN);
      }
    }
  );

  it.each(['en', 'sv'] as const)(
    'renders the %s categories with the seven product category labels',
    async (lang) => {
      stubGuestBoundary({ events: [] });
      await renderWithApp(<LandingClient lang={lang} cards={[]} members={[]} />, { pathname: `/${lang}` });
      const copy = LANDING_SECTIONS[lang];
      const categories = section('categories');

      expect(categories.querySelectorAll('svg')).toHaveLength(0);
      expect(
        within(categories).getByRole('heading', {
          level: 2,
          name: `${copy.categories.titleLead}${copy.categories.titleAccent}`,
        })
      ).toBeInTheDocument();
      expect(categories.textContent).toContain(copy.categories.intro);

      const items = within(categories).getAllByRole('listitem');
      expect(items).toHaveLength(EVENT_CATEGORIES.length);
      const headings = within(categories).getAllByRole('heading', { level: 3 });
      expect(headings.map((heading) => heading.textContent)).toEqual(
        EVENT_CATEGORIES.map((category) => categoryLabel(category, lang))
      );
      expect(items.map((item) => item.querySelector('a')?.getAttribute('href'))).toEqual(
        EVENT_CATEGORIES.map((category) => `/${lang}/events?category=${category}`)
      );
      for (const item of items) {
        expect((item.querySelector('p')?.textContent ?? '').length).toBeGreaterThan(30);
      }
      expect(
        within(categories).getByRole('link', { name: `${copy.categories.link} ${copy.categories.linkTail}` })
      ).toHaveAttribute('href', `/${lang}/events`);
    }
  );

  it.each(['en', 'sv'] as const)(
    'renders the %s cities from the controlled list, city hub links, guide links and events link',
    async (lang) => {
      stubGuestBoundary({ events: [] });
      await renderWithApp(<LandingClient lang={lang} cards={[]} members={[]} />, { pathname: `/${lang}` });
      const copy = LANDING_SECTIONS[lang];
      const cities = section('cities');

      expect(cities.querySelectorAll('svg')).toHaveLength(0);
      expect(
        within(cities).getByRole('heading', {
          level: 2,
          name: `${copy.cities.titleLead}${copy.cities.titleAccent}`,
        })
      ).toBeInTheDocument();
      for (const paragraph of copy.cities.paragraphs) {
        expect(cities.textContent).toContain(paragraph);
      }

      const lists = within(cities).getAllByRole('list');
      expect(lists).toHaveLength(2);
      const chips = within(lists[0]).getAllByRole('listitem');
      expect(chips).toHaveLength(copy.cities.chips.length);
      expect(cities.textContent).toContain(copy.cities.chipsTitle);
      for (const [index, chip] of chips.entries()) {
        const city = copy.cities.chips[index];
        expect(chip.textContent).toBe(city);
        // Every chip must come from the cities the API accepts.
        expect(SWEDISH_CITIES as readonly string[]).toContain(city);
        const hub = CITY_HUBS.find((candidate) => candidate.city === city);
        const link = within(chip).queryByRole('link');
        if (hub) {
          expect(link).toHaveAttribute('href', `/${lang}/cities/${hub.slug}`);
        } else {
          expect(link).toBeNull();
        }
      }
      expect(
        within(cities).getByRole('link', { name: `${copy.cities.link} ${copy.cities.linkTail}` })
      ).toHaveAttribute('href', `/${lang}/events`);

      // Guides block: every real guide article plus the guides index.
      expect(cities.textContent).toContain(copy.cities.guidesTitle);
      expect(copy.cities.guides.map((guide) => guide.slug)).toEqual([...GUIDE_SLUGS]);
      const guideItems = within(lists[1]).getAllByRole('listitem');
      expect(guideItems).toHaveLength(copy.cities.guides.length + 1);
      for (const [index, guide] of copy.cities.guides.entries()) {
        expect(GUIDE_SLUGS as readonly string[]).toContain(guide.slug);
        expect(
          within(guideItems[index]).getByRole('link', { name: guide.label })
        ).toHaveAttribute('href', `/${lang}/guides/${guide.slug}`);
      }
      expect(
        within(guideItems[copy.cities.guides.length]).getByRole('link', {
          name: copy.cities.allGuidesLabel,
        })
      ).toHaveAttribute('href', `/${lang}/guides`);
    }
  );

  it.each(['en', 'sv'] as const)(
    'renders the %s safety cards and the guidelines, privacy and guide links',
    async (lang) => {
      stubGuestBoundary({ events: [] });
      await renderWithApp(<LandingClient lang={lang} cards={[]} members={[]} />, { pathname: `/${lang}` });
      const copy = LANDING_SECTIONS[lang];
      const safety = section('safety');

      expect(safety.querySelectorAll('svg')).toHaveLength(0);
      expect(
        within(safety).getByRole('heading', {
          level: 2,
          name: `${copy.safety.titleLead}${copy.safety.titleAccent}`,
        })
      ).toBeInTheDocument();
      expect(safety.textContent).toContain(copy.safety.intro);

      const headings = within(safety).getAllByRole('heading', { level: 3 });
      expect(headings.map((heading) => heading.textContent)).toEqual(
        [...copy.safety.cards.map((card) => card.title), copy.safety.noteTitle]
      );
      for (const heading of headings) {
        const card = heading.closest('details') as HTMLElement;
        expect((card.querySelector('p')?.textContent ?? '').length).toBeGreaterThan(40);
      }
      expect(safety.textContent).toContain(copy.safety.noteLead.trim());
      expect(safety.textContent).toContain(copy.safety.guideLead.trim());
      expect(
        within(safety).getByRole('link', { name: copy.safety.guidelines })
      ).toHaveAttribute('href', `/${lang}/guidelines`);
      expect(
        within(safety).getByRole('link', { name: copy.safety.privacy })
      ).toHaveAttribute('href', `/${lang}/privacy`);
      expect(
        within(safety).getByRole('link', { name: copy.safety.guideLabel })
      ).toHaveAttribute('href', `/${lang}/guides/${copy.safety.guideSlug}`);
    }
  );

  it.each(['en', 'sv'] as const)(
    'renders the %s hosting steps with register and events links',
    async (lang) => {
      stubGuestBoundary({ events: [] });
      await renderWithApp(<LandingClient lang={lang} cards={[]} members={[]} />, { pathname: `/${lang}` });
      const copy = LANDING_SECTIONS[lang];
      const hosting = section('hosting');

      expect(hosting.querySelectorAll('svg')).toHaveLength(0);
      expect(
        within(hosting).getByRole('heading', {
          level: 2,
          name: `${copy.hosting.titleLead}${copy.hosting.titleAccent}`,
        })
      ).toBeInTheDocument();
      expect(hosting.textContent).toContain(copy.hosting.intro);

      const steps = within(hosting).getAllByRole('listitem');
      expect(steps).toHaveLength(4);
      for (const [index, item] of steps.entries()) {
        const expected = copy.hosting.steps[index];
        expect(item.querySelector('span[aria-hidden="true"]')?.textContent).toBe(
          expected.number
        );
        expect(item.querySelector('h3')?.textContent).toBe(expected.title);
        expect(item.querySelector('p')?.textContent).toBe(expected.body);
      }
      // Product facts from the real create-event form: SEK, Stockholm time,
      // verified email, invite-only join policy and host-only details.
      expect(hosting.textContent).toContain('SEK');
      expect(hosting.textContent).toContain(lang === 'en' ? 'Stockholm time' : 'svensk tid');
      expect(hosting.textContent).toContain(
        lang === 'en' ? 'verified email' : 'bekräftad e-post'
      );
      expect(hosting.textContent).toContain(lang === 'en' ? 'invite-only' : 'endast inbjudna');
      expect(hosting.textContent).toContain(
        lang === 'en' ? 'host and approved guests' : 'värden och godkända gäster'
      );

      expect(
        within(hosting).getByRole('link', { name: copy.hosting.cta })
      ).toHaveAttribute('href', `/${lang}/auth/register`);
      expect(
        within(hosting).getByRole('link', { name: copy.hosting.link })
      ).toHaveAttribute('href', `/${lang}/events`);
    }
  );
});

describe('Persian landing concrete sections (SEO-23)', () => {
  async function renderPersian() {
    stubGuestBoundary({ events: [] });
    await renderWithApp(<HomeClient cards={[]} members={[]} />, { pathname: '/' });
  }

  function section(id: string): HTMLElement {
    const node = document.querySelector(`section#${id}`) as HTMLElement | null;
    expect(node, `section#${id} must exist`).not.toBeNull();
    return node as HTMLElement;
  }

  it('explains Tillsamanas in text only, with every link in place', async () => {
    await renderPersian();
    const how = section('how');
    expect(how.textContent).toContain(PERSIAN_HOW.lead);
    expect(how.querySelectorAll('h3')).toHaveLength(PERSIAN_HOW.topics.length);
    expect(how.querySelectorAll('svg, img')).toHaveLength(0);
    expect(Array.from(how.querySelectorAll('a'), (a) => a.getAttribute('href')).sort()).toEqual(
      PERSIAN_HOW.links.map((link) => link.href).sort()
    );
  });

  it('adds categories with the seven real product categories', async () => {
    await renderPersian();
    const categories = section('categories');

    expect(categories.querySelector('h2')?.textContent).toBe('هر سلیقه‌ای یک دورهمی دارد');
    expect(categories.textContent).toContain('هفت دستهٔ روشن');

    const expectedLabels = [
      'ویژهٔ تیل‌ساماناس',
      'پارتی و موسیقی',
      'فرهنگ و هنر',
      'شب‌نشینی',
      'فیکا و کافه',
      'ورزش و طبیعت',
      'بازی و مافیا',
    ];
    // The copy must not drift from the categories the app actually offers.
    expect(expectedLabels).toEqual(
      EVENT_CATEGORIES.map((category) => categoryLabel(category, 'fa'))
    );
    const headings = within(categories).getAllByRole('heading', { level: 3 });
    expect(headings.map((heading) => heading.textContent)).toEqual(expectedLabels);
    for (const heading of headings) {
      const body = heading.closest('li')?.querySelector('p')?.textContent ?? '';
      expect(body.length).toBeGreaterThan(30);
    }
    expect(within(categories).getByRole('link', { name: 'مشاهده همهٔ ایونت‌ها' })).toHaveAttribute(
      'href',
      '/events'
    );
  });

  it('adds cities with Persian and Swedish names from the controlled city list', async () => {
    await renderPersian();
    const cities = section('cities');

    expect(cities.querySelector('h2')?.textContent).toBe('از استکهلم تا لوند و اومئو');
    expect(cities.textContent).toContain('بر اساس شهر فیلتر کنی');

    const expectedCities: [string, string][] = [
      ['استکهلم', 'Stockholm'],
      ['یوتبوری', 'Göteborg'],
      ['مالمو', 'Malmö'],
      ['اوپسالا', 'Uppsala'],
      ['وستروس', 'Västerås'],
      ['اوربرو', 'Örebro'],
      ['لینشوپینگ', 'Linköping'],
      ['هلسینگبورگ', 'Helsingborg'],
      ['لوند', 'Lund'],
      ['اومئو', 'Umeå'],
      ['یونشوپینگ', 'Jönköping'],
      ['نورشوپینگ', 'Norrköping'],
    ];
    const lists = within(cities).getAllByRole('list');
    expect(lists).toHaveLength(2);
    const chips = within(lists[0]).getAllByRole('listitem');
    expect(chips).toHaveLength(expectedCities.length);
    for (const [index, chip] of chips.entries()) {
      const [fa, sv] = expectedCities[index];
      expect(chip.textContent).toContain(fa);
      const swedishName = chip.querySelector('[lang="sv"]');
      expect(swedishName?.textContent).toBe(sv);
      expect(swedishName).toHaveAttribute('dir', 'ltr');
      // Every Swedish name must come from the cities the API accepts.
      expect(SWEDISH_CITIES as readonly string[]).toContain(sv);
    }
    // The four hub cities link to their city pages; the others stay plain.
    const hubLinks: Record<string, string> = {
      'استکهلم': '/cities/stockholm',
      'یوتبوری': '/cities/goteborg',
      'مالمو': '/cities/malmo',
      'اوپسالا': '/cities/uppsala',
    };
    for (const [index, chip] of chips.entries()) {
      const [fa] = expectedCities[index];
      const link = within(chip).queryByRole('link');
      if (hubLinks[fa]) {
        expect(link).toHaveAttribute('href', hubLinks[fa]);
      } else {
        expect(link).toBeNull();
      }
    }
    expect(within(cities).getByRole('link', { name: 'مشاهده همهٔ ایونت‌ها' })).toHaveAttribute(
      'href',
      '/events'
    );

    // Every guide is listed with its real path, followed by the guides index.
    expect(cities.textContent).toContain('راهنماهای کاربردی');
    const guideItems = within(lists[1]).getAllByRole('listitem');
    expect(guideItems).toHaveLength(GUIDE_SLUGS.length + 1);
    for (const [index, slug] of GUIDE_SLUGS.entries()) {
      expect(within(guideItems[index]).getByRole('link')).toHaveAttribute(
        'href',
        `/guides/${slug}`
      );
    }
    expect(
      within(guideItems[GUIDE_SLUGS.length]).getByRole('link', { name: 'همهٔ راهنماها' })
    ).toHaveAttribute('href', '/guides');
  });

  it('adds safety cards and links to the community guidelines and privacy page', async () => {
    await renderPersian();
    const safety = section('safety');

    expect(safety.querySelector('h2')?.textContent).toBe('دورهمی واقعی، با مرزهای روشن');
    const headings = within(safety).getAllByRole('heading', { level: 3 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'چت مشروط',
      'گزارش و بلاک',
      'حالت خصوصی',
      'ایمیل تأییدشده',
      'اولین دیدار',
    ]);
    const cards = headings.map((heading) => heading.closest('details') as HTMLElement);
    for (const card of cards) {
      expect((card.querySelector('p')?.textContent ?? '').length).toBeGreaterThan(40);
    }
    expect(cards[1].textContent).toContain('تیم ایمنی بررسی می‌کند');
    expect(cards[1].textContent).toContain('در هر دو جهت متوقف می‌شود');
    expect(cards[2].textContent).toContain('رادار');
    expect(cards[3].textContent).toContain('لینک ایمیل');
    expect(safety.textContent).toContain('مکان عمومی و شلوغ');
    expect(within(safety).getByRole('link', { name: 'قواعد جامعه' })).toHaveAttribute(
      'href',
      '/guidelines'
    );
    expect(within(safety).getByRole('link', { name: 'حریم خصوصی' })).toHaveAttribute(
      'href',
      '/privacy'
    );
  });

  it('adds hosting steps that match the real create-event form', async () => {
    await renderPersian();
    const hosting = section('hosting');

    expect(hosting.querySelector('h2')?.textContent).toBe('ایونت خودت را در چند دقیقه بساز');
    const steps = within(hosting).getAllByRole('listitem');
    expect(steps).toHaveLength(4);
    const expected = [
      ['۱', 'حساب و ایمیل'],
      ['۲', 'جزئیات ایونت'],
      ['۳', 'نحوهٔ پیوستن'],
      ['۴', 'مدیریت مهمان‌ها'],
    ];
    for (const [index, step] of steps.entries()) {
      const badge = step.querySelector('span[aria-hidden="true"]');
      expect(badge?.textContent).toBe(expected[index][0]);
      expect(step.querySelector('h3')?.textContent).toBe(expected[index][1]);
    }
    // Required fields from the form: title, public place, description and date.
    expect(steps[1].textContent).toContain('توضیحات را وارد کن');
    expect(steps[1].textContent).toContain('به وقت استکهلم');
    expect(steps[1].textContent).toContain('کرون سوئد (SEK)');
    expect(steps[1].textContent).toContain('ظرفیت اختیاری');
    // Join policy and the host-only details.
    expect(steps[2].textContent).toContain('فقط با دعوت');
    expect(steps[2].textContent).toContain('فقط به مهمان‌های تأییدشده');
    // Approval requests only exist for approval-gated events.
    expect(steps[3].textContent).toContain('تأیید میزبان را می‌خواهند');
    expect(steps[3].textContent).toContain('ویرایش می‌کنی');

    expect(within(hosting).getByRole('link', { name: 'ساخت حساب و شروع میزبانی' })).toHaveAttribute(
      'href',
      '/auth/register'
    );
    expect(within(hosting).getByRole('link', { name: 'دیدن ایونت‌های فعال' })).toHaveAttribute(
      'href',
      '/events'
    );
  });

  it('shows only titles until one is clicked, with the closed text already in the page', async () => {
    await renderPersian();
    const rows = Array.from(document.querySelectorAll('section[id] details'));
    // Every titled text is a dropdown, plus "read more" in the about and cities introductions.
    expect(rows).toHaveLength(document.querySelectorAll('section[id] h3').length + 2);
    expect(rows.filter((row) => row.hasAttribute('open'))).toHaveLength(0);

    const [question] = PERSIAN_LANDING_SECTIONS.faq.items;
    const answer = within(section('faq')).getByText(question.a);
    expect(answer).not.toBeVisible();
    fireEvent.click(within(section('faq')).getByText(question.q));
    expect(answer).toBeVisible();
  });

  it('answers every Persian question without icons', async () => {
    await renderPersian();
    const faq = section('faq');
    expect(within(faq).getByRole('heading', { level: 2, name: 'سؤالات متداول' })).toBeInTheDocument();
    expect(faq.querySelectorAll('h3')).toHaveLength(PERSIAN_LANDING_SECTIONS.faq.items.length);
    for (const item of PERSIAN_LANDING_SECTIONS.faq.items) {
      expect(within(faq).getByRole('heading', { level: 3, name: item.q })).toBeInTheDocument();
      expect(faq.textContent).toContain(item.a);
    }
    expect(document.querySelectorAll('section[id] svg')).toHaveLength(0);
  });

  it('keeps the Persian sections in order and the footer anchors resolving', async () => {
    await renderPersian();

    const ids = Array.from(document.querySelectorAll('section[id]')).map((node) => node.id);
    expect(ids).toEqual(['about', 'how', 'categories', 'cities', 'safety', 'hosting', 'faq']);
    for (const anchor of ['how', 'faq']) {
      expect(document.querySelector(`footer a[href="/#${anchor}"]`)).not.toBeNull();
    }
    expect(document.querySelector('footer a[href="/about"]')).not.toBeNull();
    expect(document.querySelector('footer a[href="/contact"]')).not.toBeNull();

    const words = ['categories', 'cities', 'safety', 'hosting']
      .map((id) => section(id).textContent ?? '')
      .join(' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    expect(words.length).toBeGreaterThan(300);
  });
});
