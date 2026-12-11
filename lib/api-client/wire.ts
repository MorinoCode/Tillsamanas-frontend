import type { ChatConversation, EventItem, InviteItem, User } from '../types';

/**
 * Wire shapes: the JSON the API sends before the client normalises it.
 *
 * These are compile-time descriptions, not validators. `parse.ts` owns the
 * runtime checks: it rejects a response that is missing a required identity
 * field (`id`, `name`, `title`, `startsAt`, `isVerified`, `isDemo`) before the
 * value is used, and the normalisers repair list fields that older rows stored
 * as strings. A renamed field is caught at runtime, not by the typecheck.
 */

/** A list field may arrive as an array, a JSON string or a comma list. */
export type WireList = string[] | string | null | undefined;

/**
 * A member response. The identity fields are part of the API contract; the
 * list fields are widened because `normalizeUser` accepts both stored shapes.
 */
export type WireUser = Omit<User, 'age' | 'photos' | 'languages' | 'interests'> & {
  age?: number | null;
  photos?: WireList;
  languages?: WireList;
  interests?: WireList;
};

/** An event card. The viewer-specific counters are filled in by the client. */
export type WireEvent = Omit<EventItem, 'attendeeCount' | 'isGoing' | 'attendees'> & {
  attendeeCount?: number;
  isGoing?: boolean;
  attendees?: EventItem['attendees'];
};

export type WireConversation = Omit<ChatConversation, 'participant' | 'lastMessageTime'> & {
  participant: WireUser;
  lastMessageTime?: string | null;
};

export type WireChatMessage = {
  id: string;
  senderId: string;
  text: string;
  createdAt?: string | null;
  timestamp?: string;
  isFromCurrentUser?: boolean;
  clientMessageId?: string | null;
};

export type WireInvite = Omit<InviteItem, 'sender' | 'recipient' | 'timestamp' | 'createdAt'> & {
  sender?: WireUser | null;
  recipient?: WireUser | null;
  timestamp?: string;
  createdAt?: string;
};

/** The block endpoint wraps the blocked member instead of returning a bare user. */
export type WireBlockRow = { user?: WireUser | null };

/**
 * A `receive_message` payload: a chat message plus the raw server timestamps
 * the chat layer reformats for the viewer.
 */
export type SocketRealtimeMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  clientMessageId?: string | null;
  createdAt?: string | null;
  timestamp?: string;
};

/**
 * A notification frame. The server sends only the fields that changed, and the
 * socket adds `kind`. Every field the app reads is listed here.
 */
export type SocketNotificationFrame = {
  kind?: string;
  changeKind?: string;
  eventId?: string;
  messageId?: string;
  conversationId?: string;
  inviteId?: string;
};
