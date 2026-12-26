import React from 'react';
import { renderToString } from 'react-dom/server';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventShareKit } from '@/components/app/EventShareKit';
import { EventShareRow } from '@/components/app/EventShareRow';
import { eventPageUrl } from '@/lib/eventPages';
import {
  EVENT_SHARE_LABELS,
  eventShareCaptions,
  eventShareTargets,
  shareChannelUrl,
} from '@/lib/eventShare';
import { DICTIONARY, type Language } from '@/lib/i18n';
import { LANGUAGES } from '@/lib/routes';
import { formatEventDate, formatEventTime } from '@/lib/time';
import { makeEvent } from './support/harness';

const sharePluginMock = vi.hoisted(() => ({ share: vi.fn() }));

vi.mock('@capacitor/share', () => ({ Share: sharePluginMock }));

const SITE = 'https://tillsamanas.test';
const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const shareDescriptor = Object.getOwnPropertyDescriptor(navigator, 'share');

function stubShare(share: ((data: { title?: string; url?: string }) => Promise<void>) | undefined) {
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
}

function setNativeRuntime(value: unknown): void {
  Object.defineProperty(window, 'Capacitor', {
    value,
    configurable: true,
    writable: true,
  });
}

function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
}

afterEach(() => {
  vi.useRealTimers();
  sharePluginMock.share.mockReset();
  Reflect.deleteProperty(window, 'Capacitor');
  if (clipboardDescriptor) {
    Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
  } else {
    Reflect.deleteProperty(navigator, 'clipboard');
  }
  if (shareDescriptor) {
    Object.defineProperty(navigator, 'share', shareDescriptor);
  } else {
    Reflect.deleteProperty(navigator, 'share');
  }
});

describe('eventShareCaptions', () => {
  it('builds localized captions from public event facts with localized page URLs', () => {
    const event = makeEvent({
      id: 'evt-1',
      title: 'Yalda Night',
      persianTitle: 'شب یلدا',
      startsAt: '2026-12-25T17:00:00.000Z',
      endsAt: '2026-12-25T21:00:00.000Z',
      venue: 'Folkets Hus',
      city: 'Stockholm',
      priceSEK: 50,
      isFree: false,
      description: 'Line one\n  Line two',
    });
    const captions = eventShareCaptions(event);

    expect(Object.keys(captions)).toEqual(LANGUAGES);
    for (const lang of LANGUAGES) {
      expect(captions[lang]).toContain(eventPageUrl(lang, event.id));
      expect(captions[lang]).not.toContain('utm_');
      expect(captions[lang]).toContain('Folkets Hus, Stockholm');
      expect(captions[lang]).toContain('50 kr');
      expect(captions[lang]).toContain('Line one Line two');
      expect(captions[lang]).toContain(formatEventDate(event.startsAt, lang));
      expect(captions[lang]).toContain(formatEventTime(event.endsAt, lang));
    }
    expect(captions.fa.split('\n')[0]).toBe('شب یلدا');
    expect(captions.sv.split('\n')[0]).toBe('Yalda Night');
    expect(captions.en).toBe(
      [
        'Yalda Night',
        `When: ${formatEventDate(event.startsAt, 'en')} – ${formatEventTime(event.endsAt, 'en')}`,
        'Where: Folkets Hus, Stockholm',
        'Price: 50 kr',
        '',
        'Line one Line two',
        '',
        `Details and join: ${SITE}/en/events/evt-1`,
      ].join('\n')
    );
    expect(captions.sv).toContain('När:');
    expect(captions.sv).toContain('Läs mer och gå med:');
    expect(captions.fa).toContain('زمان:');
    expect(captions.fa).toContain('جزئیات و پیوستن:');
    expect(captions.fa).toContain(`${SITE}/events/evt-1`);
  });

  it('uses the free label, omits an empty description and falls back to the main title', () => {
    const event = makeEvent({
      id: 'evt-2',
      title: 'Fika',
      persianTitle: '   ',
      startsAt: '2026-12-25T17:00:00.000Z',
      endsAt: null,
      priceSEK: 0,
      isFree: true,
      description: '   ',
    });
    const captions = eventShareCaptions(event);

    for (const lang of LANGUAGES) {
      expect(captions[lang]).toContain(DICTIONARY[lang].free);
      expect(captions[lang].split('\n')[0]).toBe('Fika');
      expect(captions[lang]).not.toContain(' – ');
      expect(captions[lang]).not.toContain('\n\n\n');
    }
    expect(captions.en.split('\n')).toEqual([
      'Fika',
      `When: ${formatEventDate(event.startsAt, 'en')}`,
      'Where: Södermalm, Stockholm',
      'Price: Free',
      '',
      `Details and join: ${SITE}/en/events/evt-2`,
    ]);
  });

  it('shortens a long description at a word boundary and handles unbroken text', () => {
    const words = Array.from({ length: 40 }, (_, index) => `word${index + 1}`).join(' ');
    const spaced = eventShareCaptions(makeEvent({ description: words }));
    for (const lang of LANGUAGES) {
      const snippet = spaced[lang].split('\n')[5];
      expect(snippet.length).toBeLessThanOrEqual(140);
      expect(snippet.endsWith('…')).toBe(true);
      expect(snippet).not.toContain('word40');
      expect(snippet).toContain('word1');
    }
    const unbroken = eventShareCaptions(makeEvent({ description: 'x'.repeat(200) }));
    expect(unbroken.en.split('\n')[5]).toBe(`${'x'.repeat(139)}…`);
  });

  it('never copies private address or private details into captions', () => {
    const event = makeEvent({
      title: 'Secret supper',
      description: 'Public description',
      privateVenue: 'Secret basement, code 1234',
      privateDetails: 'Door code 9999',
    });
    const captions = eventShareCaptions(event);
    for (const lang of LANGUAGES) {
      expect(captions[lang]).toContain('Public description');
      expect(captions[lang]).not.toContain('Secret basement');
      expect(captions[lang]).not.toContain('code 1234');
      expect(captions[lang]).not.toContain('Door code 9999');
    }
  });

  it.each(LANGUAGES)('provides complete share labels in %s', (lang: Language) => {
    const labels = EVENT_SHARE_LABELS[lang];
    for (const value of [
      labels.title,
      labels.hint,
      labels.linkLabel,
      labels.copyLink,
      labels.copyCaption,
      labels.copied,
      labels.copyFailed,
      labels.rowCopyFailed,
      labels.share,
      labels.shareFailed,
      labels.channels.telegram,
      labels.channels.whatsapp,
      labels.channels.phone,
    ]) {
      expect(value.length).toBeGreaterThan(2);
    }
    expect(Object.keys(labels.captionLangs)).toEqual(LANGUAGES);
    for (const value of Object.values(labels.captionLangs)) {
      expect(value.length).toBeGreaterThan(2);
    }
    expect(labels.hint.toLowerCase()).not.toContain('host');
  });
});

