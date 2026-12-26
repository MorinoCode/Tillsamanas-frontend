import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockedMembers } from '@/components/app/BlockedMembers';
import { api } from '@/lib/api';
import type { User } from '@/lib/types';

function member(overrides: Partial<User> = {}): User {
  return {
    id: 'u1',
    name: 'Blocked member',
    age: 30,
    city: 'Stockholm',
    avatarUrl: '',
    bio: '',
    interests: [],
    languages: [],
    isVerified: true,
    ...overrides,
  };
}

const longMember = member({
  id: 'long',
  name:
    'A blocked member with a very long display name that must wrap without pushing the unblock control off the screen',
  city: 'A very long city name that also needs to wrap safely',
});

const secondMember = member({ id: 'second', name: 'Second blocked member', city: 'Göteborg' });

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

describe('BlockedMembers', () => {
  it('loads the list, cancels a confirmation, then unblocks every member', async () => {
    const getBlockedUsers = vi
      .spyOn(api, 'getBlockedUsers')
      .mockResolvedValue([longMember, secondMember]);
    const onUnblock = vi.fn().mockResolvedValue(true);
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
      .mockReturnValue(true);

    render(<BlockedMembers lang="en" onBlockChange={onUnblock} />);
    expect(screen.getByText('People you blocked. They no longer appear in nearby, events or invitations.')).toBeInTheDocument();

    const manage = screen.getByRole('button', { name: 'Manage blocked members' });
    manage.focus();
    fireEvent.click(manage);
    expect(getBlockedUsers).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Hide list' })).toHaveFocus();
    const list = await screen.findByRole('list', { name: 'Blocked members' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getByText(longMember.name)).toBeInTheDocument();
    expect(within(list).getByText(secondMember.city)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `Unblock: ${longMember.name}` })
    ).toHaveAttribute('aria-label');

    fireEvent.click(screen.getByRole('button', { name: `Unblock: ${longMember.name}` }));
    expect(confirm).toHaveBeenCalledWith(`Unblock ${longMember.name}?`);
    expect(onUnblock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: `Unblock: ${longMember.name}` }));
    await waitFor(() => expect(onUnblock).toHaveBeenCalledWith('long', false));
    await waitFor(() =>
      expect(screen.queryByText(longMember.name)).not.toBeInTheDocument()
    );

    fireEvent.click(screen.getByRole('button', { name: `Unblock: ${secondMember.name}` }));
    await waitFor(() =>
      expect(screen.queryByText(secondMember.name)).not.toBeInTheDocument()
    );
    expect(screen.getByText('You have not blocked anyone yet.')).toBeInTheDocument();
    expect(getBlockedUsers).toHaveBeenCalledTimes(1);

    const trigger = screen.getByRole('button', { name: 'Hide list' });
    trigger.focus();
    fireEvent.click(trigger);
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAccessibleName('Manage blocked members');
    expect(trigger).toHaveAttribute('aria-controls', 'blocked-members-panel');
    expect(document.getElementById('blocked-members-panel')).toHaveAttribute('hidden');
    fireEvent.click(trigger);
    await waitFor(() => expect(getBlockedUsers).toHaveBeenCalledTimes(2));
  });

  it('keeps the row visible when the action fails, and retries a failed load', async () => {
    const getBlockedUsers = vi
      .spyOn(api, 'getBlockedUsers')
      .mockResolvedValueOnce(null)
      .mockResolvedValue([secondMember]);
    const onUnblock = vi.fn().mockResolvedValue(false);
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<BlockedMembers lang="en" onBlockChange={onUnblock} />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage blocked members' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load blocked members. Try again.'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(secondMember.name)).toBeInTheDocument();
    expect(getBlockedUsers).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: `Unblock: ${secondMember.name}` }));
    await waitFor(() => expect(onUnblock).toHaveBeenCalledWith('second', false));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not unblock this member. Try again.'
    );
    expect(screen.getByText(secondMember.name)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `Unblock: ${secondMember.name}` })
    ).not.toBeDisabled();
  });

  it('shows the pending label and disables the controls while the request is in flight', async () => {
    vi.spyOn(api, 'getBlockedUsers').mockResolvedValue([secondMember]);
    const pending = deferred<boolean>();
    const onUnblock = vi.fn().mockReturnValueOnce(pending.promise);
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<BlockedMembers lang="en" onBlockChange={onUnblock} />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage blocked members' }));
    const button = await screen.findByRole('button', {
      name: `Unblock: ${secondMember.name}`,
    });
    fireEvent.click(button);

    await waitFor(() => expect(button).toHaveTextContent('Unblocking…'));
    expect(button).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hide list' })).not.toBeDisabled();

    pending.resolve(true);
    await waitFor(() => expect(screen.queryByText(secondMember.name)).not.toBeInTheDocument());
  });

  it('ignores a slow list response after the panel was closed and reopened', async () => {
    const slow = deferred<User[]>();
    const fast = deferred<User[]>();
    vi.spyOn(api, 'getBlockedUsers')
      .mockReturnValueOnce(slow.promise)
      .mockReturnValueOnce(fast.promise);

    render(<BlockedMembers lang="en" onBlockChange={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: 'Manage blocked members' });
    fireEvent.click(trigger);
    fireEvent.click(trigger);
    fireEvent.click(trigger);

    await act(async () => fast.resolve([secondMember]));
    expect(await screen.findByText(secondMember.name)).toBeInTheDocument();

    await act(async () => slow.resolve([longMember]));
    expect(screen.queryByText(longMember.name)).not.toBeInTheDocument();
    expect(screen.getByText(secondMember.name)).toBeInTheDocument();
  });

  it('renders the Persian and Swedish surfaces and an unknown city', async () => {
    vi.spyOn(api, 'getBlockedUsers').mockResolvedValue([
      member({ id: 'no-city', name: 'No city member', city: '' }),
    ]);

    const { rerender } = render(<BlockedMembers lang="fa" onBlockChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'مدیریت اعضای بلاک‌شده' }));
    expect(await screen.findByRole('list', { name: 'اعضای بلاک‌شده' })).toBeInTheDocument();
    expect(screen.getByText('شهر نامشخص')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'بستن فهرست' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'بستن فهرست' }));
    rerender(<BlockedMembers lang="sv" onBlockChange={vi.fn()} />);
    expect(screen.getByText('Blockerade medlemmar')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hantera blockerade medlemmar' }));
    expect(await screen.findByRole('list', { name: 'Blockerade medlemmar' })).toBeInTheDocument();
    expect(screen.getByText('Okänd stad')).toBeInTheDocument();
  });

  it('shows the real empty state without inventing a member', async () => {
    vi.spyOn(api, 'getBlockedUsers').mockResolvedValue([]);
    render(<BlockedMembers lang="en" onBlockChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage blocked members' }));
    expect(await screen.findByText('You have not blocked anyone yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('renders off-host and malformed avatars unoptimized without crashing', async () => {
    vi.spyOn(api, 'getBlockedUsers').mockResolvedValue([
      member({ id: 'ext', name: 'External avatar', avatarUrl: 'https://attacker.example/a.png' }),
      member({ id: 'bad', name: 'Malformed avatar', avatarUrl: 'not a url' }),
    ]);
    render(<BlockedMembers lang="en" onBlockChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage blocked members' }));
    expect(await screen.findByRole('list', { name: 'Blocked members' })).toBeInTheDocument();
    expect(
      document.querySelector('img[src="https://attacker.example/a.png"]')
    ).toBeInTheDocument();
    expect(document.querySelector('img[src="not a url"]')).toBeInTheDocument();
  });
});
