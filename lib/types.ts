export interface User {
  id: string;
  email?: string;
  phone?: string;
  name: string;
  /** Null until the member states it; never an invented default. */
  age: number | null;
  city: string;
  avatarUrl: string;
  photos?: string[];
  bio: string;
  interests: string[];
  languages: string[];
  isVerified: boolean;
  distanceKm?: number | null;
  isPrivateMode?: boolean;
  isHosting?: boolean;
  isBlockedByMe?: boolean;
  emailNotifications?: boolean;
  eventReminders?: boolean;
  weeklyDigest?: boolean;
  locale?: 'fa' | 'sv' | 'en';
  guidelinesVersion?: string | null;
  guidelinesAcceptedAt?: string | null;
  canHostOverride?: boolean;
  /** Official Tillsamanas host: may publish in the exclusive category. */
  canHostExclusive?: boolean;
  /** The account was erased; only non-personal history remains. */
  deleted?: boolean;
  currentEventName?: string;
  eventsJoinedCount?: number;
  onboardingCompletedAt?: string | null;
  hasPassword?: boolean;
  missingProfileFields?: Array<'name' | 'age' | 'city' | 'interests'>;
  profileComplete?: boolean;
}

export interface EventItem {
  id: string;
  title: string;
  persianTitle?: string;
  category: 'EXCLUSIVE' | 'CULTURE' | 'PARTY' | 'NIGHTLIFE' | 'GAMES' | 'SPORTS' | 'FIKA' | string;
  /** ISO instant of the start, in UTC. Render with lib/time, never raw. */
  startsAt: string;
  endsAt?: string | null;
  city: string;
  venue: string;
  /** Public neighbourhood/area; safe for anonymous cards and ICS. */
  publicArea?: string;
  joinPolicy?: 'OPEN' | 'APPROVAL' | 'INVITE_ONLY';
  /** Only present for the host or an approved attendee. */
  privateVenue?: string | null;
  privateDetails?: string | null;
  swishNumber?: string | null;
  swishRecipient?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  rsvpStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WAITLISTED' | null;
  isBookmarked?: boolean;
  /** Requests waiting for the host, only in the host's own event list. */
  pendingRequests?: number;
  priceSEK: number;
  isFree: boolean;
  imageUrl: string;
  description: string;
  isGoing: boolean;
  attendeeCount: number;
  attendeeAvatars?: string[];
  hostName?: string;
  hostId?: string;
  hostAvatar?: string;
  hostIsVerified?: boolean;
  spotsLeft?: number | null;
  /**
   * Seeded sample row. Required, not optional: a surface that forgets the field
   * must fail the typecheck instead of silently rendering sample content as real.
   */
  isDemo: boolean;
  /** Set when the host cancelled; every join control must disappear. */
  cancelledAt?: string | null;
  cancelledReason?: string | null;
  hostDeleted?: boolean;
  updatedAt?: string;
  isHost?: boolean;
  isBlocked?: boolean;
  attendees?: EventAttendee[];
}

export interface EventAttendeeContext {
  bio: string;
  interests: string[];
  languages: string[];
  city: string;
  /** ISO instant; rendered as member since. */
  memberSince: string;
  hostedEventCount: number;
  /** Currently approved RSVP rows, not attendance history. */
  approvedRsvpCount: number;
  /** Total mutual current events, before the short display list is capped. */
  sharedEventCount: number;
  /** Current events where both the host and the guest participate. */
  sharedEvents: Array<{ id: string; title: string; startsAt: string }>;
  /**
   * Append-only join/cancel facts, host-only. Present for a pending request;
   * absent on older payloads, so the UI treats it as optional.
   */
  attendance?: {
    joined: number;
    cancelled: number;
    lateCancelled: number;
    recent: Array<{ startsAt: string; createdAt: string; leadMinutes: number | null }>;
  };
}

export interface EventAttendee {
  id: string;
  name: string;
  age: number | null;
  avatarUrl: string;
  isVerified: boolean;
  deleted: boolean;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WAITLISTED';
  decidedAt?: string | null;
  checkedInAt?: string | null;
  /** Host-authored reason, kept on the current decision row. */
  decisionReason?: string | null;
  /** Host-only, and only present for a pending request. */
  context?: EventAttendeeContext;
}

export interface InvitePlan {
  type: string; // 'Coffee / Fika', 'Drink / Mingle', etc.
  when: string; // 'This weekend', 'Next week', etc.
  location: string;
  note?: string;
}

export interface InviteItem {
  id: string;
  type: 'EVENT' | 'PLAN';
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  timestamp?: string;
  /** Server creation time; the card formats it for the viewer's locale. */
  createdAt?: string;
  sender?: User;
  recipient?: User;
  event?: Partial<EventItem> | null;
  plan?: InvitePlan | null;
}

