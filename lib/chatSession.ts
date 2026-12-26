import type {
  ChatConversation,
  ChatMessage,
  ChatMessagePage,
  ChatMessagePageOptions,
  InviteItem,
} from './types';
import {
  MessageDeduper,
  applyIncomingConversation,
  applyOptimisticSend,
  mergeMessages,
  restoreConversation,
  snapshotConversation,
} from './chatState';
import { formatMessageTime } from './time';

/**
 * The owner of the chat session wiring: conversation rooms, invitation
 * notifications, opening a thread (history + read marker), live messages and
 * sending with rollback.
 *
 * `AppContext` only supplies the browser adapters (the HTTP client, the socket
 * service and React setters). The regression suite builds this same class with
 * test adapters, so the checked-in tests exercise the shipped wiring instead of
 * a copy of it.
 */

/** Per-thread paging state the chat screen reads to offer "load older". */
export interface ChatPageInfo {
  hasMore: boolean;
  nextCursor: string | null;
}

export interface ChatSessionApi {
  getConversations(): Promise<ChatConversation[] | null>;
  getInvites(): Promise<{ received: InviteItem[]; sent: InviteItem[] } | null>;
  getMessagePage(
    conversationId: string,
    options?: ChatMessagePageOptions
  ): Promise<ChatMessagePage | null>;
  sendMessage(
    conversationId: string,
    text: string,
    clientMessageId?: string
  ): Promise<ChatMessage | null>;
}

export interface ChatSessionTransport {
  joinConversation(conversationId: string): void;
}

/**
 * The payload of a `receive_message` socket event: a ChatMessage plus the raw
 * server timestamps the API client uses to reformat the time locally.
 */
export interface RealtimeChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  clientMessageId?: string | null;
  createdAt?: string | null;
  timestamp?: string;
}

export interface ChatSessionState {
  getConversations(): ChatConversation[];
  setConversations(updater: (previous: ChatConversation[]) => ChatConversation[]): void;
  setInvites(
    updater: (previous: { received: InviteItem[]; sent: InviteItem[] }) => {
      received: InviteItem[];
      sent: InviteItem[];
    }
  ): void;
  setActiveConvId(conversationId: string | null): void;
  setMessagesMap(
    updater: (previous: Record<string, ChatMessage[]>) => Record<string, ChatMessage[]>
  ): void;
  setMessagePages(
    updater: (previous: Record<string, ChatPageInfo>) => Record<string, ChatPageInfo>
  ): void;
}