describe('eventShareTargets', () => {
  it('builds localized Telegram, WhatsApp and SMS links with channel markers', () => {
    const event = makeEvent({
      id: 'evt/2 x',
      title: 'Yalda Night',
      persianTitle: 'شب یلدا',
      startsAt: '2026-12-25T17:00:00.000Z',
      endsAt: null,
      venue: 'Folkets Hus',
      city: 'Stockholm',
      description: 'Line one\nLine two',
    });

    for (const lang of LANGUAGES) {
      const url = eventPageUrl(lang, event.id);
      const targets = eventShareTargets(event, lang);
      const caption = eventShareCaptions(event)[lang];
      const body = caption.slice(0, caption.lastIndexOf('\n\n'));
      const telegramUrl = shareChannelUrl('telegram', url);
      const whatsappUrl = shareChannelUrl('whatsapp', url);
      const smsUrl = shareChannelUrl('sms', url);

      // Telegram gets the marked URL in its own parameter so the text has no duplicate link.
      expect(targets.telegram).toBe(
        `https://t.me/share/url?url=${encodeURIComponent(telegramUrl)}&text=${encodeURIComponent(body)}`
      );
      expect(targets.whatsapp).toBe(
        `https://wa.me/?text=${encodeURIComponent(`${body}\n\n${whatsappUrl}`)}`
      );
      expect(targets.phone).toBe(
        `sms:?body=${encodeURIComponent(`${body}\n\n${smsUrl}`)}`
      );

      const telegram = new URL(targets.telegram);
      expect(telegram.searchParams.get('url')).toBe(telegramUrl);
      expect(telegram.searchParams.get('url')).toContain('utm_source=telegram');
      expect(telegram.searchParams.get('url')).toContain('utm_medium=share');
      expect(telegram.searchParams.get('text')).toBe(body);
      expect(telegram.searchParams.get('text')).not.toContain(url);
      expect(telegram.searchParams.get('text')).not.toContain('utm_');

      const whatsapp = new URL(targets.whatsapp);
      expect(whatsapp.searchParams.get('text')).toBe(`${body}\n\n${whatsappUrl}`);
      expect(whatsapp.searchParams.get('text')).toContain(whatsappUrl);
      expect(whatsapp.searchParams.get('text')).toContain('utm_source=whatsapp');
      expect(whatsapp.searchParams.get('text')).toContain('Folkets Hus, Stockholm');

      const sms = decodeURIComponent(targets.phone.replace('sms:?body=', ''));
      expect(sms).toBe(`${body}\n\n${smsUrl}`);
      expect(sms).toContain(smsUrl);
      expect(sms).toContain('utm_source=sms');

      // Copy captions and the clean canonical URL never carry channel markers.
      expect(caption).toContain(url);
      expect(caption).not.toContain('utm_');
    }

    expect(eventShareTargets(event, 'fa').telegram).toContain(encodeURIComponent('شب یلدا'));
    expect(eventShareTargets(event, 'en').whatsapp).toContain(
      encodeURIComponent(`${SITE}/en/events/evt%2F2%20x`)
    );
  });

  it('adds channel markers without dropping existing query parameters or hashes', () => {
    expect(shareChannelUrl('telegram', `${SITE}/en/events/e1?event=e1#share`)).toBe(
      `${SITE}/en/events/e1?event=e1&utm_source=telegram&utm_medium=share#share`
    );
    expect(shareChannelUrl('native', `${SITE}/guides/fika-planning`)).toBe(
      `${SITE}/guides/fika-planning?utm_source=native&utm_medium=share`
    );
  });

  it('never puts private address or private details into a share link', () => {
    const event = makeEvent({
      title: 'Secret supper',
      description: 'Public description',
      privateVenue: 'Secret basement, code 1234',
      privateDetails: 'Door code 9999',
    });
    for (const lang of LANGUAGES) {
      const targets = eventShareTargets(event, lang);
      for (const href of Object.values(targets)) {
        const decoded = decodeURIComponent(href);
        expect(decoded).toContain('Public description');
        expect(decoded).not.toContain('Secret basement');
        expect(decoded).not.toContain('code 1234');
        expect(decoded).not.toContain('Door code 9999');
      }
    }
  });
});

