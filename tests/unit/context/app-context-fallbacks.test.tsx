import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import type { InviteItem } from '@/lib/types';
import { makeEvent, member } from '../support/harness';
import {
  app,
  notificationHandler,
  other,
  renderApp,
  resetAppContextTest,
  signIn,
} from '../support/app-context';

const pendingAttendee = {
  id: 'u2',
  name: 'Ali',
  age: 30,
  avatarUrl: '',
  isVerified: false,
  deleted: false,
  status: 'PENDING' as const,
};

describe('AppProvider fallback branches', () => {
  beforeEach(resetAppContextTest);

  it('localizes generic guest gating and a failed profile save in Swedish', async () => {
    await renderApp('/sv/events');
    app.openUserProfile(other);
    expect(
      (await screen.findAllByText('Logga in först för att fortsätta.')).length
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Stäng' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await signIn();
    vi.mocked(api.updateProfile).mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleUpdateProfile({ bio: 'Rejected' });
    });
    expect(app.currentUser.bio).toBe(member.bio);
    expect(
      (await screen.findAllByText('Det gick inte att spara profilen.')).length
    ).toBeGreaterThan(0);
  });

  it('localizes the guest host gate in Swedish', async () => {
    await renderApp('/sv/events');
    app.openCreateEvent();
    expect(
      (await screen.findAllByText('Logga in först för att skapa ett evenemang.')).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Please sign in to host an event.')).toBeNull();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('uses Swedish failure and success copy across event actions', async () => {
    const events = [makeEvent({ id: 'e1' }), makeEvent({ id: 'e2' })];
    vi.mocked(api.getEvents).mockResolvedValue(events);
    await renderApp('/sv/events');
    await signIn();

    vi.mocked(api.createEvent).mockResolvedValueOnce({});
    await act(async () => {
      expect(
        await app.handleCreateEvent({
          title: 'Misslyckas',
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        })
      ).toBe(false);
    });
    expect(
      (await screen.findAllByText('Det gick inte att skapa evenemanget. Försök igen.')).length
    ).toBeGreaterThan(0);

    vi.mocked(api.updateEvent).mockResolvedValueOnce({ success: false });
    await act(async () => {
      expect(await app.handleUpdateEvent('e1', { title: 'Nej' })).toBe(false);
    });
    expect(
      (await screen.findAllByText('Det gick inte att uppdatera evenemanget.')).length
    ).toBeGreaterThan(0);

    const prompt = vi.spyOn(window, 'prompt');
    prompt.mockReturnValueOnce('Regn');
    vi.mocked(api.cancelEvent).mockResolvedValueOnce({ success: false });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    expect(
      (await screen.findAllByText('Det gick inte att ställa in evenemanget.')).length
    ).toBeGreaterThan(0);

    prompt.mockReturnValueOnce('Regn');
    vi.mocked(api.cancelEvent).mockResolvedValueOnce({
      success: true,
      notificationWarning: true,
    });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    expect(
      (
        await screen.findAllByText(
          'Evenemanget ställdes in, men aviseringarna till gästerna kunde inte köas.'
        )
      ).length
    ).toBeGreaterThan(0);

    const host = makeEvent({
      id: 'sv-decision',
      title: 'Värdens evenemang',
      isHost: true,
      hostName: 'Sara',
      attendees: [pendingAttendee],
    });
    vi.mocked(api.getEventById).mockResolvedValueOnce(host);
    app.openEventDetail(host);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Godkänn' })).toBeInTheDocument());

    const decide = vi.mocked(api.decideAttendee);
    decide.mockResolvedValueOnce({ success: false });
    fireEvent.click(screen.getByRole('button', { name: 'Godkänn' }));
    expect(
      (await screen.findAllByText('Beslutet kunde inte sparas.')).length
    ).toBeGreaterThan(0);

    decide.mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: 'Godkänn' }));
    expect(
      (await screen.findAllByText('Gästen godkändes.')).length
    ).toBeGreaterThan(0);

    const declineHost = makeEvent({
      id: 'sv-decline',
      title: 'Värdens andra evenemang',
      isHost: true,
      hostName: 'Sara',
      attendees: [{ ...pendingAttendee, id: 'u3', name: 'Kim' }],
    });
    vi.mocked(api.getEventById).mockResolvedValueOnce(declineHost);
    app.openEventDetail(declineHost);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Avslå' })).toBeInTheDocument());

    decide.mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: 'Avslå' }));
    expect(
      (await screen.findAllByText('Begäran avslogs.')).length
    ).toBeGreaterThan(0);
  });

  it('uses English success copy for event updates and cancellations', async () => {
    await renderApp();
    await signIn();

    vi.mocked(api.updateEvent).mockResolvedValueOnce({
      success: true,
      event: makeEvent({ id: 'e1', title: 'Updated', attendeeCount: 3 }),
      notificationWarning: false,
    });
    await act(async () => {
      expect(await app.handleUpdateEvent('e1', { title: 'Updated' })).toBe(true);
    });
    expect((await screen.findAllByText('Event updated.')).length).toBeGreaterThan(0);

    vi.spyOn(window, 'prompt').mockReturnValueOnce('Rain');
    vi.mocked(api.cancelEvent).mockResolvedValueOnce({
      success: true,
      notificationWarning: false,
    });
    await act(async () => {
      await app.handleCancelEvent('e1');
    });
    expect(
      (await screen.findAllByText('Event cancelled. Attendees are being notified.')).length
    ).toBeGreaterThan(0);
  });

  it('reports an event from the authenticated detail dialog', async () => {
    await renderApp();
    await signIn();
    app.openEventDetail(app.events.find((event) => event.id === 'e1')!);
    const detail = await screen.findByRole('dialog');
    fireEvent.click(within(detail).getByRole('button', { name: 'Report event' }));
    expect(await screen.findByText('Report a violation')).toBeInTheDocument();
  });
});
