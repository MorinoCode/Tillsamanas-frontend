import { describe, expect, it, vi } from 'vitest';
import { ChatSession, wireChatSession } from '../../lib/chatSession';
import type { ChatConversation, ChatMessage, ChatMessagePage, InviteItem } from '../../lib/types';

function conversation(overrides: Partial<ChatConversation> = {}): ChatConversation {
  return {
    id: 'c1',
    participantId: 'u2',
    participant: {} as ChatConversation['participant'],
    lastMessage: 'old',
    lastMessageTime: '10:00',
    unreadCount: 2,
    eventId: 'e1',
    ...overrides,
  } as ChatConversation;
}

function page(messages: ChatMessage[], extra: Partial<ChatMessagePage> = {}): ChatMessagePage {
  return { messages, hasMore: false, nextCursor: null, ...extra };
}

function message(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'm1',
    conversationId: 'c1',
    senderId: 'u2',
    text: 'hi',
    time: '12:00',
    isFromMe: false,
    ...overrides,
  };
}

function setup(options: {
  conversations?: ChatConversation[];
  messages?: Record<string, ChatMessage[]>;
  online?: boolean;
  browserTimers?: boolean;
  generatedClientId?: boolean;
} = {}) {
  let conversations = options.conversations ?? [conversation()];
  let messagesMap = options.messages ?? {};
  let messagePages: Record<string, { hasMore: boolean; nextCursor: string | null }> = {};
  let active: string | null = null;
  let invites: { received: InviteItem[]; sent: InviteItem[] } = { received: [], sent: [] };
  const timers: Array<{ callback: () => void; cleared: boolean }> = [];

  const api = {
    getConversations: vi.fn(async () => [] as ChatConversation[] | null),
    getInvites: vi.fn(async () => ({ received: [], sent: [] }) as {
      received: InviteItem[];
      sent: InviteItem[];
    } | null),
    getMessagePage: vi.fn(async (): Promise<ChatMessagePage | null> => page([])),
    sendMessage: vi.fn(async () => null as ChatMessage | null),
  };
  const transport = { joinConversation: vi.fn() };
  const notify = vi.fn();
  const state = {
    getConversations: () => conversations,
    setConversations: vi.fn((updater: (previous: ChatConversation[]) => ChatConversation[]) => {
      conversations = updater(conversations);
    }),
    setInvites: vi.fn(
      (
        updater: (previous: { received: InviteItem[]; sent: InviteItem[] }) => {
          received: InviteItem[];
          sent: InviteItem[];
        }
      ) => {
        invites = updater(invites);
      }
    ),
    setActiveConvId: vi.fn((id: string | null) => {
      active = id;
    }),
    setMessagesMap: vi.fn(
      (updater: (previous: Record<string, ChatMessage[]>) => Record<string, ChatMessage[]>) => {
        messagesMap = updater(messagesMap);
      }
    ),
    setMessagePages: vi.fn(
      (updater: (previous: Record<string, { hasMore: boolean; nextCursor: string | null }>) => Record<string, { hasMore: boolean; nextCursor: string | null }>) => {
        messagePages = updater(messagePages);
      }
    ),
  };
  const scheduler = {
    setTimeout: vi.fn((callback: () => void) => {
      const handle = { callback, cleared: false };
      timers.push(handle);
      return handle;
    }),
    clearTimeout: vi.fn((handle: any) => {
      handle.cleared = true;
    }),
  };

  const session = new ChatSession({
    api: api as never,
    transport,
    state,
    getCurrentUserId: () => 'u1',
    isChatRoute: () => true,
    notify,
    sendFailedMessage: () => 'Message not sent',
    loadOlderFailedMessage: () => 'Could not load older messages',
    ...(options.generatedClientId ? {} : { newClientMessageId: () => 'client-1' }),
    now: () => new Date('2026-12-06T12:00:00Z'),
    ...(options.browserTimers ? {} : { scheduler, readSyncDelayMs: 10 }),
  });

  return {
    session,
    api,
    transport,
    state,
    notify,
    scheduler,
    timers,
    get conversations() {
      return conversations;
    },
    get messagesMap() {
      return messagesMap;
    },
    get messagePages() {
      return messagePages;
    },
    get active() {
      return active;
    },
    get invites() {
      return invites;
    },
    runTimers() {
      for (const timer of timers.splice(0)) {
        if (!timer.cleared) timer.callback();
      }
    },
  };
}