describe('EventShareKit', () => {
  it.each(LANGUAGES)('renders the link, hint, channels and three captions in %s', (lang: Language) => {
    const event = makeEvent({
      id: 'evt-share',
      title: 'Yalda Night',
      persianTitle: 'شب یلدا',
      startsAt: '2026-12-25T17:00:00.000Z',
      endsAt: null,
    });
    const captions = eventShareCaptions(event);
    const url = eventPageUrl(lang, event.id);
    const targets = eventShareTargets(event, lang);
    const labels = EVENT_SHARE_LABELS[lang];
    const view = render(
      <EventShareKit lang={lang} url={url} captions={captions} targets={targets} />
    );

    const section = screen.getByRole('region', { name: labels.title });
    expect(within(section).getByRole('heading', { level: 2, name: labels.title })).toHaveTextContent(
      labels.title
    );
    expect(within(section).getByText(labels.hint)).toBeInTheDocument();
    expect(within(section).getByText(url)).toBeInTheDocument();
    const linkButton = within(section).getByRole('button', { name: labels.copyLink });
    expect(within(linkButton.parentElement as HTMLElement).getByRole('status')).toHaveTextContent(
      ''
    );

    const telegram = within(section).getByRole('link', { name: labels.channels.telegram });
    expect(telegram).toHaveAttribute('href', targets.telegram);
    expect(telegram).toHaveAttribute('target', '_blank');
    expect(telegram).toHaveAttribute('rel', 'noopener noreferrer');
    const whatsapp = within(section).getByRole('link', { name: labels.channels.whatsapp });
    expect(whatsapp).toHaveAttribute('href', targets.whatsapp);
    expect(whatsapp).toHaveAttribute('target', '_blank');
    expect(whatsapp).toHaveAttribute('rel', 'noopener noreferrer');
    const phone = within(section).getByRole('link', { name: labels.channels.phone });
    expect(phone).toHaveAttribute('href', targets.phone);
    expect(phone).not.toHaveAttribute('target');

    for (const captionLang of LANGUAGES) {
      const captionLabel = labels.captionLangs[captionLang];
      const article = within(section).getByRole('group', { name: captionLabel });
      expect(
        within(article).getByRole('heading', { level: 3, name: captionLabel })
      ).toBeInTheDocument();
      expect(
        within(article).getByRole('button', { name: `${labels.copyCaption}: ${captionLabel}` })
      ).toBeInTheDocument();
      expect(within(article).getByRole('status')).toHaveTextContent('');
      const caption = article.querySelector(`p[lang="${captionLang}"]`);
      expect(caption?.textContent).toBe(captions[captionLang]);
      expect(caption).toHaveAttribute('dir', captionLang === 'fa' ? 'rtl' : 'ltr');
    }
    view.unmount();
  });

  it('copies the link and a caption, reports success next to each button and resets after 2.5 s', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    stubClipboard(writeText);
    const event = makeEvent({ id: 'evt-9' });
    const captions = eventShareCaptions(event);
    const url = eventPageUrl('sv', event.id);
    const labels = EVENT_SHARE_LABELS.sv;
    const view = render(
      <EventShareKit
        lang="sv"
        url={url}
        captions={captions}
        targets={eventShareTargets(event, 'sv')}
      />
    );
    const section = screen.getByRole('region', { name: labels.title });
    const linkButton = within(section).getByRole('button', { name: labels.copyLink });
    const linkStatus = within(linkButton.parentElement as HTMLElement).getByRole('status');
    const swedish = within(section).getByRole('group', { name: 'Svenska' });
    const swedishStatus = within(swedish).getByRole('status');

    fireEvent.click(linkButton);
    await act(async () => {});
    expect(writeText).toHaveBeenCalledWith(url);
    expect(linkStatus).toHaveTextContent(labels.copied);
    expect(swedishStatus).toHaveTextContent('');

    // A second copy replaces the pending reset timer and moves the feedback.
    fireEvent.click(
      within(swedish).getByRole('button', { name: `${labels.copyCaption}: Svenska` })
    );
    await act(async () => {});
    expect(writeText).toHaveBeenLastCalledWith(captions.sv);
    expect(swedishStatus).toHaveTextContent(labels.copied);
    expect(linkStatus).toHaveTextContent('');

    await act(async () => {
      vi.advanceTimersByTime(2499);
    });
    expect(swedishStatus).toHaveTextContent(labels.copied);
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(swedishStatus).toHaveTextContent('');
    view.unmount();
  });

  it('shows a failure message when the clipboard rejects and clears its timer on unmount', async () => {
    vi.useFakeTimers();
    const writeText = vi
      .fn<(text: string) => Promise<void>>()
      .mockRejectedValue(new Error('denied'));
    stubClipboard(writeText);
    const event = makeEvent();
    const captions = eventShareCaptions(event);
    const labels = EVENT_SHARE_LABELS.en;
    const view = render(
      <EventShareKit
        lang="en"
        url={eventPageUrl('en', event.id)}
        captions={captions}
        targets={eventShareTargets(event, 'en')}
      />
    );
    const section = screen.getByRole('region', { name: labels.title });
    const english = within(section).getByRole('group', { name: 'English' });

    fireEvent.click(
      within(english).getByRole('button', { name: `${labels.copyCaption}: English` })
    );
    await act(async () => {});
    expect(writeText).toHaveBeenCalledWith(captions.en);
    expect(within(english).getByRole('status')).toHaveTextContent(labels.copyFailed);
    view.unmount();
  });

  it('reports a failure when the clipboard API is unavailable', async () => {
    Reflect.deleteProperty(navigator, 'clipboard');
    const event = makeEvent();
    const labels = EVENT_SHARE_LABELS.sv;
    const view = render(
      <EventShareKit
        lang="sv"
        url={eventPageUrl('sv', event.id)}
        captions={eventShareCaptions(event)}
        targets={eventShareTargets(event, 'sv')}
      />
    );
    const section = screen.getByRole('region', { name: labels.title });
    const linkButton = within(section).getByRole('button', { name: labels.copyLink });
    const linkStatus = within(linkButton.parentElement as HTMLElement).getByRole('status');

    fireEvent.click(linkButton);
    await act(async () => {});
    expect(linkStatus).toHaveTextContent(labels.copyFailed);
    view.unmount();
  });

  it('ignores a clipboard result that settles after unmount', async () => {
    vi.useFakeTimers();
    let resolveWrite!: () => void;
    stubClipboard(
      () =>
        new Promise<void>((resolve) => {
          resolveWrite = resolve;
        })
    );
    const event = makeEvent();
    const labels = EVENT_SHARE_LABELS.en;
    const view = render(
      <EventShareKit
        lang="en"
        url={eventPageUrl('en', event.id)}
        captions={eventShareCaptions(event)}
        targets={eventShareTargets(event, 'en')}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: labels.copyLink }));
    view.unmount();
    await act(async () => {
      resolveWrite();
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps the newest copy result when two copies overlap', async () => {
    vi.useFakeTimers();
    let resolveFirst!: () => void;
    let resolveSecond!: () => void;
    const writeText = vi
      .fn<(text: string) => Promise<void>>()
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          resolveFirst = resolve;
        })
      )
      .mockReturnValueOnce(
        new Promise<void>((resolve) => {
          resolveSecond = resolve;
        })
      );
    stubClipboard(writeText);
    const event = makeEvent();
    const captions = eventShareCaptions(event);
    const labels = EVENT_SHARE_LABELS.en;
    const view = render(
      <EventShareKit
        lang="en"
        url={eventPageUrl('en', event.id)}
        captions={captions}
        targets={eventShareTargets(event, 'en')}
      />
    );
    const section = screen.getByRole('region', { name: labels.title });
    const english = within(section).getByRole('group', { name: 'English' });
    const swedish = within(section).getByRole('group', { name: 'Swedish' });
    const englishStatus = within(english).getByRole('status');
    const swedishStatus = within(swedish).getByRole('status');

    fireEvent.click(
      within(english).getByRole('button', { name: `${labels.copyCaption}: English` })
    );
    fireEvent.click(
      within(swedish).getByRole('button', { name: `${labels.copyCaption}: Swedish` })
    );
    await act(async () => {
      resolveSecond();
    });
    expect(swedishStatus).toHaveTextContent(labels.copied);
    await act(async () => {
      resolveFirst();
    });
    expect(swedishStatus).toHaveTextContent(labels.copied);
    expect(englishStatus).toHaveTextContent('');
    view.unmount();
  });
});

