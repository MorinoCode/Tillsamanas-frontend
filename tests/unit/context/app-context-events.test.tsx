import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { makeEvent, member, renderWithApp } from '../support/harness';
import { stubAppBoundary } from '../support/boundaries';
import {
  app,
  closeDialog,
  other,
  Probe,
  renderApp,
  resetAppContextTest,
  signIn,
} from '../support/app-context';

function eventFeed() {
  const events = [makeEvent({ id: 'e1' }), makeEvent({ id: 'e2', joinPolicy: 'APPROVAL' })];
  vi.mocked(api.getEvents).mockResolvedValue(events);
  vi.mocked(api.getEventById).mockImplementation(async (id) =>
    events.find((event) => event.id === id) ?? null
  );
  return events;
}

describe('AppProvider guest and event lifecycle', () => {
  beforeEach(resetAppContextTest);

  it('gates guest actions behind auth and opens the matching dialogs', async () => {
    const events = eventFeed();
    await renderApp();

    app.openEventDetail(events[0]);
    expect(api.getEventById).not.toHaveBeenCalled();
    await closeDialog();

    app.openCreateEvent();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await closeDialog();

    app.openUserProfile(other);
    await closeDialog();
    app.openInviteToEvent(other);
    await closeDialog();
    app.openSuggestPlan(other);
    await closeDialog();
    app.openEditProfile();
    await closeDialog();

    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await closeDialog();

    app.openReport({ targetType: 'EVENT', targetId: 'e1', label: 'Poetry' });
    await closeDialog();
    expect(app.isAuthenticated).toBe(false);
  });

  it('keeps a new event when the first feed response arrives after it', async () => {
    const initial = [makeEvent({ id: 'e-old', title: 'Old event' })];
    stubAppBoundary({ auth: 'member', events: initial });
    let resolveFeed!: (events: typeof initial) => void;
    vi.mocked(api.getEvents).mockImplementation(
      () => new Promise((resolve) => {
        resolveFeed = resolve;
      })
    );
    await renderApp();
    await waitFor(() => expect(api.getEvents).toHaveBeenCalled());

    await act(async () => {
      await app.handleCreateEvent({
        title: 'Fresh event',
        city: 'Stockholm',
        venue: 'Drop Coffee',
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      });
    });
    expect(app.events.some((event) => event.title === 'Fresh event')).toBe(true);

    await act(async () => {
      resolveFeed(initial);
    });
    expect(app.events.some((event) => event.title === 'Fresh event')).toBe(true);
  });

  it('opens a chat event by id from the feed, from the API, or not at all', async () => {
    const cached = makeEvent({ id: 'e1', title: 'Cached event' });
    const fetched = makeEvent({ id: 'e9', title: 'Fetched event' });
    vi.mocked(api.getEvents).mockResolvedValue([cached]);
    vi.mocked(api.getEventById).mockImplementation(async (id) =>
      id === 'e9' ? fetched : id === 'e1' ? cached : null
    );
    await renderApp();

    // A guest can read the cached card, but no private detail is requested.
    app.openEventById('e1');
    expect(await screen.findByRole('dialog', { name: 'Cached event' })).toBeInTheDocument();
    expect(api.getEventById).not.toHaveBeenCalled();
    await closeDialog();

    await signIn();
    app.openEventById('e1');
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith('e1'));
    await closeDialog();

    // A thread can point at an event that has left the feed.
    app.openEventById('e9');
    expect(await screen.findByRole('dialog', { name: 'Fetched event' })).toBeInTheDocument();
    await closeDialog();

    const calls = vi.mocked(api.getEventById).mock.calls.length;
    await act(async () => {
      app.openEventById('missing');
    });
    expect(vi.mocked(api.getEventById).mock.calls.length).toBe(calls + 1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.getAllByText('Could not open the event. Please try again.').length
    ).toBeGreaterThan(0);
  });

  it('does not let a late chat event fetch replace the event opened after it', async () => {
    const first = makeEvent({ id: 'e1', title: 'First event' });
    const late = makeEvent({ id: 'e9', title: 'Late event' });
    vi.mocked(api.getEvents).mockResolvedValue([first]);
    let resolveLate!: (event: typeof late) => void;
    vi.mocked(api.getEventById).mockImplementation((id) => {
      if (id === 'e9') {
        return new Promise((resolve) => {
          resolveLate = resolve;
        });
      }
      return Promise.resolve(null);
    });
    await renderApp();
    await signIn();

    app.openEventById('e9');
    app.openEventById('e1');
    expect(await screen.findByRole('dialog', { name: 'First event' })).toBeInTheDocument();

    await act(async () => {
      resolveLate(late);
    });
    expect(screen.getByRole('dialog', { name: 'First event' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Late event' })).toBeNull();
  });

  it('does not let a late detail refresh reopen a closed dialog or replace another event', async () => {
    const first = makeEvent({ id: 'e1', title: 'First event' });
    const second = makeEvent({ id: 'e2', title: 'Second event' });
    const third = makeEvent({ id: 'e3', title: 'Third event' });
    vi.mocked(api.getEvents).mockResolvedValue([first, second, third]);
    const pending = new Map<string, (event: typeof first) => void>();
    vi.mocked(api.getEventById).mockImplementation(
      (id) => new Promise((resolve) => pending.set(id, resolve))
    );

    await renderApp();
    await signIn();

    app.openEventDetail(first);
    expect(await screen.findByRole('dialog', { name: 'First event' })).toBeInTheDocument();
    await closeDialog();
    await act(async () => {
      pending.get('e1')?.(first);
      await Promise.resolve();
    });
    expect(screen.queryByRole('dialog')).toBeNull();

    // A slow refresh for the previous event must not replace the open one.
    app.openEventDetail(second);
    expect(await screen.findByRole('dialog', { name: 'Second event' })).toBeInTheDocument();
    app.openEventDetail(third);
    expect(await screen.findByRole('dialog', { name: 'Third event' })).toBeInTheDocument();
    await act(async () => {
      pending.get('e2')?.(second);
      await Promise.resolve();
    });
    expect(screen.getByRole('dialog', { name: 'Third event' })).toBeInTheDocument();
    await act(async () => {
      pending.get('e3')?.(third);
      await Promise.resolve();
    });
    expect(screen.getByRole('dialog', { name: 'Third event' })).toBeInTheDocument();
  });

  it('does not let a late host decision replace the event opened after it', async () => {
    const first = makeEvent({
      id: 'host-a',
      title: 'Host A',
      isHost: true,
      hostName: 'Host A',
      attendees: [
        {
          id: 'u2',
          name: 'Ali',
          age: 30,
          avatarUrl: '',
          isVerified: false,
          deleted: false,
          status: 'PENDING',
        },
      ],
    });
    const second = makeEvent({
      id: 'host-b',
      title: 'Host B',
      isHost: true,
      hostName: 'Host B',
      attendeeCount: 0,
      attendees: [],
    });
    vi.mocked(api.getEvents).mockResolvedValue([first, second]);
    vi.mocked(api.getEventById).mockImplementation(async (id) =>
      id === 'host-a' ? first : id === 'host-b' ? second : null
    );
    let resolveDecision!: (value: Awaited<ReturnType<typeof api.decideAttendee>>) => void;
    vi.mocked(api.decideAttendee).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDecision = resolve;
        })
    );

    await renderApp();
    await signIn();
    app.openEventDetail(first);
    expect(await screen.findByRole('dialog', { name: 'Host A' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('button', { name: 'Approving…' })).toBeInTheDocument();

    // The host leaves A and opens B before the decision response arrives.
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    app.openEventDetail(second);
    expect(await screen.findByRole('dialog', { name: 'Host B' })).toBeInTheDocument();

    await act(async () => {
      resolveDecision({ success: true });
      await Promise.resolve();
    });
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith('host-a'));
    expect(screen.getByRole('dialog', { name: 'Host B' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Host A' })).toBeNull();
    // A partial merge of the late Host A response must not leak into Host B.
    expect(screen.getByText('Nobody else has joined yet.')).toBeInTheDocument();
    expect(screen.queryByText('1 request waiting')).not.toBeInTheDocument();
    expect(screen.queryByText('Approved guests')).not.toBeInTheDocument();
    const openB = app.events.find((event) => event.id === 'host-b');
    expect(openB?.attendeeCount).toBe(0);
    expect(openB?.attendees).toEqual([]);
  });

  it('asks a signed-out Persian guest to sign in before hosting', async () => {
    eventFeed();
    await renderApp('/events');

    // A guest is sent to sign in instead of getting an event form they cannot
    // submit; the Persian run covers that copy branch.
    app.openCreateEvent();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(app.isAuthenticated).toBe(false);
  });

  it('runs authenticated RSVP, event CRUD and rollback paths', async () => {
    const events = eventFeed();
    await renderApp();
    await signIn();
    expect(app.events).toHaveLength(2);
    // Nearby is lazy-loaded only when the member visits /nearby.
    expect(app.nearbyUsers).toHaveLength(0);
    await act(async () => {
      await app.ensureNearbyLoaded();
    });
    expect(app.nearbyUsers).toHaveLength(1);

    app.openEventDetail(events[0]);
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith('e1'));

    const rsvp = vi.mocked(api.toggleRsvp);
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect(rsvp).toHaveBeenCalledWith('e1');
    expect(app.events.find((event) => event.id === 'e1')?.isGoing).toBe(true);
    expect(app.events.find((event) => event.id === 'e1')?.attendeeCount).toBe(4);

    rsvp.mockResolvedValueOnce({
      success: true,
      isGoing: false,
      attendeeCount: 3,
      status: 'PENDING',
    });
    await act(async () => {
      await app.handleToggleRsvp('e2');
    });
    expect(app.events.find((event) => event.id === 'e2')?.rsvpStatus).toBe('PENDING');

    rsvp.mockResolvedValueOnce({ success: false, code: 'EVENT_FULL' });
    await act(async () => {
      await app.handleToggleRsvp('e2');
    });
    rsvp.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleToggleRsvp('e2');
    });

    rsvp.mockResolvedValueOnce({ success: false, code: 'EVENT_FULL' });
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect(app.events.find((event) => event.id === 'e1')?.attendeeCount).toBe(4);

    rsvp.mockResolvedValueOnce({ success: true, status: 'APPROVED', attendeeCount: 8 });
    await act(async () => {
      await app.handleToggleRsvp('missing-event');
    });
    expect(rsvp).toHaveBeenCalledWith('missing-event');

    const create = vi.mocked(api.createEvent);
    let created = false;
    await act(async () => {
      created = await app.handleCreateEvent({
        title: 'New gathering',
        category: 'CULTURE',
        city: 'Stockholm',
        venue: 'Park',
        publicArea: 'Park',
        privateVenue: 'Gate',
        privateDetails: 'Code',
        joinPolicy: 'OPEN',
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        endsAt: null,
        priceSEK: 0,
        isFree: true,
        imageUrl: '/img.png',
        spotsLeft: 4,
        description: 'Hello',
      });
    });
    expect(created).toBe(true);
    expect(create).toHaveBeenCalled();
    expect(app.events.some((event) => event.id === 'created-1')).toBe(true);

    create.mockResolvedValueOnce({ code: 'HOST_VERIFICATION_REQUIRED' });
    await act(async () => {
      created = await app.handleCreateEvent({
        title: 'Needs verification',
        startsAt: new Date(Date.now() + 1000).toISOString(),
      });
    });
    expect(created).toBe(false);
    expect(app.events.some((event) => event.title === 'Needs verification')).toBe(false);

    const update = vi.mocked(api.updateEvent);
    update.mockResolvedValueOnce({
      success: true,
      event: makeEvent({ id: 'e1', title: 'Renamed', attendeeCount: 7 }),
      notificationWarning: true,
    });
    let updated = false;
    await act(async () => {
      updated = await app.handleUpdateEvent('e1', {
        title: 'Renamed',
        category: 'CULTURE',
        city: 'Stockholm',
        venue: 'Park',
        publicArea: 'Park',
        privateVenue: null,
        privateDetails: null,
        joinPolicy: 'OPEN',
        startsAt: new Date().toISOString(),
        endsAt: null,
        priceSEK: 10,
        imageUrl: '/x.png',
        description: 'Updated',
        spotsLeft: 2,
      });
    });
    expect(updated).toBe(true);
    expect(app.events.find((event) => event.id === 'e1')?.title).toBe('Renamed');

    update.mockResolvedValueOnce({ success: false, message: 'Nope' });
    await act(async () => {
      updated = await app.handleUpdateEvent('e1', { title: 'No' });
    });
    expect(updated).toBe(false);
    expect(app.events.find((event) => event.id === 'e1')?.title).toBe('Renamed');

    const prompt = vi.spyOn(window, 'prompt').mockReturnValueOnce(null);
    const cancel = vi.mocked(api.cancelEvent);
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    expect(prompt).toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();

    prompt.mockReturnValueOnce('Rain');
    cancel.mockResolvedValueOnce({ success: false, message: 'Cannot' });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    expect(cancel).toHaveBeenCalledWith('e1', 'Rain');
    expect(app.events.find((event) => event.id === 'e1')?.cancelledAt).toBeUndefined();

    prompt.mockReturnValueOnce('  Rain  ');
    cancel.mockResolvedValueOnce({ success: true, notificationWarning: true });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    expect(app.events.find((event) => event.id === 'e1')?.cancelledReason).toBe('Rain');
  });

  it('approves and declines attendees and refreshes the host event', async () => {
    await renderApp();
    await signIn();
    const hostEvent = makeEvent({
      id: 'host-e',
      isHost: true,
      attendeeCount: 6,
      attendees: [
        {
          id: 'u2',
          name: 'Ali',
          age: 30,
          avatarUrl: '',
          isVerified: false,
          deleted: false,
          status: 'PENDING',
        },
      ],
    });
    const decide = vi.mocked(api.decideAttendee);
    vi.mocked(api.getEventById).mockResolvedValueOnce(hostEvent);
    app.openEventDetail(hostEvent);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ali/ }));
    const profile = await screen.findByRole('dialog', { name: 'Ali' });
    fireEvent.click(within(profile).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1));
    decide.mockResolvedValueOnce({ success: false, message: 'No' });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(decide).toHaveBeenCalledWith('host-e', 'u2', true, undefined));

    decide.mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEventById).mockResolvedValueOnce(
      makeEvent({ id: 'host-e', attendeeCount: 9, isHost: true })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith('host-e'));

    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    app.openEventDetail(hostEvent);
    await screen.findByRole('dialog');
    decide.mockResolvedValueOnce({ success: true });
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    await waitFor(() => expect(decide).toHaveBeenLastCalledWith('host-e', 'u2', false, undefined));
  });

  it('localizes RSVP feedback and keeps the selected event in sync in Swedish', async () => {
    const events = eventFeed();
    await renderApp('/sv/events');
    await signIn();
    app.openEventDetail(events[1]);
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith('e2'));

    const rsvp = vi.mocked(api.toggleRsvp);
    rsvp.mockResolvedValueOnce({ success: false, code: 'EVENT_FULL' });
    await act(async () => {
      await app.handleToggleRsvp('e2');
    });
    expect((await screen.findAllByText('Evenemanget är fullt.')).length).toBeGreaterThan(0);

    rsvp.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleToggleRsvp('e2');
    });
    expect(
      (await screen.findAllByText('Begäran kunde inte skickas.')).length
    ).toBeGreaterThan(0);

    rsvp.mockResolvedValueOnce({ success: true, status: 'PENDING', isGoing: true });
    await act(async () => {
      await app.handleToggleRsvp('e2');
    });
    expect(
      (await screen.findAllByText('Din begäran har skickats till värden.')).length
    ).toBeGreaterThan(0);
    expect(app.events.find((event) => event.id === 'e2')?.rsvpStatus).toBe('PENDING');
    expect(
      screen.getByRole('button', { name: /Din begäran väntar på värden/ })
    ).toBeInTheDocument();

    rsvp.mockResolvedValueOnce({ success: true, isGoing: false, attendeeCount: 10 });
    await act(async () => {
      await app.handleToggleRsvp('e2');
    });
    expect((await screen.findAllByText('Din begäran är avbruten.')).length).toBeGreaterThan(0);
    expect(app.events.find((event) => event.id === 'e2')?.attendeeCount).toBe(10);
    expect(screen.getByRole('button', { name: 'Begär plats' })).toBeInTheDocument();
  });

  it('localizes sparse failure fallbacks across event and safety actions', async () => {
    const events = eventFeed();
    await renderApp('/fa/events');
    await signIn();
    const toast = async (copy: string) =>
      expect((await screen.findAllByText(copy)).length).toBeGreaterThan(0);

    vi.mocked(api.updateEvent).mockResolvedValueOnce({ success: false });
    await act(async () => {
      expect(await app.handleUpdateEvent('e1', { title: 'Nope' })).toBe(false);
    });
    await toast('ویرایش رویداد ناموفق بود.');

    vi.mocked(api.updateEvent).mockResolvedValueOnce({
      success: true,
      event: makeEvent({ id: 'e1', title: 'Renamed', attendeeCount: 4 }),
      notificationWarning: false,
    });
    await act(async () => {
      expect(await app.handleUpdateEvent('e1', { title: 'Renamed' })).toBe(true);
    });
    await toast('رویداد به‌روزرسانی شد.');

    const prompt = vi.spyOn(window, 'prompt');
    prompt.mockReturnValueOnce('Rain');
    vi.mocked(api.cancelEvent).mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    await toast('لغو رویداد ناموفق بود.');

    prompt.mockReturnValueOnce('  Rain  ');
    vi.mocked(api.cancelEvent).mockResolvedValueOnce({
      success: true,
      notificationWarning: false,
    });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    await toast('رویداد لغو شد و به مهمان‌ها اطلاع داده می‌شود.');

    vi.mocked(api.blockUser).mockResolvedValueOnce(false);
    await act(async () => {
      await app.handleBlockUser(other.id, true);
    });
    await toast('تغییر وضعیت بلاک ناموفق بود.');

    app.openUserProfile(other);
    await act(async () => {
      await app.handleBlockUser(other.id, true);
    });
    await toast('این کاربر بلاک شد.');
    await act(async () => {
      await app.handleBlockUser(other.id, false);
    });
    await toast('بلاک برداشته شد.');

    vi.mocked(api.report).mockResolvedValueOnce({ success: false });
    await act(async () => {
      expect(
        await app.handleReport({
          targetType: 'PROFILE',
          targetId: other.id,
          reason: 'SPAM',
        })
      ).toBe(false);
    });
    await toast('ثبت گزارش ناموفق بود.');
  });

  it('uses Swedish host cancellation feedback', async () => {
    await renderApp('/sv/events');
    await signIn();
    const hostEvent = makeEvent({ id: 'sv-host', isHost: true });
    vi.mocked(api.getEventById).mockResolvedValueOnce(hostEvent);
    app.openEventDetail(hostEvent);
    await screen.findByRole('dialog');

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue('  Regn  ');
    vi.mocked(api.cancelEvent).mockResolvedValueOnce({
      success: true,
      notificationWarning: false,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ställ in' }));
    expect(
      (await screen.findAllByText('Evenemanget ställdes in. Gästerna meddelas.')).length
    ).toBeGreaterThan(0);
    expect(prompt).toHaveBeenCalledWith(
      expect.stringContaining('Anledning till att evenemanget ställs in')
    );
    expect(api.cancelEvent).toHaveBeenCalledWith('sv-host', 'Regn');

    prompt.mockReturnValueOnce('   ');
    vi.mocked(api.cancelEvent).mockResolvedValueOnce({
      success: true,
      notificationWarning: false,
    });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    expect(api.cancelEvent).toHaveBeenLastCalledWith('e1', undefined);
    expect(app.events.find((event) => event.id === 'e1')?.cancelledReason).toBeUndefined();

    vi.mocked(api.updateEvent).mockResolvedValueOnce({
      success: true,
      event: makeEvent({ id: 'e1', title: 'Uppdaterad', attendeeCount: 3 }),
      notificationWarning: true,
    });
    await act(async () => {
      await app.handleUpdateEvent('e1', { title: 'Uppdaterad' });
    });
    expect(
      (await screen.findAllByText('Evenemanget sparades, men aviseringarna till gästerna kunde inte köas.')).length
    ).toBeGreaterThan(0);

    vi.mocked(api.updateEvent).mockResolvedValueOnce({
      success: true,
      event: makeEvent({ id: 'e1', title: 'Klar', attendeeCount: 3 }),
      notificationWarning: false,
    });
    await act(async () => {
      await app.handleUpdateEvent('e1', { title: 'Klar' });
    });
    expect((await screen.findAllByText('Evenemanget uppdaterades.')).length).toBeGreaterThan(0);
  });

  it('falls back to localized decision feedback when the server omits data', async () => {
    await renderApp('/fa/events');
    await signIn();
    const hostEvent = makeEvent({
      id: 'host-fa',
      isHost: true,
      attendeeCount: 2,
      attendees: [
        {
          id: 'u2',
          name: 'Ali',
          age: 30,
          avatarUrl: '',
          isVerified: false,
          deleted: false,
          status: 'PENDING',
        },
      ],
    });
    vi.mocked(api.getEventById).mockResolvedValueOnce(hostEvent);
    app.openEventDetail(hostEvent);
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith('host-fa'));

    vi.mocked(api.decideAttendee).mockResolvedValueOnce({ success: false });
    fireEvent.click(screen.getByRole('button', { name: 'تأیید' }));
    expect(
      (await screen.findAllByText('تصمیم ثبت نشد.')).length
    ).toBeGreaterThan(0);

    vi.mocked(api.decideAttendee).mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: 'تأیید' }));
    expect(
      (await screen.findAllByText('مهمان تأیید شد.')).length
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'تأیید' })).not.toBeInTheDocument();

    const declineEvent = {
      ...hostEvent,
      id: 'host-fa-decline',
      attendees: [{ ...hostEvent.attendees![0], id: 'u3', name: 'Sara' }],
    };
    app.openEventDetail(declineEvent);
    await waitFor(() => expect(screen.getByRole('button', { name: 'رد' })).toBeInTheDocument());
    vi.mocked(api.decideAttendee).mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: 'رد' }));
    expect(
      (await screen.findAllByText('درخواست رد شد.')).length
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'رد' })).not.toBeInTheDocument();
  });

  it('localizes Persian event warnings and blank cancellation reasons', async () => {
    await renderApp('/fa/events');
    await signIn();

    vi.mocked(api.updateEvent).mockResolvedValueOnce({
      success: true,
      event: makeEvent({ id: 'e1', title: 'به‌روز', attendeeCount: 3 }),
      notificationWarning: true,
    });
    await act(async () => {
      await app.handleUpdateEvent('e1', { title: 'به‌روز' });
    });
    expect(
      (await screen.findAllByText('رویداد ذخیره شد، ولی اطلاع‌رسانی به مهمان‌ها در صف قرار نگرفت.')).length
    ).toBeGreaterThan(0);

    const prompt = vi.spyOn(window, 'prompt').mockReturnValue('   ');
    vi.mocked(api.cancelEvent).mockResolvedValueOnce({
      success: true,
      notificationWarning: true,
    });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    expect(prompt).toHaveBeenCalledWith(expect.stringContaining('دلیل لغو'));
    expect(api.cancelEvent).toHaveBeenLastCalledWith('e1', undefined);
    expect(
      (await screen.findAllByText('رویداد لغو شد، ولی اطلاع‌رسانی به مهمان‌ها در صف قرار نگرفت.')).length
    ).toBeGreaterThan(0);

    vi.mocked(api.createEvent).mockResolvedValueOnce({});
    await act(async () => {
      expect(
        await app.handleCreateEvent({
          title: 'بدون پاسخ',
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        })
      ).toBe(false);
    });
    expect(
      (await screen.findAllByText('ثبت رویداد ناموفق بود. دوباره تلاش کنید.')).length
    ).toBeGreaterThan(0);
  });

  it('keeps existing state when the authenticated boot loaders return null', async () => {
    vi.mocked(api.initAuth).mockResolvedValue({ token: 'token', user: member });
    vi.mocked(api.getEvents).mockResolvedValue(null);
    vi.mocked(api.getNearbyUsers).mockResolvedValue(null);
    vi.mocked(api.getInvites).mockResolvedValue(null);
    vi.mocked(api.getConversations).mockResolvedValue(null);
    vi.mocked(api.getNotifications).mockResolvedValue(null);
    await renderApp();
    expect(app.isAuthenticated).toBe(true);
    expect(app.events).toEqual([]);
    expect(app.nearbyUsers).toEqual([]);
    expect(app.conversations).toEqual([]);
  });

  it('keeps an empty guest feed when neither a live feed nor a seed exists', async () => {
    vi.mocked(api.getEvents).mockResolvedValue(null);
    await renderApp();
    expect(app.events).toEqual([]);
    expect(app.isAuthenticated).toBe(false);
  });

  it('keeps the server event seed when the guest live feed returns null', async () => {
    const seeded = makeEvent({ title: 'Server seed' });
    vi.mocked(api.getEvents).mockResolvedValue(null);
    const view = await renderWithApp(<Probe />, { pathname: '/en/events', initialEvents: [seeded] });
    await waitFor(() => expect(app.isAuthLoading).toBe(false));
    expect(app.events).toEqual([seeded]);
    view.unmount();
  });

  it('updates an open detail dialog when an uncached RSVP succeeds', async () => {
    eventFeed();
    await renderApp();
    await signIn();

    const uncached = makeEvent({ id: 'e9', title: 'Uncached event', attendeeCount: 2 });
    vi.mocked(api.getEventById).mockResolvedValueOnce(uncached);
    app.openEventDetail(uncached);
    expect(await screen.findByRole('dialog', { name: 'Uncached event' })).toBeInTheDocument();

    vi.mocked(api.toggleRsvp).mockResolvedValueOnce({
      success: true,
      isGoing: true,
      status: 'APPROVED',
      attendeeCount: 5,
    });
    await act(async () => {
      await app.handleToggleRsvp('e9');
    });
    expect(screen.getByText('5 attending')).toBeInTheDocument();

    vi.mocked(api.toggleRsvp).mockResolvedValueOnce({ success: true, isGoing: false });
    await act(async () => {
      await app.handleToggleRsvp('e9');
    });
    expect(screen.getByText('5 attending')).toBeInTheDocument();
  });

  it('shows the API refusal reason for an RSVP', async () => {
    eventFeed();
    await renderApp();
    await signIn();
    const rsvp = vi.mocked(api.toggleRsvp);

    rsvp.mockResolvedValueOnce({
      success: false,
      code: 'EVENT_INVITE_ONLY',
      message: 'This event is invitation only',
    });
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect((await screen.findAllByText('This event is invitation only.')).length).toBeGreaterThan(
      0
    );

    rsvp.mockResolvedValueOnce({
      success: false,
      code: 'EVENT_ENDED',
      message: 'This event has already ended',
    });
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect((await screen.findAllByText('This event has already ended.')).length).toBeGreaterThan(
      0
    );

    rsvp.mockResolvedValueOnce({
      success: false,
      code: 'RSVP_HOST_DECLINED',
      message: 'This request was declined by the host',
    });
    await act(async () => {
      await app.handleToggleRsvp('e2');
    });
    expect((await screen.findAllByText('The host declined your request.')).length).toBeGreaterThan(
      0
    );
  });

  it('handles uncached RSVP targets and sparse success payloads', async () => {
    const events = eventFeed();
    await renderApp();
    await signIn();
    const rsvp = vi.mocked(api.toggleRsvp);
    const toast = async (copy: string) =>
      expect((await screen.findAllByText(copy)).length).toBeGreaterThan(0);

    rsvp.mockResolvedValueOnce({ success: false, code: 'EVENT_FULL' });
    await act(async () => {
      await app.handleToggleRsvp('missing-event');
    });
    await toast('This event is full.');

    rsvp.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleToggleRsvp('missing-event');
    });
    await toast('Could not update your RSVP.');

    vi.mocked(api.getEventById).mockResolvedValueOnce(events[0]);
    app.openEventDetail(events[0]);
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith('e1'));

    rsvp.mockResolvedValueOnce({ success: true, status: 'PENDING' });
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect(app.events.find((event) => event.id === 'e1')?.rsvpStatus).toBe('PENDING');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    rsvp.mockResolvedValueOnce({ success: true, status: 'APPROVED', attendeeCount: 6 });
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect(app.events.find((event) => event.id === 'e1')?.attendeeCount).toBe(6);
    expect(app.events.find((event) => event.id === 'e1')?.isGoing).toBe(false);

    rsvp.mockResolvedValueOnce({ success: true, status: 'APPROVED', isGoing: true });
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect(app.events.find((event) => event.id === 'e1')?.isGoing).toBe(true);
    expect(app.events.find((event) => event.id === 'e1')?.attendeeCount).toBeGreaterThanOrEqual(6);

    rsvp.mockResolvedValueOnce({ success: true, attendeeCount: 99 });
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect(app.events.find((event) => event.id === 'e1')?.isGoing).toBe(false);
    expect(app.events.find((event) => event.id === 'e1')?.rsvpStatus).toBeNull();
    expect(app.events.find((event) => event.id === 'e1')?.attendeeCount).toBe(99);

    rsvp.mockResolvedValueOnce({
      success: true,
      isGoing: null,
      attendeeCount: 101,
      status: null,
    } as never);
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect(app.events.find((event) => event.id === 'e1')?.isGoing).toBe(true);
    expect(app.events.find((event) => event.id === 'e1')?.rsvpStatus).toBeNull();
    expect(app.events.find((event) => event.id === 'e1')?.attendeeCount).toBe(101);
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Going/ })
    ).toBeInTheDocument();

    vi.mocked(api.getEventById).mockResolvedValueOnce(events[1]);
    app.openEventDetail(events[1]);
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith('e2'));
    rsvp.mockResolvedValueOnce({ success: true, isGoing: true, attendeeCount: 7 });
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    expect(app.events.find((event) => event.id === 'e1')?.attendeeCount).toBe(7);
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Request to join' })
    ).toBeInTheDocument();

    rsvp.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleToggleRsvp('e1');
    });
    await toast('Could not update your RSVP.');
  });

  it('offers the exclusive category in the create dialog only to official accounts', async () => {
    await renderApp();
    await signIn();

    app.openCreateEvent();
    const regularDialog = await screen.findByRole('dialog');
    const regularSelect = within(regularDialog).getByLabelText('Category') as HTMLSelectElement;
    expect(Array.from(regularSelect.options).map((option) => option.value)).not.toContain(
      'EXCLUSIVE'
    );
    await closeDialog();

    await act(async () => {
      await app.handleAuthSuccess({ ...member, canHostExclusive: true }, 'token-2');
    });
    app.openCreateEvent();
    const officialDialog = await screen.findByRole('dialog');
    const officialSelect = within(officialDialog).getByLabelText('Category') as HTMLSelectElement;
    expect(Array.from(officialSelect.options).map((option) => option.value)[0]).toBe('EXCLUSIVE');
    expect(officialSelect.options[0].textContent).toBe('Tillsamanas Exclusive');
  });

  it('reports sparse event, decision and block failures', async () => {
    const events = eventFeed();
    await renderApp();
    await signIn();
    const toast = async (copy: string) =>
      expect((await screen.findAllByText(copy)).length).toBeGreaterThan(0);

    vi.mocked(api.createEvent).mockResolvedValueOnce({ error: 'Upload failed' });
    await act(async () => {
      expect(
        await app.handleCreateEvent({
          title: 'Rejected upload',
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        })
      ).toBe(false);
    });
    await toast('Upload failed');

    vi.mocked(api.createEvent).mockResolvedValueOnce({});
    await act(async () => {
      expect(
        await app.handleCreateEvent({
          title: 'No server detail',
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        })
      ).toBe(false);
    });
    await toast('Could not create the event. Please try again.');

    vi.mocked(api.createEvent).mockResolvedValueOnce({
      error: 'Reserved category',
      code: 'EXCLUSIVE_CATEGORY_RESERVED',
    });
    await act(async () => {
      expect(
        await app.handleCreateEvent({
          title: 'Not a platform event',
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        })
      ).toBe(false);
    });
    await toast('The Tillsamanas Exclusive category is only for Tillsamanas events.');

    vi.mocked(api.createEvent).mockResolvedValueOnce({});
    const minimal = await app.handleCreateEvent({
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(minimal).toBe(false);

    const update = vi.mocked(api.updateEvent);
    update.mockResolvedValueOnce({ success: false });
    await act(async () => {
      expect(await app.handleUpdateEvent('e1', { category: 'MUSIC' })).toBe(false);
    });
    expect(update).toHaveBeenLastCalledWith('e1', { category: 'MUSIC' });
    await toast('Could not update the event.');

    update.mockResolvedValueOnce({
      success: false,
      message: 'Reserved category',
      code: 'EXCLUSIVE_CATEGORY_RESERVED',
    });
    await act(async () => {
      expect(await app.handleUpdateEvent('e1', { category: 'EXCLUSIVE' })).toBe(false);
    });
    await toast('The Tillsamanas Exclusive category is only for Tillsamanas events.');

    update.mockResolvedValueOnce({ success: false, message: 'Denied' });
    await act(async () => {
      expect(await app.handleUpdateEvent('e1', { category: 'MUSIC' })).toBe(false);
    });
    await toast('Denied');

    const prompt = vi.spyOn(window, 'prompt').mockReturnValue('Rain');
    const cancel = vi.mocked(api.cancelEvent);
    cancel.mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    await toast('Could not cancel the event.');

    prompt.mockReturnValueOnce('Rain');
    cancel.mockResolvedValueOnce({ success: false, message: 'Denied' });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    await toast('Denied');

    vi.mocked(api.unblockUser).mockResolvedValueOnce(false);
    await act(async () => {
      await app.handleBlockUser(other.id, false);
    });
    await toast('Could not update the block.');

    vi.mocked(api.unblockUser).mockResolvedValueOnce(true);
    await act(async () => {
      await app.handleBlockUser(other.id, false);
    });

    const host = makeEvent({
      id: 'host-decision',
      isHost: true,
      attendees: [
        {
          id: 'u2',
          name: 'Ali',
          age: 30,
          avatarUrl: '',
          isVerified: false,
          deleted: false,
          status: 'PENDING',
        },
      ],
    });
    vi.mocked(api.getEventById).mockResolvedValueOnce(host);
    app.openEventDetail(host);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument());
    vi.mocked(api.decideAttendee).mockResolvedValueOnce({ success: false });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await toast('Could not save the decision.');
    vi.mocked(api.decideAttendee).mockResolvedValueOnce({
      success: false,
      message: 'Denied',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await toast('Denied');

    expect(events).toHaveLength(2);
  });

  it('updates the cached host row and attendee statuses after a sparse refresh', async () => {
    const attendee = {
      id: 'u2',
      name: 'Ali',
      age: 30,
      avatarUrl: '',
      isVerified: false,
      deleted: false,
      status: 'PENDING' as const,
    };
    const otherAttendee = { ...attendee, id: 'u3', name: 'Sara', status: 'PENDING' as const };
    const host = makeEvent({
      id: 'host-sync',
      isHost: true,
      attendeeCount: 2,
      attendees: [attendee, otherAttendee],
    });
    vi.mocked(api.getEvents).mockResolvedValue([host]);
    await renderApp();
    await signIn();
    vi.mocked(api.getEventById).mockResolvedValueOnce(host);
    app.openEventDetail(host);
    await waitFor(() => expect(api.getEventById).toHaveBeenCalledWith('host-sync'));

    vi.mocked(api.decideAttendee).mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' })[0]);
    await waitFor(() =>
      expect(
        within(screen.getByRole('dialog')).queryByRole('button', { name: 'Approve' })
      ).toBeInTheDocument()
    );

    const refreshed = makeEvent({ id: 'host-sync', isHost: true, attendeeCount: 9 });
    vi.mocked(api.decideAttendee).mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEventById).mockResolvedValueOnce(refreshed);
    fireEvent.click(screen.getAllByRole('button', { name: 'Approve' })[0]);
    await waitFor(() =>
      expect(app.events.find((event) => event.id === 'host-sync')?.attendeeCount).toBe(9)
    );
  });

  it('keeps a closed decision dialog closed when the pending decision returns without a detail', async () => {
    const attendee = {
      id: 'u2',
      name: 'Ali',
      age: 30,
      avatarUrl: '',
      isVerified: false,
      deleted: false,
      status: 'PENDING' as const,
    };
    const host = makeEvent({
      id: 'host-close',
      isHost: true,
      attendeeCount: 1,
      attendees: [attendee],
    });
    vi.mocked(api.getEvents).mockResolvedValue([host]);
    await renderApp();
    await signIn();
    vi.mocked(api.getEventById).mockResolvedValueOnce(host);
    app.openEventDetail(host);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument());

    let resolveDecision: ((value: { success: boolean }) => void) | undefined;
    vi.mocked(api.decideAttendee).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveDecision = resolve;
      })
    );
    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approving…' })).toBeDisabled());
    await closeDialog();

    await act(async () => {
      resolveDecision?.({ success: true });
    });
    expect((await screen.findAllByText('Guest approved.')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('removes a blocked guest from an open host event and leaves an event without attendees open', async () => {
    const attendee = {
      id: 'u2',
      name: 'Ali',
      age: 30,
      avatarUrl: '',
      isVerified: false,
      deleted: false,
      status: 'APPROVED' as const,
    };
    const host = makeEvent({
      id: 'host-blocked-guest',
      title: 'Host guest block',
      isHost: true,
      hostId: member.id,
      attendeeCount: 1,
      attendees: [attendee],
    });
    vi.mocked(api.getEvents).mockResolvedValue([host]);
    await renderApp();
    await signIn();
    vi.mocked(api.getEventById).mockResolvedValueOnce(host);
    app.openEventDetail(host);
    await waitFor(() => expect(screen.getByRole('button', { name: /^Ali/ })).toBeInTheDocument());

    await act(async () => {
      await app.handleBlockUser('u2', true);
    });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Ali/ })).not.toBeInTheDocument()
    );
    await closeDialog();

    // A guest event without an attendee list must stay open after an unrelated
    // block, not be replaced by an empty object or closed.
    const guestEvent = makeEvent({
      id: 'guest-open',
      title: 'Guest event',
      hostId: 'u9',
      isHost: false,
    });
    vi.mocked(api.getEventById).mockResolvedValueOnce(guestEvent);
    app.openEventDetail(guestEvent);
    await screen.findByRole('dialog', { name: 'Guest event' });
    await act(async () => {
      await app.handleBlockUser('u8', true);
    });
    expect(screen.getByRole('dialog', { name: 'Guest event' })).toBeInTheDocument();
  });
});