describe('conversation loading', () => {
  it('joins every room and stores the list', () => {
    const ctx = setup();
    ctx.session.applyConversations([conversation(), conversation({ id: 'c2' })]);
    expect(ctx.transport.joinConversation.mock.calls).toEqual([['c1'], ['c2']]);
    expect(ctx.conversations.map((row) => row.id)).toEqual(['c1', 'c2']);
  });

  it('keeps the current list when a refresh fails', async () => {
    const ctx = setup();
    ctx.api.getConversations.mockResolvedValueOnce(null);
    await expect(ctx.session.refreshConversations()).resolves.toBeNull();
    ctx.api.getConversations.mockResolvedValueOnce([conversation({ id: 'c9' })]);
    await expect(ctx.session.refreshConversations()).resolves.toHaveLength(1);
    expect(ctx.conversations[0].id).toBe('c9');
  });

  it('opens the first loaded conversation', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValueOnce(page([message()]));
    await ctx.session.openLoadedConversations([conversation()]);
    expect(ctx.active).toBe('c1');
    expect(ctx.api.getMessagePage).toHaveBeenCalledWith('c1');
    expect(ctx.conversations[0].unreadCount).toBe(0);
  });

  it('does nothing when an empty list is loaded', async () => {
    const ctx = setup();
    await ctx.session.openLoadedConversations([]);
    expect(ctx.api.getMessagePage).not.toHaveBeenCalled();
  });
});

describe('selectConversation', () => {
  it('clears the active thread without fetching', async () => {
    const ctx = setup();
    await ctx.session.selectConversation(null);
    expect(ctx.state.setActiveConvId).toHaveBeenCalledWith(null);
    expect(ctx.api.getMessagePage).not.toHaveBeenCalled();
  });

  it('loads a thread once, clears only after success and merges history', async () => {
    const ctx = setup({ messages: { c1: [message({ id: 'existing' })] } });
    ctx.api.getMessagePage.mockResolvedValueOnce(page([message({ id: 'm2' })]));
    await ctx.session.selectConversation('c1');
    expect(ctx.transport.joinConversation).toHaveBeenCalledWith('c1');
    expect(ctx.conversations[0].unreadCount).toBe(0);
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['m2', 'existing']);
  });

  it('does not fetch an already loaded, read thread', async () => {
    const ctx = setup({ conversations: [conversation({ unreadCount: 0 })] });
    ctx.api.getMessagePage.mockResolvedValueOnce(page([message()]));
    await ctx.session.selectConversation('c1');
    await ctx.session.selectConversation('c1');
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(1);
  });

  it('refetches a cached thread that still has unread messages', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValue(page([message()]));
    await ctx.session.selectConversation('c1');
    ctx.conversations[0].unreadCount = 3;
    await ctx.session.selectConversation('c1');
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(2);
  });

  it('retries a cached unread thread when its refetch fails', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValueOnce(page([message()]));
    await ctx.session.selectConversation('c1');
    expect(ctx.conversations[0].unreadCount).toBe(0);

    ctx.conversations[0].unreadCount = 2;
    ctx.api.getMessagePage.mockResolvedValueOnce(null);
    await ctx.session.selectConversation('c1');
    expect(ctx.conversations[0].unreadCount).toBe(2);

    ctx.api.getMessagePage.mockResolvedValueOnce(page([message()]));
    await ctx.session.selectConversation('c1');
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(3);
    expect(ctx.conversations[0].unreadCount).toBe(0);
  });

  it('does not claim a failed load was read and retries on the next open', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValueOnce(null);
    await ctx.session.selectConversation('c1');
    expect(ctx.conversations[0].unreadCount).toBe(2);
    ctx.api.getMessagePage.mockResolvedValueOnce(page([message()]));
    await ctx.session.selectConversation('c1');
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(2);
    expect(ctx.conversations[0].unreadCount).toBe(0);
  });
});