describe('EventShareRow', () => {
  it.each(LANGUAGES)('shows the neutral hint, copy link and share channels in %s', (lang: Language) => {
    const event = makeEvent({ id: 'evt-row', title: 'Yalda Night' });
    const labels = EVENT_SHARE_LABELS[lang];
    const targets = eventShareTargets(event, lang);
    const view = render(<EventShareRow event={event} lang={lang} />);

    const row = screen.getByRole('region', { name: labels.title });
    expect(within(row).getByText(labels.title)).toBeInTheDocument();
    expect(within(row).getByText(labels.hint)).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: labels.copyLink })).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: labels.copyCaption })).toBeInTheDocument();
    expect(within(row).getByRole('status')).toHaveTextContent('');
    expect(within(row).getByRole('link', { name: labels.channels.telegram })).toHaveAttribute(
      'href',
      targets.telegram
    );
    expect(within(row).getByRole('link', { name: labels.channels.whatsapp })).toHaveAttribute(
      'href',
      targets.whatsapp
    );
    expect(within(row).getByRole('link', { name: labels.channels.phone })).toHaveAttribute(
      'href',
      targets.phone
    );
    view.unmount();
  });

  it('copies the page link and reports success or failure in the row', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    stubClipboard(writeText);
    const event = makeEvent({ id: 'evt-copy' });
    const labels = EVENT_SHARE_LABELS.en;
    const view = render(<EventShareRow event={event} lang="en" />);

    fireEvent.click(screen.getByRole('button', { name: labels.copyLink }));
    await act(async () => {});
    expect(writeText).toHaveBeenCalledWith(eventPageUrl('en', event.id));
    expect(screen.getByRole('status')).toHaveTextContent(labels.copied);
    await act(async () => {
      vi.advanceTimersByTime(2500);
    });
    expect(screen.getByRole('status')).toHaveTextContent('');

    fireEvent.click(screen.getByRole('button', { name: labels.copyCaption }));
    await act(async () => {});
    expect(writeText).toHaveBeenCalledWith(eventShareCaptions(event).en);
    expect(screen.getByRole('status')).toHaveTextContent(labels.copied);
    view.unmount();

    stubClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    const failed = render(<EventShareRow event={event} lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: labels.copyLink }));
    await act(async () => {});
    expect(screen.getByRole('status')).toHaveTextContent(labels.rowCopyFailed);
    expect(screen.queryByText(labels.copyFailed)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: labels.copyCaption }));
    await act(async () => {});
    expect(screen.getByRole('status')).toHaveTextContent(labels.rowCopyFailed);
    failed.unmount();
  });
});

