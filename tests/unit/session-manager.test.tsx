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

    render(
      <SessionManager
        lang="en"
        onLogoutAll={vi.fn().mockResolvedValue('success')}
        onSessionEnded={onSessionEnded}
      />
    );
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

    render(
      <SessionManager
        lang="en"
        onLogoutAll={vi.fn().mockResolvedValue('success')}
        onSessionEnded={onSessionEnded}
      />
    );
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

    render(
      <SessionManager
        lang="en"
        onLogoutAll={vi.fn().mockResolvedValue('success')}
        onSessionEnded={onSessionEnded}
      />
    );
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
    const logoutAll = vi.fn().mockResolvedValue('success');
    const { rerender } = render(
      <SessionManager
        lang="fa"
        onLogoutAll={logoutAll}
        onSessionEnded={() => undefined}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'مدیریت نشست‌ها' }));
    expect(await screen.findByRole('list', { name: 'نشست‌های فعال' })).toBeInTheDocument();
    expect(screen.getByText('دستگاه دیگری وارد نشده است.')).toBeInTheDocument();

    rerender(
      <SessionManager
        lang="sv"
        onLogoutAll={logoutAll}
        onSessionEnded={() => undefined}
      />
    );
    expect(screen.getByRole('button', { name: 'Dölj sessioner' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Aktiva sessioner' })).toBeInTheDocument();
  });

  it('confirms sign out all devices, keeps failures inline and returns focus on cancel', async () => {
    vi.spyOn(api, 'getSessions').mockResolvedValue([currentSession, phoneSession]);
    const onLogoutAll = vi
      .fn()
      .mockResolvedValueOnce('failed')
      .mockResolvedValueOnce('success');
    const onSessionEnded = vi.fn();

    render(
      <SessionManager
        lang="en"
        onLogoutAll={onLogoutAll}
        onSessionEnded={onSessionEnded}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Manage sessions' }));
    const trigger = await screen.findByRole('button', { name: 'Sign out all devices' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Sign out all devices?' });
    expect(dialog).toHaveAccessibleDescription(
      'This device and every other device will be signed out. You must sign in again to continue.'
    );
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    await waitFor(() => expect(cancel).toHaveFocus());

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Sign out all devices?' })).not.toBeInTheDocument()
    );
    expect(trigger).toHaveFocus();
    expect(onLogoutAll).not.toHaveBeenCalled();

    fireEvent.click(trigger);
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Sign out everywhere',
      })
    );
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not sign out all devices.');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onLogoutAll).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Sign out everywhere' }));
    await waitFor(() => expect(onLogoutAll).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Sign out all devices?' })).not.toBeInTheDocument()
    );
    expect(onSessionEnded).not.toHaveBeenCalled();
  });

  it('keeps the confirmation open and ignores a second submit while sending', async () => {
    vi.spyOn(api, 'getSessions').mockResolvedValue([currentSession]);
    const pending = deferred<'success' | 'expired' | 'failed'>();
    const onLogoutAll = vi.fn().mockReturnValue(pending.promise);

    render(
      <SessionManager
        lang="en"
        onLogoutAll={onLogoutAll}
        onSessionEnded={() => undefined}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Manage sessions' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out all devices' }));
    const confirmButton = screen.getByRole('button', { name: 'Sign out everywhere' });
    fireEvent.click(confirmButton);
    await waitFor(() => expect(confirmButton).toHaveAttribute('aria-busy', 'true'));

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Sign out all devices?' })).toBeInTheDocument();
    fireEvent.click(confirmButton);
    expect(onLogoutAll).toHaveBeenCalledTimes(1);

    pending.resolve('success');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Sign out all devices?' })).not.toBeInTheDocument()
    );
  });

  it('ignores a slow older session list after a newer open', async () => {
    const older = deferred<ActiveSession[] | null>();
    const newer = deferred<ActiveSession[] | null>();
    vi.spyOn(api, 'getSessions')
      .mockReturnValueOnce(older.promise)
      .mockReturnValueOnce(newer.promise);

    render(
      <SessionManager
        lang="en"
        onLogoutAll={vi.fn().mockResolvedValue('success')}
        onSessionEnded={() => undefined}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Manage sessions' }));
    expect(screen.getByText('Loading sessions…')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hide sessions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Manage sessions' }));

    newer.resolve([currentSession]);
    expect(await screen.findByText('This device')).toBeInTheDocument();
    older.resolve(null);
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.getByText('This device')).toBeInTheDocument();
    expect(screen.queryByText('Could not load active sessions. Try again.')).not.toBeInTheDocument();
  });
});
