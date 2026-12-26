import type { ChatConversation, ChatMessage } from './types';
import { formatMessageTime } from './time';
import { pathWithoutLocale } from './routes';

/**
 * Pure client-state transitions for chat and RSVP.
 *
 * These live outside AppContext so they can be exercised directly by the
 * regression suite (`npm run test:regression` in `backend/`). The provider uses
 * exactly these functions, so a passing test describes the shipped behavior.
 */

// ---------------------------------------------------------------------------
// RSVP
// ---------------------------------------------------------------------------

export interface RsvpSnapshot {
  isGoing: boolean;
  attendeeCount: number;
}

/**
 * Optimistic RSVP flip plus the exact state to restore if the request fails.
 * The rollback value is a copy of the input, not a recomputation: recomputing
 * from `!isGoing` left the count off by two.
 */
export function rsvpOptimisticUpdate(snapshot: RsvpSnapshot): {
  next: RsvpSnapshot;
  rollback: RsvpSnapshot;
} {
  const next: RsvpSnapshot = {
    isGoing: !snapshot.isGoing,
    attendeeCount: snapshot.isGoing
      ? Math.max(0, snapshot.attendeeCount - 1)
      : snapshot.attendeeCount + 1,
  };

  return {
    next,
    rollback: { isGoing: snapshot.isGoing, attendeeCount: snapshot.attendeeCount },
  };
}

// ---------------------------------------------------------------------------
// Sending a message
// ---------------------------------------------------------------------------

export interface ConversationSnapshot {
  id: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
}

export function snapshotConversation(conversation: ChatConversation): ConversationSnapshot {
  return {
    id: conversation.id,
    lastMessage: conversation.lastMessage,
    lastMessageTime: conversation.lastMessageTime,
    unreadCount: conversation.unreadCount,
  };
}

/** Show the text in the sidebar immediately, before the POST resolves. */
export function applyOptimisticSend(
  conversations: ChatConversation[],
  conversationId: string,
  text: string
): ChatConversation[] {
  return conversations.map((conversation) =>
    conversation.id === conversationId
      ? { ...conversation, lastMessage: text, lastMessageTime: formatMessageTime() }
      : conversation
  );
}

/**
 * Undo a failed optimistic send. `optimisticText` protects a message that
 * arrived from the other side while the request was in flight: if the row no
 * longer shows the text we optimistically wrote, newer activity wins and the
 * snapshot is not applied.
 */
export function restoreConversation(
  conversations: ChatConversation[],
  snapshot: ConversationSnapshot | null,
  optimisticText: string
): ChatConversation[] {
  if (!snapshot) return conversations;

  return conversations.map((conversation) =>
    conversation.id === snapshot.id && conversation.lastMessage === optimisticText
      ? { ...conversation, ...snapshot }
      : conversation
  );
}

// ---------------------------------------------------------------------------
// Incoming realtime messages
// ---------------------------------------------------------------------------

export function messageDedupeKey(message: {
  id?: string | null;
  clientMessageId?: string | null;
  senderId?: string | null;
}): string | null {
  if (message.id) return `id:${message.id}`;
  if (message.clientMessageId) return `client:${message.senderId}:${message.clientMessageId}`;
  return null;
}

/**
 * Remembers which deliveries were already applied. React Strict Mode mounts
 * the provider twice in development, HMR re-runs effects, and a retried send
 * can be echoed again; none of those may bump the unread badge twice.
 */
export class MessageDeduper {
  private keys = new Set<string>();

  constructor(private readonly limit = 2000) {}

  accept(message: {
    id?: string | null;
    clientMessageId?: string | null;
    senderId?: string | null;
  }): boolean {
    const key = messageDedupeKey(message);
    if (!key) return false;
    if (this.keys.has(key)) return false;

    // Bounded memory on a long-lived session. Clearing can let a very old
    // duplicate through once, which is harmless compared to growing forever.
    // (`>` keeps the exact boundary the inline provider logic had.)
    if (this.keys.size > this.limit) this.keys.clear();

    this.keys.add(key);
    return true;
  }

  get size(): number {
    return this.keys.size;
  }
}

/**
 * Apply one (already deduped) realtime message to the conversation list.
 * The badge only grows for a thread that is not open on this device, and the
 * sender's own echo never counts as unread.
 */
export function applyIncomingConversation(
  conversations: ChatConversation[],
  message: { conversationId: string; text: string },
  options: { isOwnMessage: boolean; isOpenHere: boolean; time: string }
): ChatConversation[] {
  return conversations.map((conversation) =>
    conversation.id === message.conversationId
      ? {
          ...conversation,
          lastMessage: message.text,
          lastMessageTime: options.time,
          unreadCount:
            options.isOwnMessage || options.isOpenHere
              ? 0
              : (conversation.unreadCount || 0) + 1,
        }
      : conversation
  );
}

/**
 * Merge a freshly fetched history with messages already on screen (optimistic
 * bubbles or socket echoes). The fetched copy wins over an optimistic twin with
 * the same `clientMessageId`; anything that exists only on screen is appended.
 */
export function mergeMessages(fetched: ChatMessage[], existing: ChatMessage[]): ChatMessage[] {
  const seen = new Set<string>();
  const keyOf = (message: ChatMessage) =>
    message.clientMessageId
      ? `c:${message.senderId}:${message.clientMessageId}`
      : `i:${message.id}`;

  const merged: ChatMessage[] = [];
  for (const message of [...fetched, ...existing]) {
    const key = keyOf(message);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(message);
  }
  // When every row carries an ISO creation timestamp (all live API/socket rows
  // do), sort chronologically so resyncing the newest page never places newer
  // messages ahead of already-loaded older pages.
  if (merged.length > 1 && merged.every((message) => typeof message.createdAt === 'string')) {
    merged.sort((a, b) => {
      const diff = Date.parse(a.createdAt!) - Date.parse(b.createdAt!);
      if (Number.isFinite(diff) && diff !== 0) return diff;
      return a.id.localeCompare(b.id);
    });
  }
  return merged;
}

/**
 * The conversation to re-read when the chat route becomes current again.
 *
 * A message received while another page was open leaves the still-selected
 * thread unread even though it is about to be visible again, so the route entry
 * must re-run the open/read path. Mounting on /chat and re-rendering /chat for
 * an active-id change are not route entries and must not refetch.
 */
export function activeThreadToReopen(
  previousPathname: string,
  pathname: string,
  activeConversationId: string | null
): string | null {
  if (pathWithoutLocale(pathname) !== '/chat' || pathWithoutLocale(previousPathname) === '/chat') {
    return null;
  }
  return activeConversationId;
}