describe('native share', () => {
  const event = makeEvent({ id: 'evt-native', title: 'Yalda Night', persianTitle: 'شب یلدا' });

  it('renders the server snapshot without a native button', () => {
    stubShare(vi.fn().mockResolvedValue(undefined));
    const html = renderToString(
      <EventShareKit
        lang="en"
        url={eventPageUrl('en', event.id)}
        captions={eventShareCaptions(event)}
        targets={eventShareTargets(event, 'en')}
      />
    );
    expect(html).not.toContain(EVENT_SHARE_LABELS.en.share);
  });

  it('shares the localized title and channel-marked URL from the kit and row', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubShare(share);
    const view = render(
      <EventShareKit
        lang="sv"
        url={eventPageUrl('sv', event.id)}
        captions={eventShareCaptions(event)}
        targets={eventShareTargets(event, 'sv')}
        title="Yalda Night"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: EVENT_SHARE_LABELS.sv.share }));
    await act(async () => {});
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({
      title: 'Yalda Night',
      url: shareChannelUrl('native', eventPageUrl('sv', event.id)),
    });
    view.unmount();

    expect(sharePluginMock.share).not.toHaveBeenCalled();
    const rowShare = vi.fn().mockResolvedValue(undefined);
    stubShare(rowShare);
    const row = render(<EventShareRow event={event} lang="fa" />);
    const rowSection = within(row.container).getByRole('region', {
      name: EVENT_SHARE_LABELS.fa.title,
    });
    fireEvent.click(
      within(rowSection).getByRole('button', { name: EVENT_SHARE_LABELS.fa.share })
    );
    await act(async () => {});
    expect(rowShare).toHaveBeenCalledTimes(1);
    expect(rowShare).toHaveBeenCalledWith({
      title: 'شب یلدا',
      url: shareChannelUrl('native', eventPageUrl('fa', event.id)),
    });
    row.unmount();
  });

  it('stays silent when native share is aborted and reports other failures', async () => {
    const share = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('cancel', 'AbortError'))
      .mockRejectedValueOnce(null)
      .mockRejectedValueOnce('offline')
      .mockRejectedValueOnce(new DOMException('deny', 'NotAllowedError'))
      .mockRejectedValueOnce(new Error('offline'));
    stubShare(share);
    const view = render(
      <EventShareKit
        lang="en"
        url={eventPageUrl('en', event.id)}
        captions={eventShareCaptions(event)}
        targets={eventShareTargets(event, 'en')}
      />
    );
    const button = screen.getByRole('button', { name: EVENT_SHARE_LABELS.en.share });

    fireEvent.click(button);
    await act(async () => {});
    expect(screen.queryByText(EVENT_SHARE_LABELS.en.shareFailed)).toBeNull();

    fireEvent.click(button);
    await act(async () => {});
    expect(screen.getByText(EVENT_SHARE_LABELS.en.shareFailed)).toBeInTheDocument();

    for (let attempt = 0; attempt < 3; attempt += 1) {
      fireEvent.click(button);
      await act(async () => {});
      expect(screen.getByText(EVENT_SHARE_LABELS.en.shareFailed)).toBeInTheDocument();
    }
    expect(share).toHaveBeenCalledTimes(5);
    view.unmount();
  });

  it('disables the native button while a share sheet is open', async () => {
    let finish!: () => void;
    const share = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        })
    );
    stubShare(share);
    const view = render(
      <EventShareKit
        lang="en"
        url={eventPageUrl('en', event.id)}
        captions={eventShareCaptions(event)}
        targets={eventShareTargets(event, 'en')}
      />
    );
    const button = screen.getByRole('button', { name: EVENT_SHARE_LABELS.en.share });

    fireEvent.click(button);
    await act(async () => {});
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(share).toHaveBeenCalledTimes(1);

    finish();
    await act(async () => {});
    expect(button).toBeEnabled();
    view.unmount();
  });

  it('uses @capacitor/share inside the Capacitor app without Web Share', async () => {
    stubShare(undefined);
    setNativeRuntime({ isNativePlatform: () => true });
    sharePluginMock.share.mockResolvedValueOnce({ activityType: 'com.example.app' });
    const view = render(
      <EventShareKit
        lang="en"
        url={eventPageUrl('en', event.id)}
        captions={eventShareCaptions(event)}
        targets={eventShareTargets(event, 'en')}
        title="Yalda Night"
      />
    );

    const button = screen.getByRole('button', { name: EVENT_SHARE_LABELS.en.share });
    fireEvent.click(button);
    await act(async () => {});

    expect(sharePluginMock.share).toHaveBeenCalledTimes(1);
    expect(sharePluginMock.share).toHaveBeenCalledWith({
      title: 'Yalda Night',
      url: shareChannelUrl('native', eventPageUrl('en', event.id)),
      dialogTitle: EVENT_SHARE_LABELS.en.title,
    });
    expect(button).toBeEnabled();
    expect(screen.queryByText(EVENT_SHARE_LABELS.en.shareFailed)).toBeNull();
    view.unmount();
  });

  it('treats a native cancel as silent and reports other Capacitor share failures', async () => {
    stubShare(undefined);
    setNativeRuntime({ isNativePlatform: () => true });
    sharePluginMock.share
      .mockRejectedValueOnce(new Error('Share canceled'))
      .mockRejectedValueOnce(new Error('Share cancelled'))
      .mockRejectedValueOnce(new Error('Share failed'))
      .mockRejectedValueOnce({ name: 'Error', message: 42 });
    const view = render(
      <EventShareKit
        lang="fa"
        url={eventPageUrl('fa', event.id)}
        captions={eventShareCaptions(event)}
        targets={eventShareTargets(event, 'fa')}
      />
    );
    const button = screen.getByRole('button', { name: EVENT_SHARE_LABELS.fa.share });

    fireEvent.click(button);
    await act(async () => {});
    expect(screen.queryByText(EVENT_SHARE_LABELS.fa.shareFailed)).toBeNull();

    fireEvent.click(button);
    await act(async () => {});
    expect(screen.queryByText(EVENT_SHARE_LABELS.fa.shareFailed)).toBeNull();

    fireEvent.click(button);
    await act(async () => {});
    expect(screen.getByText(EVENT_SHARE_LABELS.fa.shareFailed)).toBeInTheDocument();
    expect(button).toBeEnabled();

    fireEvent.click(button);
    await act(async () => {});
    expect(screen.getByText(EVENT_SHARE_LABELS.fa.shareFailed)).toBeInTheDocument();
    expect(sharePluginMock.share).toHaveBeenCalledTimes(4);
    view.unmount();
  });

  it('prefers @capacitor/share over Web Share when both are available', async () => {
    const webShare = vi.fn().mockResolvedValue(undefined);
    stubShare(webShare);
    setNativeRuntime({ isNativePlatform: () => true });
    sharePluginMock.share.mockResolvedValueOnce({});
    const view = render(
      <EventShareKit
        lang="sv"
        url={eventPageUrl('sv', event.id)}
        captions={eventShareCaptions(event)}
        targets={eventShareTargets(event, 'sv')}
        title="Yalda Night"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: EVENT_SHARE_LABELS.sv.share }));
    await act(async () => {});

    expect(sharePluginMock.share).toHaveBeenCalledWith({
      title: 'Yalda Night',
      url: shareChannelUrl('native', eventPageUrl('sv', event.id)),
      dialogTitle: EVENT_SHARE_LABELS.sv.title,
    });
    expect(webShare).not.toHaveBeenCalled();
    view.unmount();
  });

  it('uses the channel labels supplied by the kit caller', () => {
    const labels = {
      ...EVENT_SHARE_LABELS.en,
      channels: { telegram: 'Telegram custom', whatsapp: 'WhatsApp custom', phone: 'SMS custom' },
    };
    const view = render(
      <EventShareKit
        lang="en"
        url={eventPageUrl('en', event.id)}
        captions={eventShareCaptions(event)}
        targets={eventShareTargets(event, 'en')}
        labels={labels}
      />
    );
    expect(screen.getByRole('link', { name: 'Telegram custom' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'WhatsApp custom' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'SMS custom' })).toBeInTheDocument();
    view.unmount();
  });
});
