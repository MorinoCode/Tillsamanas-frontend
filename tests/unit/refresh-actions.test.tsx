import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChatTab } from '@/components/app/ChatTab';
import { InvitesTab } from '@/components/app/InvitesTab';
import { NearbyTab } from '@/components/app/NearbyTab';
import { RefreshButton } from '@/components/app/RefreshButton';
import { invokeReactHandler } from './support/harness';

/** The empty lists are also the offline recovery point: each offers a refresh. */
function deferredRefresh() {
  let resolve!: () => void;
  const onRefresh = vi.fn(
    () =>
      new Promise<void>((done) => {
        resolve = done;
      })
  );
  return { onRefresh, resolve: () => resolve() };
}

describe('empty-list refresh controls', () => {
  it('refreshes an empty chat list and shows the busy state', async () => {
    const { onRefresh, resolve } = deferredRefresh();
    render(
      <ChatTab
        conversations={[]}
        activeConversationId={null}
        messages={[]}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onRefresh={onRefresh}
        lang="en"
      />
    );

    const button = screen.getByRole('button', { name: 'Refresh' });
    fireEvent.click(button);
    invokeReactHandler(button, 'onClick');
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Refreshing…' })).toBeDisabled();
    await act(async () => resolve());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  });

  it('refreshes an empty invite tab and ignores a second click while busy', async () => {
    const { onRefresh, resolve } = deferredRefresh();
    render(
      <InvitesTab
        receivedInvites={[]}
        sentInvites={[]}
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onOpenChatWith={vi.fn()}
        onRefresh={onRefresh}
        lang="en"
      />
    );

    const button = screen.getByRole('button', { name: 'Refresh' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    await act(async () => resolve());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  });

  it('speaks the retry wording in every language', () => {
    for (const [lang, idle] of [
      ['fa', 'تلاش دوباره'],
      ['sv', 'Försök igen'],
      ['en', 'Try again'],
    ] as const) {
      const { unmount } = render(
        <RefreshButton onRefresh={vi.fn()} lang={lang} kind="retry" />
      );
      expect(screen.getByRole('button', { name: idle })).toBeEnabled();
      unmount();
    }
  });

  it('refreshes an empty nearby radar and ignores a second click while busy', async () => {
    const { onRefresh, resolve } = deferredRefresh();
    render(
      <NearbyTab
        users={[]}
        onOpenUser={vi.fn()}
        onInviteToEvent={vi.fn()}
        onSuggestPlan={vi.fn()}
        onRefresh={onRefresh}
        lang="fa"
      />
    );

    const button = screen.getByRole('button', { name: 'تازه‌سازی' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    await act(async () => resolve());
    await waitFor(() => expect(screen.getByRole('button', { name: 'تازه‌سازی' })).toBeEnabled());
  });
});