describe('incoming messages', () => {
  it('ignores an empty payload', () => {
    const ctx = setup();
    ctx.session.handleIncomingMessage(null);
    ctx.session.handleIncomingMessage(undefined as never);
    ctx.session.handleIncomingMessage({ id: 'm1' } as never);
    expect(ctx.state.setMessagesMap).not.toHaveBeenCalled();
  });

  it('appends a foreign message, bumps unread and refreshes an unknown thread', async () => {
    const ctx = setup({ conversations: [conversation({ unreadCount: 2 })] });
    ctx.session.handleIncomingMessage({
      id: 'm1',
      conversationId: 'unknown',
      senderId: 'u2',
      text: 'hello',
      timestamp: '12:00',
    });
    expect(ctx.messagesMap.unknown[0]).toMatchObject({ text: 'hello', isFromMe: false });
    await vi.waitFor(() => expect(ctx.api.getConversations).toHaveBeenCalled());
  });

  it('deduplicates the same delivery', () => {
    const ctx = setup();
    const incoming = { id: 'm1', conversationId: 'c1', senderId: 'u2', text: 'hello' };
    ctx.session.handleIncomingMessage(incoming);
    ctx.session.handleIncomingMessage(incoming);
    expect(ctx.messagesMap.c1).toHaveLength(1);
  });

  it('does not duplicate an optimistic bubble with the same client id', () => {
    const ctx = setup({ messages: { c1: [message({ id: 'local', clientMessageId: 'x' })] } });
    ctx.session.handleIncomingMessage({
      id: 'server',
      conversationId: 'c1',
      senderId: 'u2',
      text: 'hi',
      clientMessageId: 'x',
    });
    expect(ctx.messagesMap.c1).toHaveLength(1);
  });

  it('marks an own message read and never schedules a read sync', () => {
    const ctx = setup({ conversations: [conversation({ unreadCount: 4 })] });
    ctx.session.handleIncomingMessage({
      id: 'm1',
      conversationId: 'c1',
      senderId: 'u1',
      text: 'mine',
    });
    expect(ctx.messagesMap.c1[0].isFromMe).toBe(true);
    expect(ctx.conversations[0].unreadCount).toBe(0);
    expect(ctx.scheduler.setTimeout).not.toHaveBeenCalled();
  });

  it('schedules one debounced read sync for an open foreign thread', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValue(page([message()]));
    await ctx.session.selectConversation('c1');
    ctx.session.handleIncomingMessage({
      id: 'm1',
      conversationId: 'c1',
      senderId: 'u2',
      text: 'hi',
    });
    expect(ctx.scheduler.setTimeout).toHaveBeenCalledTimes(1);
    ctx.runTimers();
    await vi.waitFor(() => expect(ctx.api.getMessagePage).toHaveBeenCalledWith('c1'));
  });

  it('cancels a previous read sync when a new message arrives', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValue(page([]));
    await ctx.session.selectConversation('c1');
    ctx.session.handleIncomingMessage({ id: 'm1', conversationId: 'c1', senderId: 'u2', text: 'a' });
    ctx.session.handleIncomingMessage({ id: 'm2', conversationId: 'c1', senderId: 'u2', text: 'b' });
    expect(ctx.scheduler.clearTimeout).toHaveBeenCalled();
    expect(ctx.scheduler.setTimeout).toHaveBeenCalledTimes(2);
  });

  it('resets all per-user state', () => {
    const ctx = setup();
    ctx.session.applyConversations([conversation()]);
    ctx.session.reset();
    expect(ctx.active).toBeNull();
    expect(ctx.state.setActiveConvId).toHaveBeenCalledWith(null);
    ctx.session.handleIncomingMessage({ id: 'm1', conversationId: 'c1', senderId: 'u2', text: 'a' });
    expect(ctx.messagesMap.c1).toHaveLength(1);
  });

  it('dispose cancels a pending read sync without resetting the list', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValue(page([]));
    await ctx.session.selectConversation('c1');
    const calls = ctx.api.getMessagePage.mock.calls.length;
    ctx.session.handleIncomingMessage({ id: 'm1', conversationId: 'c1', senderId: 'u2', text: 'a' });
    ctx.session.dispose();
    expect(ctx.scheduler.clearTimeout).toHaveBeenCalled();
    ctx.runTimers();
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(calls);
  });
});

