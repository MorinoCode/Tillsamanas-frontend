import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from '@/components/app/EventCard';
import { makeEvent } from './support/harness';

const LIVE_WINDOW = {
  startsAt: new Date(Date.now() - 60_000).toISOString(),
  endsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
};

describe('EventCard', () => {
  it('opens details and toggles RSVP from the featured card', () => {
    const onOpenDetails = vi.fn();
    const onToggleRsvp = vi.fn();
    render(
      <EventCard
        event={makeEvent({ isGoing: false, priceSEK: 50 })}
        lang="en"
        onOpenDetails={onOpenDetails}
        onToggleRsvp={onToggleRsvp}
      />
    );

    expect(screen.getByRole('article')).toHaveAttribute('data-variant', 'featured');
    expect(screen.getByText('50 kr')).toBeInTheDocument();
    expect(screen.getByText('Price')).toBeInTheDocument();
    expect(screen.getByText('An evening of poetry.')).toBeInTheDocument();
    expect(screen.getByText('Culture & Art · Södermalm, Stockholm')).toBeInTheDocument();
    expect(screen.getByRole('group')).toHaveAttribute('aria-roledescription', 'event card');

    fireEvent.click(screen.getByRole('button', { name: /Join — Poetry and fika/i }));
    expect(onToggleRsvp).toHaveBeenCalledWith('e1');

    fireEvent.click(screen.getByRole('button', { name: 'Poetry and fika' }));
    expect(onOpenDetails).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' }));

    fireEvent.click(screen.getByRole('article'));
    expect(onOpenDetails).toHaveBeenCalledTimes(2);
  });

  it('turns the title into a real event page link and loads the first cover eagerly', () => {
    const onOpenDetails = vi.fn();
    const event = makeEvent({
      id: 'evt-9',
      title: 'Nowruz Fika',
      description: 'Spring table.',
    });
    render(
      <EventCard
        event={event}
        lang="en"
        href="/en/events/evt-9"
        imagePriority
        onOpenDetails={onOpenDetails}
      />
    );

    const link = screen.getByRole('link', { name: 'Nowruz Fika' });
    expect(link).toHaveAttribute('href', '/en/events/evt-9');
    fireEvent.click(link);
    expect(onOpenDetails).toHaveBeenCalledWith(expect.objectContaining({ id: 'evt-9' }));

    const cover = screen.getByAltText('Nowruz Fika — Culture & Art · Södermalm, Stockholm');
    expect(cover).toHaveAttribute('loading', 'eager');
    expect(cover).toHaveAttribute('fetchpriority', 'high');
  });

  it('shows a going state, live badge and list layout', () => {
    const onToggleRsvp = vi.fn();
    render(
      <EventCard
        event={makeEvent({
          isGoing: true,
          attendeeCount: 9,
          isDemo: true,
          ...LIVE_WINDOW,
        })}
        lang="en"
        variant="list"
        onToggleRsvp={onToggleRsvp}
      />
    );

    expect(screen.getByRole('article')).toHaveAttribute('data-variant', 'list');
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(screen.getByText('attending')).toBeInTheDocument();
    expect(screen.getByText('Happening now')).toBeInTheDocument();
    expect(screen.getByText('Demo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Going ✓ — Poetry and fika/i }));
    expect(onToggleRsvp).toHaveBeenCalledWith('e1');
  });

  it('shows only the live stamp on a live event and only the demo badge on a future demo', () => {
    const { rerender } = render(<EventCard event={makeEvent(LIVE_WINDOW)} lang="en" />);
    expect(screen.getByText('Happening now')).toBeInTheDocument();
    expect(screen.queryByText('Demo')).toBeNull();

    rerender(
      <EventCard
        event={makeEvent({
          isDemo: true,
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
          endsAt: null,
        })}
        lang="en"
      />
    );
    expect(screen.getByText('Demo')).toBeInTheDocument();
    expect(screen.queryByText('Happening now')).toBeNull();

    rerender(
      <EventCard
        event={makeEvent({
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
          endsAt: null,
        })}
        lang="en"
      />
    );
    expect(screen.queryByText('Demo')).toBeNull();
    expect(screen.queryByText('Happening now')).toBeNull();
  });

  it('replaces the join control for ended and cancelled events', () => {
    const onToggleRsvp = vi.fn();
    const { rerender } = render(
      <EventCard
        event={makeEvent({
          startsAt: new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
          endsAt: new Date(Date.now() - 60 * 60_000).toISOString(),
        })}
        lang="sv"
        onToggleRsvp={onToggleRsvp}
      />
    );
    const ended = screen.getByRole('button', { name: /Avslutat — Poetry and fika/i });
    expect(ended).toBeDisabled();
    fireEvent.click(ended);
    expect(onToggleRsvp).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Gå med/i })).toBeNull();

    rerender(
      <EventCard
        event={makeEvent({ cancelledAt: new Date().toISOString(), cancelledReason: 'Rain' })}
        lang="fa"
        onToggleRsvp={onToggleRsvp}
      />
    );
    const cancelledFa = screen.getByRole('button', { name: /لغو شد — Poetry and fika/i });
    expect(cancelledFa).toBeDisabled();
    expect(screen.queryByRole('button', { name: /شرکت می‌کنم/ })).toBeNull();

    rerender(
      <EventCard
        event={makeEvent({ cancelledAt: new Date().toISOString(), ...LIVE_WINDOW })}
        lang="en"
      />
    );
    const cancelledEn = screen.getByRole('button', { name: /Cancelled — Poetry and fika/i });
    expect(cancelledEn).toBeDisabled();
    // A cancelled event inside its time window is not "Happening now".
    expect(screen.queryByText('Happening now')).toBeNull();
  });

  it('handles the Persian card without optional handlers', () => {
    render(
      <EventCard event={makeEvent({ description: '' })} lang="fa" variant="list" />
    );
    expect(screen.getByText('هنوز توضیحی برای این رویداد ثبت نشده است.')).toBeInTheDocument();
    expect(screen.getByText('رایگان')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('نفر')).toBeInTheDocument();
    expect(screen.getByRole('group')).toHaveAttribute('aria-roledescription', 'کارت رویداد');

    fireEvent.click(screen.getByRole('button', { name: 'Poetry and fika' }));
    fireEvent.click(screen.getByRole('article'));
    const join = screen.getByRole('button', { name: /شرکت می‌کنم — Poetry and fika/i });
    fireEvent.click(join);
    expect(join).toBeEnabled();
  });

  it('localizes the fallback description in Swedish and keeps a host stat when present', () => {
    const { rerender } = render(
      <EventCard
        event={makeEvent({
          description: '   ',
          hostName: '  Sara  ',
          priceSEK: 0,
          isFree: true,
        })}
        lang="sv"
      />
    );
    expect(
      screen.getByText('Ingen beskrivning har lagts till för det här evenemanget än.')
    ).toBeInTheDocument();
    expect(screen.getByText('Gratis')).toBeInTheDocument();
    expect(screen.getByText('deltagare')).toBeInTheDocument();
    expect(screen.getByText('Sara')).toBeInTheDocument();
    expect(screen.getByText('Värd')).toBeInTheDocument();
    expect(screen.getByRole('group')).toHaveAttribute('aria-roledescription', 'evenemangskort');

    // Without a category or host the author line is only the place.
    rerender(<EventCard event={makeEvent({ category: '', hostName: '   ' })} lang="en" />);
    expect(screen.getByText('Södermalm, Stockholm')).toBeInTheDocument();
    expect(screen.getByRole('group')).toHaveAttribute(
      'aria-label',
      'Poetry and fika, Södermalm, Stockholm'
    );
  });

  it('renders a paid list card and both archive stamps in list layout', () => {
    const { rerender } = render(
      <EventCard event={makeEvent({ priceSEK: 120, isFree: false })} lang="en" variant="list" />
    );
    expect(screen.getByText('120 kr')).toBeInTheDocument();

    rerender(
      <EventCard
        event={makeEvent({
          cancelledAt: new Date().toISOString(),
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        })}
        lang="en"
        variant="list"
      />
    );
    const cancelled = screen.getByRole('button', { name: /Cancelled — Poetry and fika/i });
    expect(cancelled).toBeDisabled();
    expect(screen.queryByRole('button', { name: /join|going/i })).toBeNull();

    rerender(
      <EventCard
        event={makeEvent({
          startsAt: new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
          endsAt: new Date(Date.now() - 60 * 60_000).toISOString(),
        })}
        lang="en"
        variant="list"
      />
    );
    const ended = screen.getByRole('button', { name: /Ended — Poetry and fika/i });
    expect(ended).toBeDisabled();
    expect(screen.queryByRole('button', { name: /join|going/i })).toBeNull();
  });

  it('never offers a join control on an invite-only card unless already going', () => {
    const onToggleRsvp = vi.fn();
    const { rerender } = render(
      <EventCard
        event={makeEvent({ joinPolicy: 'INVITE_ONLY' })}
        lang="en"
        onToggleRsvp={onToggleRsvp}
      />
    );
    const inviteOnly = screen.getByRole('button', {
      name: /Invite only — Poetry and fika/i,
    });
    expect(inviteOnly).toBeDisabled();
    fireEvent.click(inviteOnly);
    expect(onToggleRsvp).not.toHaveBeenCalled();

    // An invited guest who is already going still gets the truthful state.
    rerender(
      <EventCard
        event={makeEvent({ joinPolicy: 'INVITE_ONLY', isGoing: true })}
        lang="en"
        onToggleRsvp={onToggleRsvp}
      />
    );
    expect(screen.getByRole('button', { name: /Going ✓ — Poetry and fika/i })).toBeEnabled();

    // The list layout keeps the same disabled state.
    rerender(
      <EventCard
        event={makeEvent({ joinPolicy: 'INVITE_ONLY' })}
        lang="en"
        variant="list"
        onToggleRsvp={onToggleRsvp}
      />
    );
    expect(screen.getByRole('button', { name: /Invite only — Poetry and fika/i })).toBeDisabled();
  });

  it('replaces the join control after the host declined the request', () => {
    const onToggleRsvp = vi.fn();
    const { rerender } = render(
      <EventCard
        event={makeEvent({ rsvpStatus: 'REJECTED' })}
        lang="en"
        onToggleRsvp={onToggleRsvp}
      />
    );
    const declined = screen.getByRole('button', {
      name: /Request declined — Poetry and fika/i,
    });
    expect(declined).toBeDisabled();
    fireEvent.click(declined);
    expect(onToggleRsvp).not.toHaveBeenCalled();

    rerender(
      <EventCard
        event={makeEvent({ rsvpStatus: 'REJECTED' })}
        lang="sv"
        variant="list"
        onToggleRsvp={onToggleRsvp}
      />
    );
    expect(screen.getByRole('button', { name: /Begäran avslogs — Poetry and fika/i })).toBeDisabled();
  });

  it('renders the pending request control in both layouts', () => {
    const onToggleRsvp = vi.fn();
    const { rerender } = render(
      <EventCard
        event={makeEvent({ rsvpStatus: 'PENDING' })}
        lang="en"
        variant="list"
        onToggleRsvp={onToggleRsvp}
      />
    );
    const pending = screen.getByRole('button', {
      name: /Pending — cancel request — Poetry and fika/i,
    });
    expect(pending).toBeEnabled();
    fireEvent.click(pending);
    expect(onToggleRsvp).toHaveBeenCalledWith('e1');

    rerender(
      <EventCard
        event={makeEvent({ rsvpStatus: 'PENDING' })}
        lang="en"
        onToggleRsvp={onToggleRsvp}
      />
    );
    const featured = screen.getByRole('button', {
      name: /Pending — cancel request — Poetry and fika/i,
    });
    expect(featured).toBeEnabled();
    fireEvent.click(featured);
    expect(onToggleRsvp).toHaveBeenCalledTimes(2);
  });

  it('shows demo and live flags on a featured card', () => {
    render(
      <EventCard
        event={makeEvent({
          isDemo: true,
          ...LIVE_WINDOW,
        })}
        lang="en"
      />
    );
    expect(screen.getByText('Demo')).toBeInTheDocument();
    expect(screen.getByText('Happening now')).toBeInTheDocument();
    expect(screen.getByRole('group')).toHaveAttribute('aria-roledescription', 'event card');
  });

  it('labels a live event in Persian and Swedish', () => {
    const { rerender } = render(
      <EventCard event={makeEvent({ ...LIVE_WINDOW })} lang="fa" />
    );
    expect(screen.getByText('در حال برگزاری')).toBeInTheDocument();
    expect(screen.queryByText('Demo')).toBeNull();

    rerender(<EventCard event={makeEvent({ ...LIVE_WINDOW })} lang="sv" />);
    expect(screen.getByText('Pågår')).toBeInTheDocument();
  });

  it('labels ended and cancelled events in Persian and Swedish', () => {
    const ended = {
      startsAt: new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
      endsAt: new Date(Date.now() - 60 * 60_000).toISOString(),
    };
    const { rerender } = render(<EventCard event={makeEvent(ended)} lang="fa" />);
    expect(screen.getByText('برگزار شد')).toBeInTheDocument();

    rerender(
      <EventCard
        event={makeEvent({ cancelledAt: new Date().toISOString(), cancelledReason: 'Rain' })}
        lang="sv"
      />
    );
    expect(screen.getByText('Inställt')).toBeInTheDocument();
  });

  it('shows the English fallback description and free label when the event has none', () => {
    render(
      <EventCard
        event={makeEvent({ description: '  ', priceSEK: 0, isFree: true })}
        lang="en"
      />
    );
    expect(
      screen.getByText('No description has been added for this event yet.')
    ).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();
    expect(screen.getByText('Price')).toBeInTheDocument();
  });

  it('shows localized Persian price, host and place facts', () => {
    render(
      <EventCard
        event={makeEvent({
          venue: '   ',
          city: 'Lund',
          hostName: 'Sara',
          priceSEK: 50,
          isFree: false,
        })}
        lang="fa"
      />
    );
    expect(screen.getByText('هزینه ورودی')).toBeInTheDocument();
    expect(screen.getByText('50 kr')).toBeInTheDocument();
    expect(screen.getByText('Sara')).toBeInTheDocument();
    expect(screen.getByText('میزبان')).toBeInTheDocument();
    expect(screen.getByText('فرهنگ و هنر · Lund')).toBeInTheDocument();
    expect(screen.getByRole('group')).toHaveAttribute('dir', 'rtl');
  });

  it('renders pending labels in Persian and Swedish', () => {
    const { rerender } = render(
      <EventCard event={makeEvent({ rsvpStatus: 'PENDING' })} lang="fa" />
    );
    expect(
      screen.getByRole('button', {
        name: /در انتظار تأیید — لغو درخواست — Poetry and fika/,
      })
    ).toBeEnabled();

    rerender(<EventCard event={makeEvent({ rsvpStatus: 'PENDING' })} lang="sv" />);
    expect(
      screen.getByRole('button', { name: /Väntar på svar — ångra — Poetry and fika/ })
    ).toBeEnabled();
  });

  it('shows the localized invite-only and declined controls in Persian', () => {
    const { rerender } = render(
      <EventCard event={makeEvent({ joinPolicy: 'INVITE_ONLY' })} lang="fa" />
    );
    expect(
      screen.getByRole('button', { name: /فقط با دعوت — Poetry and fika/ })
    ).toBeDisabled();

    rerender(<EventCard event={makeEvent({ rsvpStatus: 'REJECTED' })} lang="fa" />);
    expect(
      screen.getByRole('button', { name: /درخواست رد شد — Poetry and fika/ })
    ).toBeDisabled();
  });

  it('keeps modified and middle clicks on the title link for the browser', () => {
    const onOpenDetails = vi.fn();
    render(
      <EventCard
        event={makeEvent()}
        lang="en"
        href="/en/events/e1"
        onOpenDetails={onOpenDetails}
      />
    );
    const link = screen.getByRole('link', { name: 'Poetry and fika' });
    for (const init of [
      { ctrlKey: true },
      { metaKey: true },
      { shiftKey: true },
      { altKey: true },
      { button: 1 },
    ]) {
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
      link.dispatchEvent(click);
      expect(click.defaultPrevented).toBe(false);
    }
    expect(onOpenDetails).not.toHaveBeenCalled();

    fireEvent.click(link);
    expect(onOpenDetails).toHaveBeenCalledTimes(1);
  });

  it('renders a title button when the card has no event page link', () => {
    render(<EventCard event={makeEvent()} lang="en" />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('button', { name: 'Poetry and fika' })).toBeInTheDocument();
  });

  it('keeps the cover lazy when imagePriority is off', () => {
    render(<EventCard event={makeEvent({ title: 'Lazy Fika' })} lang="en" />);
    const cover = screen.getByAltText('Lazy Fika — Culture & Art · Södermalm, Stockholm');
    expect(cover).toHaveAttribute('loading', 'lazy');
    expect(cover).not.toHaveAttribute('fetchpriority');
  });

  it('uses a trimmed title in the cover alt text and keeps the location when the venue is empty', () => {
    render(
      <EventCard
        event={makeEvent({ title: '  Poetry and fika  ', venue: '   ', city: 'Lund' })}
        lang="en"
      />
    );
    expect(
      screen.getByAltText('Poetry and fika — Culture & Art · Lund')
    ).toBeInTheDocument();
  });

  it('updates the action state when the event changes without remounting', () => {
    const { rerender } = render(
      <EventCard event={makeEvent({ isGoing: false })} lang="en" />
    );
    expect(screen.getByRole('button', { name: /Join — Poetry and fika/ })).toBeEnabled();

    rerender(<EventCard event={makeEvent({ isGoing: true })} lang="en" />);
    expect(screen.getByRole('button', { name: /Going ✓ — Poetry and fika/ })).toBeEnabled();

    rerender(
      <EventCard event={makeEvent({ cancelledAt: new Date().toISOString() })} lang="en" />
    );
    expect(screen.getByRole('button', { name: /Cancelled — Poetry and fika/ })).toBeDisabled();
  });
});