export interface ChatSessionScheduler {
  setTimeout(callback: () => void, delayMs: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface ChatSessionSocket {
  onReceiveMessage(handler: (message: RealtimeChatMessage) => void): () => void;
  onNewNotification(handler: (notification: ChatNotification) => void): () => void;
}

/**
 * Attach a controller to a socket. Exported so the provider glue itself can be
 * imported and tested: `AppContext` calls exactly this, and the suite drives it
 * with a fake socket to prove messages/notifications reach the controller.
 */
export function wireChatSession(socket: ChatSessionSocket, session: ChatSession): () => void {
  const offMessage = socket.onReceiveMessage((message) =>
    session.handleIncomingMessage(message)
  );
  const offNotification = socket.onNewNotification((notification) =>
    session.handleNotification(notification)
  );
  return () => {
    offMessage();
    offNotification();
  };
}

export interface ChatSessionOptions {
  api: ChatSessionApi;
  transport: ChatSessionTransport;
  state: ChatSessionState;
  getCurrentUserId: () => string;
  /** True while the chat screen is the current route, so an open thread counts as read. */
  isChatRoute: () => boolean;
  notify: (message: string, type?: 'success' | 'error') => void;
  /** Localized "message not sent" toast, resolved at call time so a language switch applies. */
  sendFailedMessage: () => string;
  /** Localized "could not load older messages" toast. */
  loadOlderFailedMessage: () => string;
  newClientMessageId?: () => string;
  now?: () => Date;
  scheduler?: ChatSessionScheduler;
  readSyncDelayMs?: number;
}

export interface ChatNotification {
  kind?: string;
  [key: string]: unknown;
}

const browserScheduler: ChatSessionScheduler = {
  setTimeout: (callback, delayMs) => setTimeout(callback, delayMs),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

const READ_SYNC_DELAY_MS = 1500;

function createClientMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `m_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export class ChatSession {
  private activeConversationId: string | null = null;
  private loadedConversationIds = new Set<string>();
  private knownConversationIds = new Set<string>();
  private pageInfo = new Map<string, ChatPageInfo>();
  private loadingOlder = new Set<string>();
  /** Bumped when a thread is invalidated so an in-flight page cannot restore it. */
  private invalidationEpochs = new Map<string, number>();
  private deduper = new MessageDeduper();
  /** Bumped on reset so work that started under the previous user cannot write state. */
  private generation = 0;
  private readSyncHandle: unknown = null;
  private pendingReadSyncs = new Set<string>();

  constructor(private readonly options: ChatSessionOptions) {}

  /** Forget everything tied to the previous user (logout or account switch). */
  reset(): void {
    this.generation += 1;
    this.cancelReadSync();
    this.activeConversationId = null;
    // Keep React's active id in step with the controller's; otherwise a stale
    // id from the previous account survives the reset.
    this.options.state.setActiveConvId(null);
    this.loadedConversationIds.clear();
    this.knownConversationIds.clear();
    this.pageInfo.clear();
    this.loadingOlder.clear();
    this.invalidationEpochs.clear();
    this.pendingReadSyncs.clear();
    // The screen reads a mirrored copy; clearing only the controller's map
    // would leave a stale "load older" control for the previous account.
    this.options.state.setMessagePages(() => ({}));
    this.deduper = new MessageDeduper();
  }

  /** Stop pending timers without making the controller unusable (Strict Mode remounts). */
  dispose(): void {
    this.cancelReadSync();
  }

  /**
   * Store the conversation list and make sure this socket is in every thread's
   * room. Without the join, `receive_message` broadcasts (which target
   * `conv_<id>`) never reach the browser at all.
   */
  applyConversations(conversations: ChatConversation[]): void {
    this.options.state.setConversations(() => conversations);
    this.knownConversationIds = new Set(conversations.map((conversation) => conversation.id));
    conversations.forEach((conversation) =>
      this.options.transport.joinConversation(conversation.id)
    );
  }

  async refreshConversations(): Promise<ChatConversation[] | null> {
    const generation = this.generation;
    const conversations = await this.options.api.getConversations();
    // A reset (sign-out or account switch) while the request was in flight
    // owns the state now; the previous member's list must not be applied.
    if (generation !== this.generation) return null;
    // `null` means the request failed: keep the list that is already on screen.
    if (conversations) this.applyConversations(conversations);
    return conversations;
  }

  /** Re-fetch an open thread after a moderator restores a hidden message. */
  async reloadConversationMessages(
    conversationId: string,
    options: { replace?: boolean } = {}
  ): Promise<void> {
    // A closed thread may still hold the cache entry that removed the hidden
    // message. Invalidate it so the next open refetches the restored history;
    // do not call GET now because that would mark the thread read.
    if (this.activeConversationId !== conversationId) {
      this.loadedConversationIds.delete(conversationId);
      return;
    }
    const generation = this.generation;
    const page = await this.options.api.getMessagePage(conversationId);
    if (page === null || generation !== this.generation) return;
    // A replacing reload shows the newest page again, so older pages that were
    // loaded before are gone and the cursor must move back to that page.
    if (options.replace) this.rememberPage(conversationId, page);
    this.options.state.setMessagesMap((previous) => ({
      ...previous,
      [conversationId]: options.replace
        ? page.messages
        : mergeMessages(page.messages, previous[conversationId] || []),
    }));
  }

  /** Re-fetch the thread that is currently open after event moderation. */
  async reloadActiveConversationMessages(): Promise<void> {
    if (this.activeConversationId) {
      await this.reloadConversationMessages(this.activeConversationId, { replace: true });
    }
  }

  /**
   * Evict only the history caches tied to a hidden event. The moderator signal
   * is global so invite recipients and profile viewers refresh too, but wiping
   * every unrelated thread would be a needless loss of open-chat state.
   */
  invalidateEvent(eventId: string): void {
    const affected = new Set(
      this.options.state
        .getConversations()
        .filter((conversation) => conversation.eventId === eventId)
        .map((conversation) => conversation.id)
    );
    if (affected.size === 0) return;
    affected.forEach((id) => {
      this.loadedConversationIds.delete(id);
      this.pageInfo.delete(id);
      this.invalidationEpochs.set(id, (this.invalidationEpochs.get(id) ?? 0) + 1);
    });
    this.options.state.setMessagesMap((previous) => {
      const next = { ...previous };
      affected.forEach((id) => delete next[id]);
      return next;
    });
    this.options.state.setMessagePages((previous) => {
      const next = { ...previous };
      affected.forEach((id) => delete next[id]);
      return next;
    });
  }

  /**
   * The initial-load path: take an already fetched list, join every room and
   * open the first thread. `loadData` and a fresh login both call this, so the
   * first thread is opened exactly like every later sidebar selection.
   */
  async openLoadedConversations(conversations: ChatConversation[]): Promise<void> {
    this.applyConversations(conversations);
    const first = conversations[0];
    if (first) await this.selectConversation(first.id);
  }

  async refreshInvites(): Promise<{ received: InviteItem[]; sent: InviteItem[] } | null> {
    const generation = this.generation;
    const invites = await this.options.api.getInvites();
    if (generation !== this.generation) return null;
    if (invites) this.options.state.setInvites(() => invites);
    return invites;
  }

  /**
   * Opening a thread is the client-side "read" event: join its room and load
   * this thread's history (once; a failed load is retried on the next open).
   *
   * The badge is cleared only after the history actually loaded. Clearing it
   * before the GET would claim the thread was read even when the request
   * failed, with the server still counting the messages as unread. A thread
   * whose history is cached is normally already read; if it still has unread
   * (a message arrived while it was closed), it is fetched again so the read
   * marker is persisted — otherwise the badge would return on the next reload.
   * A failed live read-sync also marks the thread, so the next open retries it.
   */
  async selectConversation(conversationId: string | null): Promise<void> {
    this.activeConversationId = conversationId;
    this.options.state.setActiveConvId(conversationId);
    if (!conversationId) return;

    this.options.transport.joinConversation(conversationId);

    const alreadyLoaded = this.loadedConversationIds.has(conversationId);
    const localUnread =
      this.options.state
        .getConversations()
        .find((conversation) => conversation.id === conversationId)?.unreadCount || 0;
    const readSyncPending = this.pendingReadSyncs.has(conversationId);

    // Cached, already read and no failed read-sync to retry: nothing to do.
    if (alreadyLoaded && localUnread === 0 && !readSyncPending) return;

    if (!alreadyLoaded) this.loadedConversationIds.add(conversationId);

    const generation = this.generation;
    const page = await this.options.api.getMessagePage(conversationId);
    // A logout (or account switch) during the fetch already cleared the map;
    // this history belongs to the previous user.
    if (generation !== this.generation) return;
    if (page === null) {
      // Do not cache the failure and do not claim the thread was read. A pending
      // read-sync stays pending so the next open retries it.
      if (!alreadyLoaded) this.loadedConversationIds.delete(conversationId);
      return;
    }

    // The first page is the only page whose cursor describes the whole cache;
    // a refetch of a cached thread must keep the cursor for its older pages.
    if (!alreadyLoaded) this.rememberPage(conversationId, page);
    const messages = page.messages;

    this.pendingReadSyncs.delete(conversationId);
    // The GET marked this thread's unread messages read and the thread is now
    // selected, so its badge is stale. Clear it to zero rather than subtracting
    // the count captured before the request: a socket message that landed while
    // the fetch was in flight belongs to the loaded, visible thread and must not
    // leave the badge stuck at unread.
    this.options.state.setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === conversationId
          ? { ...conversation, unreadCount: 0 }
          : conversation
      )
    );
    this.options.state.setMessagesMap((previous) => ({
      ...previous,
      [conversationId]: mergeMessages(messages, previous[conversationId] || []),
    }));
  }

  /**
   * Fetch one older page for a loaded thread. The fetched rows go in front of
   * the cache. A failed page keeps the cursor so the member can retry; a page
   * with no older rows clears the control.
   */
  async loadOlderMessages(conversationId: string): Promise<boolean> {
    const info = this.pageInfo.get(conversationId);
    if (!info || !info.hasMore || !info.nextCursor) return false;
    if (this.loadingOlder.has(conversationId)) return false;

    this.loadingOlder.add(conversationId);
    try {
      const generation = this.generation;
      const invalidation = this.invalidationEpochs.get(conversationId) ?? 0;
      const page = await this.options.api.getMessagePage(conversationId, {
        before: info.nextCursor,
      });
      // A logout during the fetch cleared the cache; do not put the previous
      // account's history back into the new session.
      if (generation !== this.generation) return false;
      // A moderator hide/restore cleared this thread while the page was in
      // flight; its rows and cursor are stale.
      if ((this.invalidationEpochs.get(conversationId) ?? 0) !== invalidation) {
        return false;
      }
      if (page === null) {
        this.options.notify(this.options.loadOlderFailedMessage(), 'error');
        return false;
      }
      this.options.state.setMessagesMap((previous) => ({
        ...previous,
        [conversationId]: mergeMessages(page.messages, previous[conversationId] || []),
      }));
      this.rememberPage(conversationId, page);
      return true;
    } finally {
      this.loadingOlder.delete(conversationId);
    }
  }

  handleIncomingMessage(message: RealtimeChatMessage | null | undefined): void {
    if (!message || !message.conversationId) return;

    // A duplicate delivery (React Strict Mode mounts the provider twice in
    // development, HMR re-runs effects, or the server echoes a retried send)
    // must not count as a second unread message.
    if (!this.deduper.accept(message)) return;

    const conversationId = message.conversationId;
    const isOwnMessage = message.senderId === this.options.getCurrentUserId();
    const isOpenHere =
      this.options.isChatRoute() && this.activeConversationId === conversationId;
    const time = formatMessageTime(message.createdAt, message.timestamp);

    this.options.state.setMessagesMap((previous) => {
      const current = previous[conversationId] || [];
      const duplicate = current.some(
        (existing) =>
          (message.id && existing.id === message.id) ||
          (message.clientMessageId &&
            existing.clientMessageId === message.clientMessageId &&
            existing.senderId === message.senderId)
      );
      if (duplicate) return previous;

      return {
        ...previous,
        [conversationId]: [
          ...current,
          {
            id: message.id,
            conversationId,
            senderId: message.senderId,
            text: message.text,
            time,
            createdAt: message.createdAt || undefined,
            isFromMe: isOwnMessage,
            clientMessageId: message.clientMessageId || undefined,
          },
        ],
      };
    });

    // A message can belong to a thread this device has not loaded yet (for
    // example the other person just accepted an invite), so pull the list.
    if (!this.knownConversationIds.has(conversationId)) {
      void this.refreshConversations();
    }

    this.options.state.setConversations((previous) =>
      applyIncomingConversation(previous, message, { isOwnMessage, isOpenHere, time })
    );

    // Reading a thread is a side effect of GET messages, so while it is open
    // sync that (debounced) or a reload resurrects the unread badge.
    if (isOpenHere && !isOwnMessage) this.scheduleReadSync(conversationId);
  }

  /**
   * Invitations are not delivered through conversation rooms, so pull both
   * lists when the other side sends or accepts one.
   */
  handleNotification(notification: ChatNotification | null | undefined): void {
    const kind = notification?.kind;
    if (kind !== 'invite_received' && kind !== 'invite_accepted') return;
    void this.refreshInvites();
    void this.refreshConversations();
  }

  async handleSendMessage(conversationId: string, text: string): Promise<boolean> {
    const generation = this.generation;
    const clientMessageId = this.options.newClientMessageId?.() ?? createClientMessageId();
    const nowDate = this.options.now?.() ?? new Date();
    const optimisticMessage: ChatMessage = {
      id: clientMessageId,
      clientMessageId,
      conversationId,
      senderId: this.options.getCurrentUserId(),
      text,
      time: nowDate.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      createdAt: nowDate.toISOString(),
      isFromMe: true,
    };

    // Snapshot before the optimistic write so a failed send can put the sidebar
    // back exactly as it was (the bubble used to disappear while the unsent
    // text stayed as the conversation preview).
    const previousConversation = this.options.state
      .getConversations()
      .find((conversation) => conversation.id === conversationId);
    const snapshot = previousConversation ? snapshotConversation(previousConversation) : null;

    this.options.state.setMessagesMap((previous) => ({
      ...previous,
      [conversationId]: [...(previous[conversationId] || []), optimisticMessage],
    }));
    this.options.state.setConversations((previous) =>
      applyOptimisticSend(previous, conversationId, text)
    );

    // REST is the single source of truth for sending; the socket only receives.
    const saved = await this.options.api.sendMessage(conversationId, text, clientMessageId);
    // The map was cleared by logout while the POST was in flight; do not put the
    // saved bubble (or an empty key) back into the new session.
    if (generation !== this.generation) return false;
    if (saved) {
      this.options.state.setMessagesMap((previous) => ({
        ...previous,
        [conversationId]: (previous[conversationId] || []).map((message) =>
          message.id === optimisticMessage.id ? saved : message
        ),
      }));
      return true;
    }

    // A bubble that never reached the server must not keep looking delivered.
    this.options.state.setMessagesMap((previous) => ({
      ...previous,
      [conversationId]: (previous[conversationId] || []).filter(
        (message) => message.id !== optimisticMessage.id
      ),
    }));
    this.options.state.setConversations((previous) =>
      restoreConversation(previous, snapshot, text)
    );

    // A failed response is not proof the POST did not commit (a timeout after
    // the write returns null). Resync; when the message is there, treat it as
    // delivered and repair the sidebar preview, which otherwise stays stale
    // until the next echo or refresh.
    const page = await this.options.api.getMessagePage(conversationId);
    if (generation !== this.generation) return false;
    const messages = page ? page.messages : null;
    const committed =
      messages?.find(
        (message) =>
          message.clientMessageId === clientMessageId &&
          message.senderId === optimisticMessage.senderId
      ) ?? null;

    if (messages) {
      this.options.state.setMessagesMap((previous) => ({
        ...previous,
        [conversationId]: mergeMessages(
          messages,
          (previous[conversationId] || []).filter(
            (message) => message.id !== optimisticMessage.id
          )
        ),
      }));
    }

    // The resync's history is authoritative for the preview, but only if no
    // newer activity (a socket message, another device) changed the row while
    // the fetch was in flight. In that case the row no longer shows the
    // restored snapshot and that newer text must win.
    const newest = messages && messages.length > 0 ? messages[messages.length - 1] : null;
    const snapshotPreview = snapshot ? snapshot.lastMessage : null;
    if (newest && snapshotPreview !== null) {
      this.options.state.setConversations((previous) =>
        previous.map((conversation) =>
          conversation.id === conversationId && conversation.lastMessage === snapshotPreview
            ? {
                ...conversation,
                lastMessage: newest.text,
                lastMessageTime: newest.time,
              }
            : conversation
        )
      );
    }

    // A committed send was delivered, even if newer activity owns the preview;
    // only a send that is absent from the resynced history failed.
    if (!committed) {
      this.options.notify(this.options.sendFailedMessage(), 'error');
      return false;
    }
    return true;
  }

  private scheduleReadSync(conversationId: string): void {
    this.cancelReadSync();
    this.pendingReadSyncs.add(conversationId);
    const scheduler = this.options.scheduler ?? browserScheduler;
    this.readSyncHandle = scheduler.setTimeout(() => {
      this.readSyncHandle = null;
      void this.persistReadMarker(conversationId);
    }, this.options.readSyncDelayMs ?? READ_SYNC_DELAY_MS);
  }

  /**
   * Loading the thread persists the read marker on the server. A failure keeps
   * the conversation pending so the next open refetches instead of
   * early-returning on the locally-cleared unread count.
   */
  private async persistReadMarker(conversationId: string): Promise<void> {
    const page = await this.options.api.getMessagePage(conversationId);
    if (page !== null) this.pendingReadSyncs.delete(conversationId);
  }

  /** Mirror a page's cursor into the state the chat screen reads. */
  private rememberPage(conversationId: string, page: ChatMessagePage): void {
    const info: ChatPageInfo = { hasMore: page.hasMore, nextCursor: page.nextCursor };
    this.pageInfo.set(conversationId, info);
    this.options.state.setMessagePages((previous) => ({
      ...previous,
      [conversationId]: info,
    }));
  }

  private cancelReadSync(): void {
    if (this.readSyncHandle === null) return;
    (this.options.scheduler ?? browserScheduler).clearTimeout(this.readSyncHandle);
    this.readSyncHandle = null;
  }
}
