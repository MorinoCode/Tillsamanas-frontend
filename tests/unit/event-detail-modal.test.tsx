import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventDetailModal } from '@/components/app/modals/EventDetailModal';
import { api } from '@/lib/api';
import { invokeReactHandler, makeEvent } from './support/harness';
import type { EventAttendee } from '@/lib/types';

const attendees: EventAttendee[] = [
  {
    id: 'a1',
    name: 'Nima',
    age: 30,
    avatarUrl: '/avatar.png',
    isVerified: true,
    deleted: false,
    status: 'PENDING',
    context: {
      bio: 'Engineer',
      interests: ['Coffee / Fika'],
      languages: ['FA', 'EN'],
      city: 'Stockholm',
      memberSince: '2025-01-01T00:00:00.000Z',
      hostedEventCount: 2,
      approvedRsvpCount: 4,
      sharedEventCount: 3,
      sharedEvents: [{ id: 'e9', title: 'Shared fika', startsAt: '2026-01-01T00:00:00.000Z' }],
    },
  },
  {
    id: 'a2',
    name: 'Sara',
    age: null,
    avatarUrl: '',
    isVerified: false,
    deleted: false,
    status: 'APPROVED',
    decisionReason: 'Welcome',
  },
  {
    id: 'a3',
    name: 'Old member',
    age: null,
    avatarUrl: '',
    isVerified: false,
    deleted: true,
    status: 'REJECTED',
  },
];

function props(overrides: Partial<React.ComponentProps<typeof EventDetailModal>> = {}) {
  return {
    event: makeEvent({
      isHost: true,
      hostName: 'Host',
      privateVenue: 'Secret street',
      privateDetails: 'Door code',
      endsAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
      spotsLeft: 8,
      attendees,
    }),
    onClose: vi.fn(),
    onToggleRsvp: vi.fn(),
    onEdit: vi.fn(),
    onCancel: vi.fn(),
    onOpenUser: vi.fn(),
    onBlockHost: vi.fn(),
    onReportEvent: vi.fn(),
    onDecideAttendee: vi.fn().mockResolvedValue(true),
    viewerIsAuthenticated: true,
    lang: 'en' as const,
    ...overrides,
  };
}

