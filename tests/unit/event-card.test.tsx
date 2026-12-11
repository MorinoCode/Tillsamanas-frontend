import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventCard } from '@/components/app/EventCard';
import { makeEvent } from './support/harness';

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
    expect(screen.getByText('50 kr')).toBeInTheDocument();
    expect(screen.getByText('An evening of poetry.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /join — poetry and fika/i }));
    expect(onToggleRsvp).toHaveBeenCalledWith('e1');
    fireEvent.click(screen.getByRole('button', { name: 'Poetry and fika' }));
    expect(onOpenDetails).toHaveBeenCalledWith(expect.objectContaining({ id: 'e1' }));
    fireEvent.click(screen.getByRole('article'));
    expect(onOpenDetails).toHaveBeenCalledTimes(2);
  });

  it('shows a going state, live badge and list layout', () => {
    const onToggleRsvp = vi.fn();
    render(
      <EventCard
        event={makeEvent({
          isGoing: true,
          attendeeCount: 9,
          isDemo: true,
          startsAt: new Date(Date.now() - 60_000).toISOString(),
          endsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
        })}
        lang="en"
        variant="list"
        onToggleRsvp={onToggleRsvp}
      />
    );
    expect(screen.getByText('9 attending')).toBeInTheDocument();
    expect(screen.getByText('Happening now')).toBeInTheDocument();
    expect(screen.getByText('Demo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /going.*poetry and fika/i }));
    expect(onToggleRsvp).toHaveBeenCalledWith('e1');
  });

  it('replaces the join control for ended and cancelled events', () => {
    const { rerender } = render(
      <EventCard
        event={makeEvent({
          startsAt: new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
          endsAt: new Date(Date.now() - 60 * 60_000).toISOString(),
        })}
        lang="sv"
      />
    );
    expect(screen.getByText('Avslutat')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delta|join/i })).not.toBeInTheDocument();

    rerender(
      <EventCard
        event={makeEvent({ cancelledAt: new Date().toISOString(), cancelledReason: 'Rain' })}
        lang="fa"
      />
    );
    expect(screen.getByText('لغو شد')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /شرکت|join/i })).not.toBeInTheDocument();
  });

  it('handles the Persian card without optional handlers', () => {
    render(<EventCard event={makeEvent({ description: '' })} lang="fa" variant="list" />);
    expect(screen.getByText('رایگان')).toBeInTheDocument();
    expect(screen.getByText('3 نفر')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Poetry and fika' }));
    fireEvent.click(screen.getByRole('article'));
    fireEvent.click(screen.getByRole('button', { name: /شرکت/ }));
    expect(screen.getByRole('button', { name: /شرکت/ })).toBeInTheDocument();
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
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /join|going/i })).not.toBeInTheDocument();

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
    expect(screen.getByText('Ended')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /join|going/i })).not.toBeInTheDocument();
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
    expect(screen.getByRole('button', { name: /Going.*Poetry and fika/i })).toBeEnabled();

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
    expect(screen.getByRole('button', { name: /Begäran avslogs/i })).toBeDisabled();
  });

  it('renders the compact pending request control in list layout', () => {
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
    expect(pending.className).toContain('px-3 py-1.5');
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
    expect(featured.className).toContain('px-3.5');
    fireEvent.click(featured);
    expect(onToggleRsvp).toHaveBeenCalledTimes(2);
  });

  it('shows demo and live flags on a featured card', () => {
    render(
      <EventCard
        event={makeEvent({
          isDemo: true,
          startsAt: new Date(Date.now() - 60_000).toISOString(),
          endsAt: new Date(Date.now() + 60 * 60_000).toISOString(),
        })}
        lang="en"
      />
    );
    expect(screen.getByText('Demo')).toBeInTheDocument();
    expect(screen.getByText('Happening now')).toBeInTheDocument();
  });
});