describe('notifications and reloads', () => {
  it('refreshes invites and conversations for the two invite signals only', async () => {
    const ctx = setup();
    ctx.session.handleNotification(null);
    ctx.session.handleNotification({ kind: 'notification' });
    expect(ctx.api.getInvites).not.toHaveBeenCalled();

    ctx.session.handleNotification({ kind: 'invite_received' });
    await vi.waitFor(() => expect(ctx.api.getInvites).toHaveBeenCalled());
    ctx.session.handleNotification({ kind: 'invite_accepted' });
    await vi.waitFor(() => expect(ctx.api.getConversations).toHaveBeenCalled());
  });

  it('updates invites only on a successful refresh', async () => {
    const ctx = setup();
    ctx.api.getInvites.mockResolvedValueOnce(null);
    await ctx.session.refreshInvites();
    expect(ctx.state.setInvites).not.toHaveBeenCalled();
    ctx.api.getInvites.mockResolvedValueOnce({ received: [{} as InviteItem], sent: [] });
    await ctx.session.refreshInvites();
    expect(ctx.invites.received).toHaveLength(1);
  });

  it('drops conversation and invite refreshes that finish after a reset', async () => {
    const ctx = setup({ conversations: [] });
    let resolveConversations!: (value: ChatConversation[] | null) => void;
    ctx.api.getConversations.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveConversations = resolve;
      })
    );
    const conversationsPending = ctx.session.refreshConversations();
    ctx.session.reset();
    resolveConversations([conversation({ id: 'stale' })]);
    await expect(conversationsPending).resolves.toBeNull();
    expect(ctx.state.setConversations).not.toHaveBeenCalled();
    expect(ctx.conversations).toEqual([]);

    let resolveInvites!: (
      value: { received: InviteItem[]; sent: InviteItem[] } | null
    ) => void;
    ctx.api.getInvites.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveInvites = resolve;
      })
    );
    const invitesPending = ctx.session.refreshInvites();
    ctx.session.reset();
    resolveInvites({ received: [{} as InviteItem], sent: [] });
    await expect(invitesPending).resolves.toBeNull();
    expect(ctx.state.setInvites).not.toHaveBeenCalled();
    expect(ctx.invites.received).toEqual([]);
  });

  it('reloads an active thread that has no cached history', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValueOnce(null);
    await ctx.session.selectConversation('c1');
    expect(ctx.messagesMap.c1).toBeUndefined();

    ctx.api.getMessagePage.mockResolvedValueOnce(page([message()]));
    await ctx.session.reloadConversationMessages('c1');
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['m1']);
  });

  it('keeps a read sync pending when the marker refresh fails', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValueOnce(page([]));
    await ctx.session.selectConversation('c1');
    ctx.session.handleIncomingMessage({
      id: 'm1',
      conversationId: 'c1',
      senderId: 'u2',
      text: 'hi',
    });
    ctx.api.getMessagePage.mockResolvedValueOnce(null);
    ctx.runTimers();
    await vi.waitFor(() => expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(2));

    ctx.api.getMessagePage.mockResolvedValueOnce(page([]));
    await ctx.session.selectConversation('c1');
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(3);
  });

  it('invalidates a closed thread cache without marking it read', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValueOnce(page([message()]));
    await ctx.session.selectConversation('c1');
    await ctx.session.selectConversation('c2');
    await ctx.session.reloadConversationMessages('c1');
    expect(ctx.messagesMap.c1).toHaveLength(1);
  });

  it('reloads and merges an open thread, or replaces it on request', async () => {
    const ctx = setup({ messages: { c1: [message({ id: 'old' })] } });
    ctx.api.getMessagePage.mockResolvedValueOnce(page([message({ id: 'new' })]));
    await ctx.session.selectConversation('c1');
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['new', 'old']);

    ctx.api.getMessagePage.mockResolvedValueOnce(page([message({ id: 'fresh' })]));
    await ctx.session.reloadConversationMessages('c1', { replace: true });
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['fresh']);
  });

  it('keeps history when a reload fails (including the active refresh)', async () => {
    const ctx = setup({ messages: { c1: [message({ id: 'old' })] } });
    ctx.api.getMessagePage.mockResolvedValueOnce(page([message()]));
    await ctx.session.selectConversation('c1');
    ctx.api.getMessagePage.mockResolvedValueOnce(null);
    await ctx.session.reloadConversationMessages('c1');
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['m1', 'old']);
    await ctx.session.reloadActiveConversationMessages();
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(3);
  });

  it('does not reload when no thread is active', async () => {
    const ctx = setup();
    await ctx.session.reloadActiveConversationMessages();
    expect(ctx.api.getMessagePage).not.toHaveBeenCalled();
  });

  it('evicts only caches tied to a hidden event', () => {
    const ctx = setup({
      conversations: [conversation(), conversation({ id: 'c2', eventId: 'e2' })],
      messages: { c1: [message()], c2: [message({ conversationId: 'c2' })] },
    });
    ctx.session.invalidateEvent('e1');
    expect(ctx.messagesMap.c1).toBeUndefined();
    expect(ctx.messagesMap.c2).toHaveLength(1);
    ctx.session.invalidateEvent('missing');
    expect(ctx.messagesMap.c2).toHaveLength(1);
  });
});