export interface EventChatMessageItem {
  id: string;
  eventId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderDeleted?: boolean;
  text: string;
  clientMessageId?: string | null;
  channel?: EventMessageChannel;
  /** A server notice instead of a member's words; `text` is empty then. */
  systemType?: 'GUEST_JOINED' | 'EVENT_CHANGED' | 'EVENT_CANCELLED' | null;
  /** What changed, for EVENT_CHANGED: `time`, `place` or `time,place`. */
  systemDetail?: string | null;
  editedAt?: string | null;
  deleted?: boolean;
  replyTo?: { id: string; senderName: string | null; text: string; deleted: boolean } | null;
  createdAt: string;
}

/** CHAT is for the host and approved guests, PUBLIC for every member. */
export type EventMessageChannel = 'CHAT' | 'PUBLIC';

export type MyEventsTab = 'going' | 'hosting' | 'waiting' | 'saved' | 'past';

export interface EventChatPage {
  eventId: string;
  archived: boolean;
  /** The member silenced message notifications for this event. */
  muted: boolean;
  hasMore: boolean;
  nextCursor: string | null;
  messages: EventChatMessageItem[];
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  time: string;
  /** ISO creation timestamp used to keep merged pages in chronological order. */
  createdAt?: string;
  isFromMe: boolean;
  isRead?: boolean;
  isPending?: boolean;
  // Stable client id: dedupes the socket echo and makes retries idempotent.
  clientMessageId?: string;
}

/**
 * One page of thread history. The API returns the newest page in
 * chronological order, plus the cursor for the page before it.
 */
export interface ChatMessagePage {
  messages: ChatMessage[];
  hasMore: boolean;
  /** Pass this as `before` to fetch the next older page; null stops paging. */
  nextCursor: string | null;
}

export interface ChatMessagePageOptions {
  /** Page size; the API clamps it to 1–100. */
  limit?: number;
  /** Fetch rows created before this ISO instant (the previous page cursor). */
  before?: string | null;
}

export interface ChatConversation {
  id: string;
  participant: User;
  /** The other participant erased their account; history is read-only. */
  participantDeleted?: boolean;
  contextType: 'EVENT' | 'PLAN' | string;
  contextTitle: string;
  /** Set when this thread was opened by an event invitation. */
  eventId?: string | null;
  /** The thread was opened from a seeded sample event: label it as demo data. */
  isDemo: boolean;
  isBlocked?: boolean;
  blockedByMe?: boolean;
  blockedMe?: boolean;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
}

export type ReportTargetType = 'PROFILE' | 'MESSAGE' | 'EVENT';

export type ReportReason =
  | 'HARASSMENT'
  | 'SPAM'
  | 'FAKE_PROFILE'
  | 'INAPPROPRIATE_CONTENT'
  | 'SAFETY_RISK'
  | 'OTHER';

export interface ActiveSession {
  id: string;
  lastUsedAt: string;
  userAgent: string | null;
  current: boolean;
}

export interface NotificationItem {
  id: string;
  type:
    | 'EVENT_UPDATED'
    | 'EVENT_CANCELLED'
    | 'INVITE_RECEIVED'
    | 'INVITE_ACCEPTED'
    | 'EVENT_RSVP_REQUESTED'
    | 'EVENT_RSVP_APPROVED'
    | 'EVENT_RSVP_REJECTED'
    | 'EVENT_WAITLIST_PROMOTED'
    | 'HOST_NEW_EVENT'
    | 'EVENT_MESSAGE_REPLY'
    | 'EVENT_HOST_MESSAGE'
    | 'EVENT_COMMENT'
    | 'EVENT_GUEST_REMOVED'
    | 'REPORT_RESOLVED'
    | 'REPORT_DISMISSED'
    | 'HOST_REVIEW_APPROVED'
    | 'HOST_REVIEW_REJECTED';
  data: {
    eventId?: string;
    eventTitle?: string;
    inviteId?: string;
    title?: string;
    changes?: string[];
    cancelled?: boolean;
    senderName?: string;
    /** Present on an EVENT_RSVP_REQUESTED notice for the host. */
    requesterName?: string;
    acceptedByName?: string;
    contextTitle?: string;
    reportId?: string;
    requestId?: string;
    approved?: boolean;
    /** Host-authored decision reason, delivered only to the guest. */
    reason?: string | null;
  };
  readAt: string | null;
  createdAt: string;
}

/** One card of the home page carousel, written in the admin panel. */
export interface HomeCard {
  id: string;
  imageUrl: string;
  /** A path on this site, or an https address. */
  linkUrl: string;
  content: Record<'fa' | 'sv' | 'en', HomeCardText>;
}

/** All a guest is sent about a real member: `name` is the first name only. */
export interface MemberPreview {
  name: string;
  avatarUrl: string;
  city: string;
  interests: string[];
}

/** A home page member card. Written in the admin panel, never a real `User`. */
export interface HomeMember {
  id: string;
  imageUrl: string;
  age: number | null;
  content: Record<'fa' | 'sv' | 'en', HomeMemberText>;
}

export interface HomeMemberText {
  name: string;
  city: string;
  bio: string;
  interests: string[];
}

export interface HomeCardText {
  title: string;
  subtitle: string;
  description: string;
  buttonLabel: string;
  stats: Array<{ value: string; label: string }>;
}
