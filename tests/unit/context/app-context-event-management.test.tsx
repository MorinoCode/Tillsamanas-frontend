import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { makeEvent, member } from '../support/harness';
import { app, renderApp, resetAppContextTest, signIn } from '../support/app-context';
import type { EventAttendee, EventItem } from '@/lib/types';

const guest: EventAttendee = {
  id: 'u2',
  name: 'Ali',
  age: 30,
  avatarUrl: '/avatar.png',
  isVerified: true,
  deleted: false,
  status: 'APPROVED',
};

async function openHosted(event: EventItem) {
  vi.mocked(api.getEvents).mockResolvedValue([event]);
  vi.mocked(api.getEventById).mockResolvedValue(event);
  await renderApp();
  await signIn();
  act(() => app.openEventDetail(event));
  return screen.findByRole('dialog', {}, { timeout: 4000 });
}

const hosted = (attendees: EventAttendee[]) =>
  makeEvent({ id: 'h1', isHost: true, hostId: member.id, isGoing: true, attendees });

describe('host event management', () => {
  beforeEach(resetAppContextTest);

  it('removes a guest with a reason and keeps the row in step when the re-read fails', async () => {
    const dialog = await openHosted(hosted([guest]));
    const remove = vi.spyOn(api, 'removeAttendee').mockResolvedValueOnce({ success: false });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove guest — Ali' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove guest — Ali' }));
    fireEvent.change(within(dialog).getByRole('textbox', { name: /^Reason .* Ali/ }), {
      target: { value: ' Full ' },
    });
    const confirm = () => within(dialog).getByRole('button', { name: 'Remove from event' });
    await act(async () => fireEvent.click(confirm()));
    expect((await screen.findAllByText('Could not remove the guest.')).length).toBeGreaterThan(0);

    remove.mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEventById).mockResolvedValueOnce(null);
    await act(async () => fireEvent.click(confirm()));
    expect(remove).toHaveBeenLastCalledWith('h1', 'u2', 'Full');
    expect(await within(dialog).findByText('Declined')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Remove guest/ })).toBeNull();
  });

  it('updates the guest count from the server after a removal', async () => {
    await openHosted(hosted([guest]));
    vi.spyOn(api, 'removeAttendee').mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEventById).mockResolvedValueOnce({ ...hosted([]), attendeeCount: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Remove guest — Ali' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remove from event' }));
    });
    await waitFor(() => expect(app.events[0].attendeeCount).toBe(1));
  });

  it('offers permanent deletion only for an event without guests', async () => {
    const dialog = await openHosted(hosted([guest]));
    expect(within(dialog).queryByRole('button', { name: 'Delete permanently' })).toBeNull();
    // A host manages the event and has no join or leave button.
    expect(within(dialog).queryByRole('button', { name: app.t.going })).toBeNull();
  });

  it('deletes an empty event after confirmation and explains a refusal', async () => {
    const dialog = await openHosted(hosted([]));
    const remove = vi.spyOn(api, 'deleteEventPermanently');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    const button = () => within(dialog).getByRole('button', { name: 'Delete permanently' });
    fireEvent.click(button());
    expect(remove).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    remove.mockResolvedValueOnce({ success: false, code: 'EVENT_HAS_GUESTS' });
    await act(async () => fireEvent.click(button()));
    expect((await screen.findAllByText(/You can only cancel it/)).length).toBeGreaterThan(0);
    expect(app.events).toHaveLength(1);

    remove.mockResolvedValueOnce({ success: true });
    await act(async () => fireEvent.click(button()));
    await waitFor(() => expect(app.events).toHaveLength(0));
    expect(app.selectedEvent).toBeNull();
  });

  it('asks a guest to sign in before the comments', async () => {
    await renderApp();
    act(() => app.openEventDetail(app.events[0] ?? makeEvent()));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Sign in to read and write comments' }, { timeout: 4000 })
    );
    expect(await screen.findByLabelText(/^Password/)).toBeInTheDocument();
  });
});
