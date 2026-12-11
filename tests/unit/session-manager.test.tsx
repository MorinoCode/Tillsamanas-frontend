import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SessionManager } from '@/components/app/SessionManager';
import { api } from '@/lib/api';
import type { ActiveSession } from '@/lib/types';

const currentSession: ActiveSession = {
  id: 'current',
  lastUsedAt: '2026-12-10T11:00:00.000Z',
  userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120',
  current: true,
};

const phoneSession: ActiveSession = {
  id: 'phone',
  lastUsedAt: '2026-12-09T11:00:00.000Z',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari/605.1',
  current: false,
};

const unknownSession: ActiveSession = {
  id: 'unknown',
  lastUsedAt: '2026-12-08T11:00:00.000Z',
  userAgent: 'curl/8.0',
  current: false,
};

const legacySession: ActiveSession = {
  id: 'legacy',
  lastUsedAt: 'not-a-date',
  userAgent: null,
  current: false,
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SessionManager', () => {
  it('loads every session, signs out one, then signs out the rest', async () => {
    const getSessions = vi
      .spyOn(api, 'getSessions')
      .mockResolvedValueOnce([
        currentSession,
        phoneSession,
        unknownSession,
        legacySession,
      ])
      .mockResolvedValueOnce([currentSession, unknownSession, legacySession])
      .mockResolvedValue([currentSession]);
    const revokeSession = vi
      .spyOn(api, 'revokeSession')
      .mockResolvedValue({ success: true, current: false });
    const revokeOthers = vi
      .spyOn(api, 'revokeOtherSessions')
      .mockResolvedValue({ success: true });
    const onSessionEnded = vi.fn();

    render(<SessionManager lang="en" onSessionEnded={onSessionEnded} />);
    expect(screen.getByText('Devices signed in to your account.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Manage sessions' }));

    await screen.findByText('This device');
    expect(screen.getByRole('button', { name: 'Hide sessions' })).toHaveFocus();
    const list = screen.getByRole('list', { name: 'Active sessions' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    expect(within(list).getByText('Windows')).toBeInTheDocument();
    expect(within(list).getByText('iPhone')).toBeInTheDocument();
    expect(within(list).getAllByText('Unknown device')).toHaveLength(2);
    expect(within(list).getByText(/Last active: —/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out: iPhone' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Sign out this device: Windows' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out: iPhone' }));
    await waitFor(() =>
      expect(screen.getByText('That session was signed out.')).toBeInTheDocument()
    );
    expect(revokeSession).toHaveBeenCalledWith('phone');
    await waitFor(() =>
      expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(3)
    );
    expect(onSessionEnded).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out all other devices' }));
    await waitFor(() =>
      expect(screen.getByText('All other sessions were signed out.')).toBeInTheDocument()
    );
    expect(revokeOthers).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(1)
    );
    expect(screen.getByText('No other device is signed in.')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Sign out all other devices' })
    ).toBeDisabled();
    expect(getSessions).toHaveBeenCalledTimes(3);
  });

  it('ends the current session and shows its pending state', async () => {
    vi.spyOn(api, 'getSessions').mockResolvedValue([currentSession]);
    const pending = deferred<{ success: boolean; current: boolean }>();
    vi.spyOn(api, 'revokeSession').mockReturnValueOnce(pending.promise);
    const onSessionEnded = vi.fn();

    render(<SessionManager lang="en" onSessionEnded={onSessionEnded} />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage sessions' }));
    const button = await screen.findByRole('button', {
      name: 'Sign out this device: Windows',
    });

    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveTextContent('Signing out…'));
    expect(button).toBeDisabled();
    pending.resolve({ success: true, current: true });
    await waitFor(() => expect(onSessionEnded).toHaveBeenCalledTimes(1));
  });

  it('reports load and action failures and retries without losing the list', async () => {
    const getSessions = vi
      .spyOn(api, 'getSessions')
      .mockResolvedValueOnce(null)
      .mockResolvedValue([currentSession, phoneSession]);
    vi.spyOn(api, 'revokeSession').mockResolvedValue({
      success: false,
      current: false,
    });
    const pendingOthers = deferred<{ success: boolean }>();
    vi.spyOn(api, 'revokeOtherSessions').mockReturnValueOnce(pendingOthers.promise);
    const onSessionEnded = vi.fn();

    render(<SessionManager lang="en" onSessionEnded={onSessionEnded} />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage sessions' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load active sessions. Try again.'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('This device')).toBeInTheDocument();
    expect(getSessions).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Sign out: iPhone' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Could not load active sessions. Try again.'
      )
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(onSessionEnded).not.toHaveBeenCalled();

    const othersButton = screen.getByRole('button', {
      name: 'Sign out all other devices',
    });
    fireEvent.click(othersButton);
    await waitFor(() => expect(othersButton).toHaveTextContent('Signing out others…'));
    pendingOthers.resolve({ success: false });
    await waitFor(() => expect(othersButton).not.toBeDisabled());

    fireEvent.click(screen.getByRole('button', { name: 'Hide sessions' }));
    expect(screen.getByRole('button', { name: 'Manage sessions' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Manage sessions' }));
    await waitFor(() => expect(getSessions).toHaveBeenCalledTimes(3));
  });

  it('renders the Persian and Swedish surfaces without a signed-in device', async () => {
    vi.spyOn(api, 'getSessions').mockResolvedValue([]);
    const { rerender } = render(
      <SessionManager lang="fa" onSessionEnded={() => undefined} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'مدیریت نشست‌ها' }));
    expect(await screen.findByRole('list', { name: 'نشست‌های فعال' })).toBeInTheDocument();
    expect(screen.getByText('دستگاه دیگری وارد نشده است.')).toBeInTheDocument();

    rerender(<SessionManager lang="sv" onSessionEnded={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Dölj sessioner' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Aktiva sessioner' })).toBeInTheDocument();
  });
});