describe('older history', () => {
  const cursor = '2026-12-06T11:00:00.000Z';

  async function openWithOlder(ctx: ReturnType<typeof setup>) {
    ctx.api.getMessagePage.mockResolvedValueOnce(
      page([message({ id: 'newest' })], { hasMore: true, nextCursor: cursor })
    );
    await ctx.session.selectConversation('c1');
  }

  it('prefixes the older page and advances the cursor', async () => {
    const ctx = setup();
    await openWithOlder(ctx);
    expect(ctx.messagePages.c1).toEqual({ hasMore: true, nextCursor: cursor });

    ctx.api.getMessagePage.mockResolvedValueOnce(
      page([message({ id: 'older' })], { hasMore: true, nextCursor: '2026-12-06T10:00:00.000Z' })
    );
    await expect(ctx.session.loadOlderMessages('c1')).resolves.toBe(true);
    expect(ctx.api.getMessagePage).toHaveBeenLastCalledWith('c1', { before: cursor });
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['older', 'newest']);
    expect(ctx.messagePages.c1).toEqual({
      hasMore: true,
      nextCursor: '2026-12-06T10:00:00.000Z',
    });
  });

  it('does nothing before the first page states a cursor', async () => {
    const ctx = setup();
    await expect(ctx.session.loadOlderMessages('c1')).resolves.toBe(false);
    expect(ctx.api.getMessagePage).not.toHaveBeenCalled();
  });

  it('stops when the first page has no older rows', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValueOnce(page([message()]));
    await ctx.session.selectConversation('c1');
    await expect(ctx.session.loadOlderMessages('c1')).resolves.toBe(false);
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(1);
  });

  it('does not page onward when the API sends no cursor', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValueOnce(
      page([message()], { hasMore: true, nextCursor: null })
    );
    await ctx.session.selectConversation('c1');
    await expect(ctx.session.loadOlderMessages('c1')).resolves.toBe(false);
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(1);
  });

  it('ignores a second request while one page is in flight', async () => {
    const ctx = setup();
    await openWithOlder(ctx);
    let resolvePage: (value: ChatMessagePage | null) => void = () => {};
    ctx.api.getMessagePage.mockImplementationOnce(
      () =>
        new Promise<ChatMessagePage | null>((resolve) => {
          resolvePage = resolve;
        })
    );

    const first = ctx.session.loadOlderMessages('c1');
    await expect(ctx.session.loadOlderMessages('c1')).resolves.toBe(false);
    resolvePage(page([message({ id: 'older' })]));
    await expect(first).resolves.toBe(true);
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(2);
  });

  it('restores the older page when the cache was cleared while it loaded', async () => {
    const ctx = setup();
    await openWithOlder(ctx);
    let resolvePage: (value: ChatMessagePage | null) => void = () => {};
    ctx.api.getMessagePage.mockImplementationOnce(
      () =>
        new Promise<ChatMessagePage | null>((resolve) => {
          resolvePage = resolve;
        })
    );

    const pending = ctx.session.loadOlderMessages('c1');
    ctx.state.setMessagesMap(() => ({}));
    resolvePage(page([message({ id: 'older' })]));
    await expect(pending).resolves.toBe(true);
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['older']);
  });

  it('drops an older page when its thread was invalidated while it loaded', async () => {
    const ctx = setup();
    await openWithOlder(ctx);
    let resolvePage: (value: ChatMessagePage | null) => void = () => {};
    ctx.api.getMessagePage.mockImplementationOnce(
      () =>
        new Promise<ChatMessagePage | null>((resolve) => {
          resolvePage = resolve;
        })
    );

    const pending = ctx.session.loadOlderMessages('c1');
    ctx.session.invalidateEvent('e1');
    resolvePage(page([message({ id: 'older' })]));
    await expect(pending).resolves.toBe(false);
    expect(ctx.messagesMap.c1).toBeUndefined();
    expect(ctx.messagePages.c1).toBeUndefined();
  });

  it('keeps the cursor and warns when the older page fails', async () => {
    const ctx = setup();
    await openWithOlder(ctx);
    ctx.api.getMessagePage.mockResolvedValueOnce(null);
    await expect(ctx.session.loadOlderMessages('c1')).resolves.toBe(false);
    expect(ctx.notify).toHaveBeenCalledWith('Could not load older messages', 'error');
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['newest']);
    expect(ctx.messagePages.c1).toEqual({ hasMore: true, nextCursor: cursor });
  });

  it('drops a page that resolves after logout', async () => {
    const ctx = setup();
    await openWithOlder(ctx);
    let resolvePage: (value: ChatMessagePage | null) => void = () => {};
    ctx.api.getMessagePage.mockImplementationOnce(
      () =>
        new Promise<ChatMessagePage | null>((resolve) => {
          resolvePage = resolve;
        })
    );

    const pending = ctx.session.loadOlderMessages('c1');
    ctx.session.reset();
    resolvePage(page([message({ id: 'older' })]));
    await expect(pending).resolves.toBe(false);
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['newest']);
    expect(ctx.notify).not.toHaveBeenCalled();
  });

  it('resets the cursor when a replacing reload shows the newest page', async () => {
    const ctx = setup();
    await openWithOlder(ctx);
    ctx.api.getMessagePage.mockResolvedValueOnce(page([message({ id: 'fresh' })]));
    await ctx.session.reloadConversationMessages('c1', { replace: true });
    await expect(ctx.session.loadOlderMessages('c1')).resolves.toBe(false);
    expect(ctx.api.getMessagePage).toHaveBeenCalledTimes(2);
  });

  it('forgets the cursor when the event is invalidated or the session resets', async () => {
    const invalidated = setup();
    await openWithOlder(invalidated);
    invalidated.session.invalidateEvent('e1');
    expect(invalidated.messagePages.c1).toBeUndefined();
    await expect(invalidated.session.loadOlderMessages('c1')).resolves.toBe(false);

    const reset = setup();
    await openWithOlder(reset);
    reset.session.reset();
    expect(reset.messagePages.c1).toBeUndefined();
    await expect(reset.session.loadOlderMessages('c1')).resolves.toBe(false);
  });
});

