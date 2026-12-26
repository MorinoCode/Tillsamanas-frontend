import React from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { ChatTab } from '@/components/app/ChatTab';
import { InvitesTab } from '@/components/app/InvitesTab';
import { NearbyTab } from '@/components/app/NearbyTab';
import { useNearby } from '@/context/app/useNearby';
import { useChatSession } from '@/context/app/useChatSession';

afterEach(() => vi.restoreAllMocks());

describe('member load errors', () => {
  it('marks a failed nearby lookup as an error and clears it on retry', async () => {
    const sessionEpochRef = { current: 0 };
    const { result } = renderHook(() => useNearby(sessionEpochRef));
    vi.spyOn(api, 'getNearbyUsers').mockResolvedValueOnce(null);

    await act(async () => {
      await result.current.refreshNearby();
    });
    expect(result.current.nearbyError).toBe(true);

    vi.spyOn(api, 'getNearbyUsers').mockResolvedValueOnce({
      users: [],
      locationUnknown: false,
    });
    await act(async () => {
      await result.current.refreshNearby();
    });
    expect(result.current.nearbyError).toBe(false);
  });

  it('marks failed conversation and invite refreshes as errors', async () => {
    const { result } = renderHook(() =>
      useChatSession({
        currentUserIdRef: { current: 'me' },
        pathnameRef: { current: '/chat' },
        langRef: { current: 'en' },
        addToast: vi.fn(),
        setInvites: vi.fn(),
        setInvitesError: vi.fn(),
        sessionEpochRef: { current: 0 },
      })
    );
    vi.spyOn(api, 'getConversations').mockResolvedValueOnce(null);
    vi.spyOn(api, 'getInvites').mockResolvedValueOnce(null);

    await act(async () => {
      await result.current.refreshConversations();
      await result.current.refreshInvites();
    });
    expect(result.current.conversationsError).toBe(true);
  });

  it.each([
    ['fa', 'گفت‌وگوها بارگذاری نشدند.', 'تلاش دوباره'],
    ['sv', 'Kunde inte läsa in samtalen.', 'Försök igen'],
    ['en', 'Could not load your conversations.', 'Try again'],
  ] as const)('offers honest chat copy and retry in %s', (lang, message, retry) => {
    render(
      <ChatTab
        conversations={[]}
        activeConversationId={null}
        messages={[]}
        loadError
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onRefresh={vi.fn()}
        lang={lang}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('button', { name: retry })).toBeEnabled();
  });

  it.each([
    ['fa', 'فهرست افراد نزدیک بارگذاری نشد.', 'تلاش دوباره'],
    ['sv', 'Kunde inte läsa in personer i närheten.', 'Försök igen'],
    ['en', 'Could not load people nearby.', 'Try again'],
  ] as const)('offers honest nearby copy and retry in %s', (lang, message, retry) => {
    render(
      <NearbyTab
        users={[]}
        loadError
        onOpenUser={vi.fn()}
        onInviteToEvent={vi.fn()}
        onSuggestPlan={vi.fn()}
        onRefresh={vi.fn()}
        lang={lang}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('button', { name: retry })).toBeEnabled();
  });

  it.each([
    ['fa', 'دعوت‌نامه‌ها بارگذاری نشدند.', 'تلاش دوباره'],
    ['sv', 'Kunde inte läsa in inbjudningarna.', 'Försök igen'],
    ['en', 'Could not load your invites.', 'Try again'],
  ] as const)('offers honest invite copy and retry in %s', (lang, message, retry) => {
    render(
      <InvitesTab
        receivedInvites={[]}
        sentInvites={[]}
        loadError
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onOpenChatWith={vi.fn()}
        onRefresh={vi.fn()}
        lang={lang}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('button', { name: retry })).toBeEnabled();
  });
});
