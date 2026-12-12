import React from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useApp } from '@/context/AppContext';
import { renderWithApp } from './support/harness';

function RefreshProbe() {
  const { refreshNearby, refreshInvites, refreshConversations } = useApp();
  return (
    <div>
      <button type="button" onClick={() => void refreshNearby()}>
        nearby
      </button>
      <button type="button" onClick={() => void refreshInvites()}>
        invites
      </button>
      <button type="button" onClick={() => void refreshConversations()}>
        chats
      </button>
    </div>
  );
}

describe('member list refresh actions', () => {
  it('exposes every list refresh to pages without throwing when lists are empty', async () => {
    await renderWithApp(<RefreshProbe />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'nearby' }));
      fireEvent.click(screen.getByRole('button', { name: 'invites' }));
      fireEvent.click(screen.getByRole('button', { name: 'chats' }));
    });

    expect(screen.getByRole('button', { name: 'nearby' })).toBeEnabled();
  });
});