describe('EventDetailModal', () => {
  it('shows the compact share row to guests, attendees and hosts for upcoming public events', () => {
    const shown = render(<EventDetailModal {...props()} />);
    const share = screen.getByRole('region', { name: 'Share this event' });
    expect(
      within(share).getByText('Share the event link with friends or in a group chat.')
    ).toBeInTheDocument();
    expect(within(share).getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
    expect(within(share).getByRole('button', { name: 'Copy caption' })).toBeInTheDocument();
    expect(within(share).getByRole('link', { name: 'Telegram' })).toHaveAttribute(
      'href',
      expect.stringContaining('https://t.me/share/url?')
    );
    expect(within(share).getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/?text=')
    );
    expect(within(share).getByRole('link', { name: 'Phone' })).toHaveAttribute(
      'href',
      expect.stringContaining('sms:?body=')
    );
    shown.unmount();

    const attendee = render(
      <EventDetailModal {...props({ event: makeEvent({ isHost: false, hostName: 'Host' }) })} />
    );
    expect(screen.getByRole('region', { name: 'Share this event' })).toBeInTheDocument();
    attendee.unmount();

    const guest = render(
      <EventDetailModal
        {...props({
          viewerIsAuthenticated: false,
          event: makeEvent({ isHost: false, hostName: 'Host' }),
        })}
      />
    );
    const guestShare = screen.getByRole('region', { name: 'Share this event' });
    expect(within(guestShare).getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
    expect(within(guestShare).getByRole('link', { name: 'Telegram' })).toBeInTheDocument();
    guest.unmount();

    const persian = render(<EventDetailModal {...props({ viewerIsAuthenticated: false, lang: 'fa' })} />);
    const persianShare = screen.getByRole('region', { name: 'اشتراک‌گذاری این ایونت' });
    expect(within(persianShare).getByRole('link', { name: 'تلگرام' })).toBeInTheDocument();
    expect(within(persianShare).getByRole('link', { name: 'واتس‌اپ' })).toBeInTheDocument();
    expect(within(persianShare).getByRole('link', { name: 'پیامک' })).toBeInTheDocument();
    persian.unmount();
  });

  it('hides the share row for cancelled, ended, demo and invite-only events', () => {
    const hiddenEvents = [
      { cancelledAt: '2026-12-20T09:00:00.000Z' },
      {
        startsAt: new Date(Date.now() - 7_200_000).toISOString(),
        endsAt: new Date(Date.now() - 3_600_000).toISOString(),
      },
      { isDemo: true },
      { joinPolicy: 'INVITE_ONLY' as const },
    ];
    for (const patch of hiddenEvents) {
      for (const viewerIsAuthenticated of [true, false]) {
        const view = render(
          <EventDetailModal
            {...props({
              viewerIsAuthenticated,
              event: makeEvent({ ...patch, isHost: viewerIsAuthenticated, hostName: 'Host' }),
            })}
          />
        );
        expect(screen.queryByRole('region', { name: 'Share this event' })).toBeNull();
        view.unmount();
      }
    }
  });

  it('renders host guest context and approves/declines attendees', async () => {
    const onDecideAttendee = vi.fn().mockResolvedValue(true);
    const onOpenUser = vi.fn();
    render(<EventDetailModal {...props({ onDecideAttendee, onOpenUser })} />);

    expect(screen.getByText('Private details')).toBeInTheDocument();
    expect(screen.getByText('Exact address:')).toBeInTheDocument();
    expect(screen.getByText('1 request waiting')).toBeInTheDocument();
    expect(screen.getByText('1 declined request')).toBeInTheDocument();
    expect(screen.getByText('Approved guests (1)')).toBeInTheDocument();
    expect(screen.getByText('Decision context')).toBeInTheDocument();
    expect(screen.getByText(/Shared current events/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Nima/ }));
    expect(onOpenUser).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a1', city: 'Stockholm', bio: 'Engineer' })
    );

    fireEvent.change(screen.getByLabelText('Reason for the guest'), {
      target: { value: 'Bring a poem' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(onDecideAttendee).toHaveBeenCalledWith('e1', 'a1', true, 'Bring a poem')
    );

    fireEvent.change(screen.getByLabelText('Reason for the guest'), {
      target: { value: 'Full' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    await waitFor(() =>
      expect(onDecideAttendee).toHaveBeenLastCalledWith('e1', 'a1', false, 'Full')
    );

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('button', { name: 'Cancel event' })).toBeInTheDocument();
  });

  it('hides host controls and private data from a guest even with a crafted host event and handler', () => {
    const onDecideAttendee = vi.fn().mockResolvedValue(true);
    render(
      <EventDetailModal
        {...props({ viewerIsAuthenticated: false, onDecideAttendee })}
      />
    );

    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Decline' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel event' })).not.toBeInTheDocument();
    expect(screen.queryByText('Approved guests (1)')).not.toBeInTheDocument();
    expect(screen.queryByText('Approved guests')).not.toBeInTheDocument();
    expect(screen.queryByText('1 request waiting')).not.toBeInTheDocument();
    expect(screen.queryByText('Private details')).not.toBeInTheDocument();
    expect(screen.queryByText('Exact address:')).not.toBeInTheDocument();
    expect(screen.queryByText('Secret street')).not.toBeInTheDocument();
    expect(screen.queryByText('Door code')).not.toBeInTheDocument();
    expect(screen.queryByText('Nima')).not.toBeInTheDocument();
    expect(screen.queryByText('Sara')).not.toBeInTheDocument();
    expect(onDecideAttendee).not.toHaveBeenCalled();
  });

  it.each([
    ['fa', 'دریافت فایل تقویم ناموفق بود. دوباره تلاش کنید.'],
    ['sv', 'Kunde inte hämta kalenderfilen. Försök igen.'],
  ] as const)('localizes a failed calendar download in %s', async (lang, copy) => {
    vi.spyOn(api, 'downloadEventCalendar').mockRejectedValueOnce(new Error('offline'));
    render(<EventDetailModal {...props({ lang })} />);
    fireEvent.click(
      screen.getByRole('button', {
        name: lang === 'fa' ? 'افزودن به تقویم (ICS)' : 'Lägg till i kalendern (ICS)',
      })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(copy);
  });

  it('confirms host cancellation and downloads the calendar file', async () => {
    const onCancel = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(api, 'downloadEventCalendar').mockResolvedValue({
      blob: new Blob(['BEGIN:VCALENDAR']),
      filename: 'poetry.ics',
    });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:ics'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
    render(<EventDetailModal {...props({ onCancel })} />);

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Add to calendar (ICS)' }));
      await act(async () => {});
      expect(api.downloadEventCalendar).toHaveBeenCalledWith('e1', 'en');
      expect(URL.createObjectURL).toHaveBeenCalled();
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:ics');
    } finally {
      vi.useRealTimers();
    }

    fireEvent.click(screen.getByRole('button', { name: 'Cancel event' }));
    expect(onCancel).toHaveBeenCalledWith('e1');
  });

  it('asks for cancellation and host blocking in Swedish', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onCancel = vi.fn();
    const onBlockHost = vi.fn();
    const { rerender } = render(
      <EventDetailModal {...props({ event: makeEvent({ isHost: true }), onCancel, lang: 'sv' })} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ställ in' }));
    expect(confirmSpy).toHaveBeenCalledWith(
      'Ställ in det här evenemanget? Alla anmälda meddelas.'
    );
    expect(onCancel).not.toHaveBeenCalled();

    rerender(
      <EventDetailModal
        {...props({
          event: makeEvent({ isHost: false, hostId: 'host-1' }),
          onBlockHost,
          lang: 'sv',
        })}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Blockera värd' }));
    expect(confirmSpy).toHaveBeenCalledWith(
      'Blockera den här värden? Du ser inte längre profilen eller evenemangen.'
    );
    expect(onBlockHost).not.toHaveBeenCalled();

    // The rest of the safety row must be Swedish too.
    rerender(
      <EventDetailModal
        {...props({
          event: makeEvent({ isHost: false, hostId: 'host-1' }),
          onReportEvent: vi.fn(),
          lang: 'sv',
        })}
      />
    );
    expect(screen.getByRole('button', { name: 'Stäng' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anmäl evenemang' })).toBeInTheDocument();

    // The host's empty guest list is Swedish as well.
    rerender(
      <EventDetailModal
        {...props({ event: makeEvent({ isHost: true, attendees: [] }), lang: 'sv' })}
      />
    );
    expect(screen.getByText('Ingen annan har anslutit än.')).toBeInTheDocument();
  });

  it('handles pending RSVP, invite-only and going controls for guests', () => {
    const onToggleRsvp = vi.fn();
    const { rerender } = render(
      <EventDetailModal
        {...props({
          event: makeEvent({ isHost: false, rsvpStatus: 'PENDING' }),
          onToggleRsvp,
        })}
      />
    );
    fireEvent.click(
      screen.getByRole('button', { name: /request is waiting for the host/i })
    );
    expect(onToggleRsvp).toHaveBeenCalledWith('e1');

    rerender(
      <EventDetailModal
        {...props({
          event: makeEvent({ isHost: false, joinPolicy: 'INVITE_ONLY' }),
          onToggleRsvp,
        })}
      />
    );
    expect(screen.getByRole('button', { name: 'Invite only' })).toBeDisabled();

    rerender(
      <EventDetailModal
        {...props({ event: makeEvent({ isHost: false, isGoing: true }), onToggleRsvp })}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /going/i }));
    expect(onToggleRsvp).toHaveBeenCalledTimes(2);
  });

  it('shows terminal states, blocks/reports a host and handles a failed download', async () => {
    const onBlockHost = vi.fn();
    const onReportEvent = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(api, 'downloadEventCalendar').mockResolvedValue(null);
    const { rerender } = render(
      <EventDetailModal
        {...props({
          event: makeEvent({ isHost: false, hostId: 'host-1' }),
          onBlockHost,
          onReportEvent,
        })}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Block host' }));
    expect(onBlockHost).toHaveBeenCalledWith('host-1', true);
    fireEvent.click(screen.getByRole('button', { name: 'Report event' }));
    expect(onReportEvent).toHaveBeenCalledWith('e1');
    fireEvent.click(screen.getByRole('button', { name: 'Add to calendar (ICS)' }));
    await waitFor(() => expect(api.downloadEventCalendar).toHaveBeenCalled());

    rerender(
      <EventDetailModal
        {...props({
          event: makeEvent({ isHost: false, cancelledAt: new Date().toISOString(), cancelledReason: 'Rain' }),
        })}
      />
    );
    expect(screen.getByText('This event was cancelled.')).toBeInTheDocument();
    expect(screen.getByText('Rain')).toBeInTheDocument();

    rerender(
      <EventDetailModal
        {...props({
          event: makeEvent({
            isHost: false,
            startsAt: new Date(Date.now() - 7200000).toISOString(),
            endsAt: new Date(Date.now() - 3600000).toISOString(),
          }),
        })}
      />
    );
    expect(screen.getByText('This event has already taken place.')).toBeInTheDocument();
  });

  it('ignores a second decision while the first request is still in flight', async () => {
    let resolveDecision: ((value: boolean) => void) | undefined;
    const onDecideAttendee = vi.fn(
      () => new Promise<boolean>((resolve) => (resolveDecision = resolve))
    );
    render(
      <EventDetailModal
        {...props({
          event: makeEvent({ isHost: true, attendees: [attendees[0]] }),
          onDecideAttendee,
        })}
      />
    );

    const approve = screen.getByRole('button', { name: 'Approve' });
    fireEvent.click(approve);
    const approving = await screen.findByRole('button', { name: 'Approving…' });
    expect(approving).toBeDisabled();

    // A queued click on the disabled sibling must not start a second decision.
    invokeReactHandler(screen.getByRole('button', { name: 'Decline' }), 'onClick');
    expect(onDecideAttendee).toHaveBeenCalledTimes(1);

    resolveDecision?.(true);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled());
  });

  it('renders an empty attendee list with the host name', () => {
    render(
      <EventDetailModal
        {...props({
          event: makeEvent({ isHost: true, hostName: 'Host', attendees: [] }),
        })}
      />
    );
    expect(screen.getByText('Nobody else has joined yet.')).toBeInTheDocument();
    expect(within(screen.getByRole('dialog')).getAllByText('Host').length).toBeGreaterThan(0);
  });

  it('renders singular counts, fallback context, paid events and decorative flags', () => {
    const rich: EventAttendee = {
      ...attendees[0],
      context: {
        bio: '',
        interests: [],
        languages: [],
        city: '',
        memberSince: '2025-01-01T00:00:00.000Z',
        hostedEventCount: 1,
        approvedRsvpCount: 1,
        sharedEventCount: 2,
        sharedEvents: [{ id: 'e9', title: 'Shared fika', startsAt: '2026-01-01T00:00:00.000Z' }],
      },
    };
    render(
      <EventDetailModal
        {...props({
          event: makeEvent({
            isHost: true,
            hostName: 'Host',
            hostDeleted: true,
            persianTitle: 'شب شعر',
            isDemo: true,
            priceSEK: 75,
            isFree: false,
            spotsLeft: 0,
            attendees: [rich],
          }),
        })}
      />
    );

    expect(screen.getByText(/Hosted: 1 event/)).toBeInTheDocument();
    expect(screen.getByText(/Current approved RSVP: 1/)).toBeInTheDocument();
    expect(screen.getByText(/City unknown/)).toBeInTheDocument();
    expect(screen.getByText('and 1 more shared event')).toBeInTheDocument();
    expect(screen.getByText(/former member/)).toBeInTheDocument();
    expect(screen.getByText('شب شعر')).toBeInTheDocument();
    expect(screen.getByText('75 kr')).toBeInTheDocument();
    expect(screen.getByText('Capacity: 0')).toBeInTheDocument();
    expect(screen.queryByText(/Engineer/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Interests/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Languages/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Past attendance/)).not.toBeInTheDocument();
  });

  it('shows a pending guest with no recorded attendance history', () => {
    const guest: EventAttendee = {
      ...attendees[0],
      context: {
        ...attendees[0].context!,
        attendance: { joined: 0, cancelled: 0, lateCancelled: 0, recent: [] },
      },
    };
    render(
      <EventDetailModal
        {...props({ event: makeEvent({ isHost: true, attendees: [guest] }) })}
      />
    );
    expect(screen.getByText('Past attendance: none yet')).toBeInTheDocument();
  });

  it('shows attendance counts, late cancellations and the last cancellation', () => {
    const guest: EventAttendee = {
      ...attendees[0],
      context: {
        ...attendees[0].context!,
        attendance: {
          joined: 5,
          cancelled: 2,
          lateCancelled: 1,
          recent: [
            {
              startsAt: '2026-11-02T12:00:00.000Z',
              createdAt: '2026-11-05T09:30:00.000Z',
              leadMinutes: 120,
            },
          ],
        },
      },
    };
    render(
      <EventDetailModal
        {...props({ event: makeEvent({ isHost: true, attendees: [guest] }) })}
      />
    );
    const line = screen.getByText(/Joined 5 · Cancelled 2 \(1 late\) · Left/);
    expect(line).toBeInTheDocument();
    const text = line.textContent ?? '';
    const leftAt = text.match(/Left ([^·]+)/)?.[1].trim();
    const eventAt = text.match(/Event date ([^·]+)/)?.[1].trim();
    // Exact strings: a regression that formats startsAt as "Left" fails here,
    // even though the date-only event label would still differ by the time.
    expect(leftAt).toBe(
      new Date('2026-11-05T09:30:00.000Z').toLocaleString('en-GB', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    );
    expect(eventAt).toBe(
      new Date('2026-11-02T12:00:00.000Z').toLocaleDateString('en-GB', {
        month: 'short',
        day: 'numeric',
      })
    );
    expect(leftAt).not.toBe(eventAt);
  });

  it('labels the cancellation time and event date in Swedish and Persian', () => {
    const attendance = {
      joined: 1,
      cancelled: 1,
      lateCancelled: 0,
      recent: [
        {
          startsAt: '2026-11-02T12:00:00.000Z',
          createdAt: '2026-11-05T09:30:00.000Z',
          leadMinutes: 120,
        },
      ],
    };
    const guest: EventAttendee = {
      ...attendees[0],
      context: { ...attendees[0].context!, attendance },
    };
    const { rerender } = render(
      <EventDetailModal
        {...props({ lang: 'sv', event: makeEvent({ isHost: true, attendees: [guest] }) })}
      />
    );
    expect(screen.getAllByText(/Lämnade/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Evenemangsdatum/).length).toBeGreaterThan(0);

    rerender(
      <EventDetailModal
        {...props({ lang: 'fa', event: makeEvent({ isHost: true, attendees: [guest] }) })}
      />
    );
    expect(screen.getAllByText(/لغو در/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/تاریخ ایونت/).length).toBeGreaterThan(0);
  });

  it('shows attendance counts without late or recent parts when there are none', () => {
    const guest: EventAttendee = {
      ...attendees[0],
      context: {
        ...attendees[0].context!,
        attendance: { joined: 3, cancelled: 0, lateCancelled: 0, recent: [] },
      },
    };
    render(
      <EventDetailModal
        {...props({ event: makeEvent({ isHost: true, attendees: [guest] }) })}
      />
    );
    expect(screen.getByText(/Joined 3 · Cancelled 0/)).toBeInTheDocument();
    expect(screen.queryByText(/late/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Left/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Event date/)).not.toBeInTheDocument();
  });

  it('ignores declined cancellation and blocking confirmations', () => {
    const onCancel = vi.fn();
    const onBlockHost = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { rerender } = render(
      <EventDetailModal {...props({ event: makeEvent({ isHost: true }), onCancel })} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel event' }));
    expect(onCancel).not.toHaveBeenCalled();

    rerender(
      <EventDetailModal
        {...props({
          event: makeEvent({ isHost: false, hostId: 'host-1' }),
          onBlockHost,
        })}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Block host' }));
    expect(onBlockHost).not.toHaveBeenCalled();
  });

  it.each(['en', 'fa', 'sv'] as const)('shows in-flight decision copy in %s', async (lang) => {
    const resolvers: Array<(value: boolean) => void> = [];
    const onDecideAttendee = vi.fn(
      () => new Promise<boolean>((resolve) => resolvers.push(resolve))
    );
    render(
      <EventDetailModal
        {...props({
          lang,
          event: makeEvent({ isHost: true, attendees: [attendees[0]] }),
          onDecideAttendee,
        })}
      />
    );
    const labels =
      lang === 'fa'
        ? { approve: 'تأیید', decline: 'رد', busyApprove: 'در حال تأیید…', busyDecline: 'در حال رد…' }
        : lang === 'sv'
          ? { approve: 'Godkänn', decline: 'Avslå', busyApprove: 'Godkänner…', busyDecline: 'Avslår…' }
          : { approve: 'Approve', decline: 'Decline', busyApprove: 'Approving…', busyDecline: 'Declining…' };

    fireEvent.click(screen.getByRole('button', { name: labels.approve }));
    expect(await screen.findByText(labels.busyApprove)).toBeInTheDocument();
    await act(async () => resolvers.shift()?.(true));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: labels.approve })).toBeEnabled()
    );

    fireEvent.click(screen.getByRole('button', { name: labels.decline }));
    expect(await screen.findByText(labels.busyDecline)).toBeInTheDocument();
    await act(async () => resolvers.shift()?.(true));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: labels.decline })).toBeEnabled()
    );
  });

  it.each(['fa', 'sv'] as const)('renders terminal and join-policy states in %s', (lang) => {
    const { rerender } = render(
      <EventDetailModal
        {...props({
          lang,
          event: makeEvent({
            isHost: false,
            cancelledAt: new Date().toISOString(),
            cancelledReason: null,
            spotsLeft: 5,
          }),
        })}
      />
    );
    expect(
      screen.getByText(lang === 'fa' ? 'این رویداد لغو شده است.' : 'Det här evenemanget är inställt.')
    ).toBeInTheDocument();
    expect(screen.getByText(lang === 'fa' ? 'ظرفیت: 5' : 'Platser: 5')).toBeInTheDocument();

    rerender(
      <EventDetailModal
        {...props({
          lang,
          event: makeEvent({
            isHost: false,
            startsAt: new Date(Date.now() - 7200000).toISOString(),
            endsAt: new Date(Date.now() - 3600000).toISOString(),
          }),
        })}
      />
    );
    expect(
      screen.getByText(
        lang === 'fa' ? 'این رویداد برگزار شده است.' : 'Det här evenemanget har redan ägt rum.'
      )
    ).toBeInTheDocument();

    rerender(
      <EventDetailModal
        {...props({ lang, event: makeEvent({ isHost: false, rsvpStatus: 'PENDING' }) })}
      />
    );
    expect(
      screen.getByRole('button', {
        name:
          lang === 'fa'
            ? 'درخواست شما در انتظار تأیید میزبان است — لغو درخواست'
            : 'Din begäran väntar på värden — avbryt',
      })
    ).toBeInTheDocument();

    // A declined request is terminal: the guest must not be invited to retry a
    // request the API will refuse with the same 409.
    rerender(
      <EventDetailModal
        {...props({ lang, event: makeEvent({ isHost: false, rsvpStatus: 'REJECTED' }) })}
      />
    );
    expect(
      screen.getByText(
        lang === 'fa'
          ? 'میزبان این درخواست را رد کرده است.'
          : 'Värden avslog din begäran.'
      )
    ).toBeInTheDocument();

    rerender(
      <EventDetailModal
        {...props({
          lang,
          event: makeEvent({ isHost: false, joinPolicy: 'APPROVAL' }),
        })}
      />
    );
    expect(
      screen.getByRole('button', { name: lang === 'fa' ? 'درخواست پیوستن' : 'Begär plats' })
    ).toBeInTheDocument();

    rerender(
      <EventDetailModal
        {...props({
          lang,
          event: makeEvent({ isHost: false, joinPolicy: 'INVITE_ONLY' }),
        })}
      />
    );
    expect(
      screen.getByRole('button', { name: lang === 'fa' ? 'فقط با دعوت' : 'Endast inbjudan' })
    ).toBeDisabled();

    rerender(
      <EventDetailModal
        {...props({ lang, event: makeEvent({ isHost: true, attendees: [] }) })}
      />
    );
    expect(
      screen.getByText(
        lang === 'fa'
          ? 'هنوز کسی غیر از شما نپیوسته است.'
          : 'Ingen annan har anslutit än.'
      )
    ).toBeInTheDocument();

    rerender(
      <EventDetailModal
        {...props({
          lang,
          event: makeEvent({ isHost: true, hostName: 'Host', hostDeleted: true }),
        })}
      />
    );
    expect(
      screen.getByText(lang === 'fa' ? /عضو حذف‌شده/ : /tidigare medlem/)
    ).toBeInTheDocument();
  });

  it('shows the declined request message in English', () => {
    render(
      <EventDetailModal
        {...props({ event: makeEvent({ isHost: false, rsvpStatus: 'REJECTED' }) })}
      />
    );
    expect(screen.getByText('The host declined this request.')).toBeInTheDocument();
  });

  it('labels a deleted attendee in Swedish, not in English', () => {
    render(
      <EventDetailModal
        {...props({ lang: 'sv', event: makeEvent({ isHost: true, attendees: [attendees[2]] }) })}
      />
    );
    expect(screen.getByText('tidigare medlem')).toBeInTheDocument();
    expect(screen.queryByText('Former member')).not.toBeInTheDocument();
  });

  it('pluralizes queue counts and labels invite-only events in Swedish', () => {
    const { rerender } = render(
      <EventDetailModal
        {...props({ lang: 'sv', event: makeEvent({ joinPolicy: 'INVITE_ONLY' }) })}
      />
    );
    expect(screen.getByText('Endast inbjudan')).toBeInTheDocument();

    rerender(
      <EventDetailModal
        {...props({
          lang: 'en',
          event: makeEvent({
            isHost: true,
            joinPolicy: 'APPROVAL',
            attendees: [
              ...Array.from({ length: 2 }, (_, index) => ({
                id: `pending-${index}`,
                name: `Pending ${index}`,
                age: 30,
                avatarUrl: '',
                isVerified: false,
                deleted: false,
                status: 'PENDING' as const,
              })),
              ...Array.from({ length: 2 }, (_, index) => ({
                id: `rejected-${index}`,
                name: `Rejected ${index}`,
                age: 30,
                avatarUrl: '',
                isVerified: false,
                deleted: false,
                status: 'REJECTED' as const,
              })),
            ],
          }),
        })}
      />
    );
    expect(screen.getByText('2 requests waiting')).toBeInTheDocument();
    expect(screen.getByText('2 declined requests')).toBeInTheDocument();
  });

  it('renders a live event and the Persian cancellation confirmation', () => {
    const onCancel = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { rerender } = render(
      <EventDetailModal
        {...props({
          event: makeEvent({
            isHost: false,
            startsAt: new Date(Date.now() - 3600000).toISOString(),
            endsAt: new Date(Date.now() + 3600000).toISOString(),
          }),
        })}
      />
    );
    expect(screen.getByText('Happening now')).toBeInTheDocument();

    rerender(
      <EventDetailModal
        {...props({ lang: 'fa', event: makeEvent({ isHost: true }), onCancel })}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'لغو رویداد' }));
    expect(onCancel).toHaveBeenCalledWith('e1');
  });

  it('renders Persian host-safety actions and the deleted-host label', () => {
    const onBlockHost = vi.fn();
    const onReportEvent = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(
      <EventDetailModal
        {...props({
          lang: 'fa',
          event: makeEvent({
            isHost: false,
            hostName: 'Host',
            hostId: 'host-1',
            hostDeleted: true,
          }),
          onBlockHost,
          onReportEvent,
        })}
      />
    );
    expect(screen.getByText(/عضو حذف‌شده/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'بلاک میزبان' }));
    expect(onBlockHost).toHaveBeenCalledWith('host-1', true);
    fireEvent.click(screen.getByRole('button', { name: 'گزارش رویداد' }));
    expect(onReportEvent).toHaveBeenCalledWith('e1');
  });

  it.each(['fa', 'sv'] as const)('renders the full host and guest context in %s', (lang) => {
    render(
      <EventDetailModal
        {...props({
          lang,
          event: makeEvent({
            isHost: true,
            hostName: '',
            privateVenue: 'Secret street',
            privateDetails: 'Door code',
            endsAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
            attendees: attendees.map((attendee) => ({
              ...attendee,
              context: attendee.context
                ? { ...attendee.context, sharedEvents: [], sharedEventCount: 0 }
                : undefined,
            })),
          }),
        })}
      />
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Nima')).toBeInTheDocument();
    expect(
      screen.getByText(lang === 'fa' ? 'جزئیات خصوصی' : 'Privata detaljer')
    ).toBeInTheDocument();
    expect(
      screen.getByText(lang === 'fa' ? 'زمینه تصمیم' : 'Beslutsunderlag')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: lang === 'fa' ? 'افزودن به تقویم (ICS)' : 'Lägg till i kalendern (ICS)',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: lang === 'fa' ? 'تأیید' : 'Godkänn' })
    ).toBeInTheDocument();
  });
});