describe('sending', () => {
  it('replaces the optimistic bubble with the saved message', async () => {
    const ctx = setup();
    const saved = message({ id: 'server', senderId: 'u1', text: 'hello', isFromMe: true });
    ctx.api.sendMessage.mockResolvedValueOnce(saved);
    await ctx.session.handleSendMessage('c1', 'hello');

    expect(ctx.api.sendMessage).toHaveBeenCalledWith('c1', 'hello', 'client-1');
    expect(ctx.messagesMap.c1).toHaveLength(1);
    expect(ctx.messagesMap.c1[0].id).toBe('server');
    expect(ctx.conversations[0].lastMessage).toBe('hello');
    expect(ctx.conversations[0].lastMessageTime).toMatch(/^\d{2}:\d{2}$/);
    expect(ctx.notify).not.toHaveBeenCalled();
  });

  it('replaces the optimistic bubble without disturbing earlier history', async () => {
    const ctx = setup({ messages: { c1: [message({ id: 'old' })] } });
    const saved = message({ id: 'server', senderId: 'u1', text: 'hello', isFromMe: true });
    ctx.api.sendMessage.mockResolvedValueOnce(saved);
    await ctx.session.handleSendMessage('c1', 'hello');
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['old', 'server']);
  });

  it('removes a failed bubble, restores the preview and warns when the message is absent', async () => {
    const ctx = setup();
    ctx.api.sendMessage.mockResolvedValueOnce(null);
    ctx.api.getMessagePage.mockResolvedValueOnce(page([]));
    await ctx.session.handleSendMessage('c1', 'hello');
    expect(ctx.messagesMap.c1).toEqual([]);
    expect(ctx.conversations[0].lastMessage).toBe('old');
    expect(ctx.notify).toHaveBeenCalledWith('Message not sent', 'error');
  });

  it('treats a committed send found by client id as delivered and repairs the preview', async () => {
    const ctx = setup();
    ctx.api.sendMessage.mockResolvedValueOnce(null);
    ctx.api.getMessagePage.mockResolvedValueOnce(page([
      message({ id: 'server', senderId: 'u1', clientMessageId: 'client-1', text: 'hello' }),
    ]));
    await ctx.session.handleSendMessage('c1', 'hello');
    expect(ctx.notify).not.toHaveBeenCalled();
    expect(ctx.conversations[0].lastMessage).toBe('hello');
  });

  it('filters the failed optimistic bubble out of a non-empty resync', async () => {
    const ctx = setup();
    ctx.api.sendMessage.mockResolvedValueOnce(null);
    ctx.api.getMessagePage.mockResolvedValueOnce(page([
      message({ id: 'other', senderId: 'u2', text: 'still here' }),
    ]));
    await ctx.session.handleSendMessage('c1', 'hello');
    expect(ctx.messagesMap.c1.map((entry) => entry.id)).toEqual(['other']);
    expect(ctx.notify).toHaveBeenCalledWith('Message not sent', 'error');
  });

  it('uses the browser scheduler when no scheduler is injected', async () => {
    vi.useFakeTimers();
    try {
      const ctx = setup({ browserTimers: true });
      ctx.api.getMessagePage.mockResolvedValue(page([message()]));
      await ctx.session.selectConversation('c1');
      ctx.session.handleIncomingMessage({
        id: 'm1',
        conversationId: 'c1',
        senderId: 'u2',
        text: 'hi',
      });
      await vi.advanceTimersByTimeAsync(1600);
      expect(ctx.api.getMessagePage).toHaveBeenCalledWith('c1');
      ctx.session.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('generates a fallback client id when crypto.randomUUID is unavailable', async () => {
    const ctx = setup({ generatedClientId: true });
    const crypto = globalThis.crypto;
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: { ...crypto, randomUUID: undefined },
    });
    try {
      await ctx.session.handleSendMessage('c1', 'hello');
      expect(ctx.api.sendMessage).toHaveBeenCalledWith(
        'c1',
        'hello',
        expect.stringMatching(/^m_/)
      );
    } finally {
      Object.defineProperty(globalThis, 'crypto', { configurable: true, value: crypto });
    }
  });

  it('does not overwrite newer activity with the snapshot preview', async () => {
    const ctx = setup();
    ctx.api.sendMessage.mockResolvedValueOnce(null);
    ctx.api.getMessagePage.mockImplementationOnce(async () => {
      ctx.state.setConversations((previous) =>
        previous.map((row) => ({ ...row, lastMessage: 'newer reply' }))
      );
      return page([message({ id: 'server', senderId: 'u1', clientMessageId: 'client-1' })]);
    });
    await ctx.session.handleSendMessage('c1', 'hello');
    expect(ctx.conversations[0].lastMessage).toBe('newer reply');
  });

  it('handles a failed send for a conversation row that is not loaded', async () => {
    const ctx = setup();
    ctx.api.sendMessage.mockResolvedValueOnce(null);
    ctx.api.getMessagePage.mockResolvedValueOnce(page([]));
    await ctx.session.handleSendMessage('c9', 'hello');
    expect(ctx.messagesMap.c9).toEqual([]);
    expect(ctx.notify).toHaveBeenCalledWith('Message not sent', 'error');
  });

  it('keeps the history when the post-failure resync itself fails', async () => {
    const ctx = setup({ messages: { c1: [message({ id: 'existing' })] } });
    ctx.api.sendMessage.mockResolvedValueOnce(null);
    ctx.api.getMessagePage.mockResolvedValueOnce(null);
    await ctx.session.handleSendMessage('c1', 'hello');
    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['existing']);
    expect(ctx.notify).toHaveBeenCalled();
  });

  it('drops a saved message when the message map is cleared while the send is in flight', async () => {
    const ctx = setup();
    let resolveSend: (value: ChatMessage | null) => void = () => {};
    ctx.api.sendMessage.mockImplementationOnce(
      () =>
        new Promise<ChatMessage | null>((resolve) => {
          resolveSend = resolve;
        })
    );

    const pending = ctx.session.handleSendMessage('c1', 'hello');
    ctx.state.setMessagesMap(() => ({}));
    expect(ctx.api.sendMessage).toHaveBeenCalledWith('c1', 'hello', 'client-1');
    resolveSend(message({ id: 'server', senderId: 'u1', text: 'hello', isFromMe: true }));
    await pending;

    // The current implementation recreates the key after the clear; this
    // asserts today's behavior, not a desired post-logout invariant.
    expect(ctx.messagesMap.c1).toEqual([]);
  });

  it('removes a failed bubble when the message map is cleared while the send is in flight', async () => {
    const ctx = setup();
    let resolveSend: (value: ChatMessage | null) => void = () => {};
    ctx.api.sendMessage.mockImplementationOnce(
      () =>
        new Promise<ChatMessage | null>((resolve) => {
          resolveSend = resolve;
        })
    );
    ctx.api.getMessagePage.mockResolvedValueOnce(null);

    const pending = ctx.session.handleSendMessage('c1', 'hello');
    ctx.state.setMessagesMap(() => ({}));
    expect(ctx.api.sendMessage).toHaveBeenCalledWith('c1', 'hello', 'client-1');
    resolveSend(null);
    await pending;

    expect(ctx.messagesMap.c1).toEqual([]);
    expect(ctx.notify).toHaveBeenCalledWith('Message not sent', 'error');
  });

  it('merges a resync result when the message map is cleared again while the resync is in flight', async () => {
    const ctx = setup();
    let resolveSend: (value: ChatMessage | null) => void = () => {};
    let resolveMessages: (value: ChatMessagePage | null) => void = () => {};
    ctx.api.sendMessage.mockImplementationOnce(
      () =>
        new Promise<ChatMessage | null>((resolve) => {
          resolveSend = resolve;
        })
    );
    ctx.api.getMessagePage.mockImplementationOnce(
      () =>
        new Promise<ChatMessagePage | null>((resolve) => {
          resolveMessages = resolve;
        })
    );

    const pending = ctx.session.handleSendMessage('c1', 'hello');
    ctx.state.setMessagesMap(() => ({}));
    expect(ctx.api.sendMessage).toHaveBeenCalledWith('c1', 'hello', 'client-1');
    resolveSend(null);
    await vi.waitFor(() => expect(ctx.api.getMessagePage).toHaveBeenCalled());
    ctx.state.setMessagesMap(() => ({}));
    resolveMessages(page([
      message({ id: 'server', senderId: 'u1', text: 'hello', isFromMe: true }),
    ]));
    await pending;

    expect(ctx.messagesMap.c1.map((row) => row.id)).toEqual(['server']);
  });

  it('keeps the map empty when a send resolves after logout', async () => {
    const ctx = setup();
    let resolveSend: (value: ChatMessage | null) => void = () => {};
    ctx.api.sendMessage.mockImplementationOnce(
      () =>
        new Promise<ChatMessage | null>((resolve) => {
          resolveSend = resolve;
        })
    );

    const pending = ctx.session.handleSendMessage('c1', 'hello');
    ctx.session.reset();
    ctx.state.setMessagesMap(() => ({}));
    resolveSend(message({ id: 'server', senderId: 'u1', text: 'hello', isFromMe: true }));
    await pending;

    expect(ctx.messagesMap).toEqual({});
    expect(ctx.notify).not.toHaveBeenCalled();
  });

  it('keeps the map empty when the post-failure resync resolves after logout', async () => {
    const ctx = setup();
    let resolveSend: (value: ChatMessage | null) => void = () => {};
    let resolveMessages: (value: ChatMessagePage | null) => void = () => {};
    ctx.api.sendMessage.mockImplementationOnce(
      () =>
        new Promise<ChatMessage | null>((resolve) => {
          resolveSend = resolve;
        })
    );
    ctx.api.getMessagePage.mockImplementationOnce(
      () =>
        new Promise<ChatMessagePage | null>((resolve) => {
          resolveMessages = resolve;
        })
    );

    const pending = ctx.session.handleSendMessage('c1', 'hello');
    resolveSend(null);
    await vi.waitFor(() => expect(ctx.api.getMessagePage).toHaveBeenCalled());
    ctx.session.reset();
    ctx.state.setMessagesMap(() => ({}));
    resolveMessages(page([
      message({ id: 'server', senderId: 'u1', text: 'hello', isFromMe: true }),
    ]));
    await pending;

    expect(ctx.messagesMap).toEqual({});
    expect(ctx.notify).not.toHaveBeenCalled();
  });

  it('keeps the map empty when a thread load resolves after logout', async () => {
    const ctx = setup();
    let resolveMessages: (value: ChatMessagePage | null) => void = () => {};
    ctx.api.getMessagePage.mockImplementationOnce(
      () =>
        new Promise<ChatMessagePage | null>((resolve) => {
          resolveMessages = resolve;
        })
    );

    const pending = ctx.session.selectConversation('c1');
    ctx.session.reset();
    ctx.state.setMessagesMap(() => ({}));
    resolveMessages(page([message({ id: 'server' })]));
    await pending;

    expect(ctx.messagesMap).toEqual({});
    // The stale fetch must not clear the badge or claim the thread was read.
    expect(ctx.conversations[0].unreadCount).toBe(2);
  });

  it('keeps the map empty when a history reload resolves after logout', async () => {
    const ctx = setup();
    ctx.api.getMessagePage.mockResolvedValueOnce(page([]));
    await ctx.session.selectConversation('c1');

    let resolveMessages: (value: ChatMessagePage | null) => void = () => {};
    ctx.api.getMessagePage.mockImplementationOnce(
      () =>
        new Promise<ChatMessagePage | null>((resolve) => {
          resolveMessages = resolve;
        })
    );

    const pending = ctx.session.reloadConversationMessages('c1', { replace: true });
    ctx.session.reset();
    ctx.state.setMessagesMap(() => ({}));
    resolveMessages(page([message({ id: 'server' })]));
    await pending;

    expect(ctx.messagesMap).toEqual({});
  });
});

describe('wireChatSession', () => {
  it('forwards both socket events and unsubscribes cleanly', () => {
    const ctx = setup();
    let onMessage!: (value: any) => void;
    let onNotification!: (value: any) => void;
    const offMessage = vi.fn();
    const offNotification = vi.fn();
    const socket = {
      onReceiveMessage: vi.fn((handler) => {
        onMessage = handler;
        return offMessage;
      }),
      onNewNotification: vi.fn((handler) => {
        onNotification = handler;
        return offNotification;
      }),
    };
    const cleanup = wireChatSession(socket, ctx.session);
    onMessage({ id: 'm1', conversationId: 'c1', senderId: 'u2', text: 'hi' });
    expect(ctx.messagesMap.c1).toHaveLength(1);
    onNotification({ kind: 'invite_received' });
    expect(ctx.api.getInvites).toHaveBeenCalled();

    cleanup();
    expect(offMessage).toHaveBeenCalled();
    expect(offNotification).toHaveBeenCalled();
  });
});
