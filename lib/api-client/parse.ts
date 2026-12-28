import type { HomeCard, HomeCardText, HomeMember, HomeMemberText, NotificationItem } from '../types';
import { ApiError, readApiJson } from './errors';
import type {
  WireBlockRow,
  WireChatMessage,
  WireConversation,
  WireEvent,
  WireInvite,
  WireUser,
} from './wire';

/**
 * The JSON boundary.
 *
 * The API is a separate deployment, so its JSON is untrusted even though the
 * compiler knows the expected shape. Every reader below either returns a value
 * it checked or throws `ApiShapeError`. Required identity fields are checked
 * explicitly; presentation fields keep the existing fallbacks in the mappers.
 */

export type JsonRecord = Record<string, unknown>;

/** A response that does not match the expected shape. */
export class ApiShapeError extends ApiError {
  public constructor(
    public readonly path: string,
    expected: string
  ) {
    super(
      'invalid-response',
      `The API response has an unexpected shape at ${path}: expected ${expected}.`
    );
    this.name = 'ApiShapeError';
  }
}

export function asRecord(value: unknown, path: string): JsonRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ApiShapeError(path, 'an object');
  }
  return value as JsonRecord;
}

export function asRecordOrNull(value: unknown): JsonRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

export function asArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new ApiShapeError(path, 'an array');
  return value;
}

export function asString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new ApiShapeError(path, 'a non-empty string');
  }
  return value;
}

/** A flag the UI branches on cannot be invented (for example `isDemo`). */
export function asBoolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') throw new ApiShapeError(path, 'a boolean');
  return value;
}

/** The shared `{ success, message, code, data }` envelope, checked once. */
export interface ApiEnvelope {
  success: boolean;
  message?: string;
  code?: string;
  data: unknown;
  /** The whole body, for fields outside the envelope such as `pagination`. */
  body: JsonRecord;
}

export function asEnvelope(value: unknown, path = 'response'): ApiEnvelope {
  const body = asRecord(value, path);
  return {
    success: body.success === true,
    message: typeof body.message === 'string' ? body.message : undefined,
    code: typeof body.code === 'string' ? body.code : undefined,
    data: body.data,
    body,
  };
}

export async function readApiEnvelope(response: Response): Promise<ApiEnvelope> {
  return asEnvelope(await readApiJson(response));
}

/**
 * A contract break must not look like an empty feed or a signed-out member.
 * The caller still returns its safe failure value, but the mismatch is logged
 * with the field path so it can be traced to the API change that caused it.
 */
export function reportShapeError(error: unknown, context: string): void {
  if (error instanceof ApiShapeError) {
    console.error(`[api] unexpected response while ${context}: ${error.message}`);
  }
}

/**
 * A member must carry an id, a name and the verified flag the hosting gate
 * reads. The remaining fields keep their existing fallbacks in the normaliser.
 */
export function asUser(value: unknown, path = 'user'): WireUser {
  const row = asRecord(value, path);
  asString(row.id, `${path}.id`);
  // OAuth providers (e.g. Apple) may omit a display name on initial creation;
  // allow an empty string so onboarding can collect the real name, while still
  // rejecting missing/non-string values.
  if (typeof row.name !== 'string') {
    throw new ApiShapeError(`${path}.name`, 'a string');
  }
  // The hosting gate reads this flag directly; a missing value must not pass as
  // "unverified" without a trace.
  asBoolean(row.isVerified, `${path}.isVerified`);
  return row as WireUser;
}

/** An event needs an id, a title, a start instant and the demo flag. */
export function asEvent(value: unknown, path = 'event'): WireEvent {
  const row = asRecord(value, path);
  asString(row.id, `${path}.id`);
  asString(row.title, `${path}.title`);
  asString(row.startsAt, `${path}.startsAt`);
  // A sample row rendered as real is exactly what this flag prevents.
  asBoolean(row.isDemo, `${path}.isDemo`);
  return row as WireEvent;
}

export function asChatMessage(value: unknown, path = 'message'): WireChatMessage {
  const row = asRecord(value, path);
  asString(row.id, `${path}.id`);
  asString(row.senderId, `${path}.senderId`);
  asString(row.text, `${path}.text`);
  return row as WireChatMessage;
}

export function asConversation(value: unknown, path = 'conversation'): WireConversation {
  const row = asRecord(value, path);
  asString(row.id, `${path}.id`);
  asUser(row.participant, `${path}.participant`);
  return row as WireConversation;
}

export function asInvite(value: unknown, path = 'invite'): WireInvite {
  const row = asRecord(value, path);
  asString(row.id, `${path}.id`);
  asString(row.type, `${path}.type`);
  asString(row.status, `${path}.status`);
  if (row.sender !== undefined && row.sender !== null) {
    asUser(row.sender, `${path}.sender`);
  }
  if (row.recipient !== undefined && row.recipient !== null) {
    asUser(row.recipient, `${path}.recipient`);
  }
  return row as WireInvite;
}

function text(row: JsonRecord, key: string): string | undefined {
  const value = row[key];
  return typeof value === 'string' ? value : undefined;
}

function asHomeCardText(value: unknown, path: string): HomeCardText {
  const row = asRecord(value, path);
  return {
    title: asString(row.title, `${path}.title`),
    subtitle: text(row, 'subtitle') ?? '',
    description: text(row, 'description') ?? '',
    buttonLabel: asString(row.buttonLabel, `${path}.buttonLabel`),
    stats: asArray(row.stats, `${path}.stats`).map((stat, index) => {
      const fact = asRecord(stat, `${path}.stats[${index}]`);
      return {
        value: asString(fact.value, `${path}.stats[${index}].value`),
        label: text(fact, 'label') ?? '',
      };
    }),
  };
}

export function asHomeCard(value: unknown, path = 'homeCard'): HomeCard {
  const row = asRecord(value, path);
  const content = asRecord(row.content, `${path}.content`);
  const linkUrl = asString(row.linkUrl, `${path}.linkUrl`);
  // The link becomes an href, so no other scheme may reach the page.
  if (!/^(\/(?![\\/])|https:\/\/)/.test(linkUrl)) {
    throw new ApiShapeError(`${path}.linkUrl`, 'a local path or an https address');
  }
  return {
    id: asString(row.id, `${path}.id`),
    imageUrl: asString(row.imageUrl, `${path}.imageUrl`),
    linkUrl,
    content: {
      fa: asHomeCardText(content.fa, `${path}.content.fa`),
      sv: asHomeCardText(content.sv, `${path}.content.sv`),
      en: asHomeCardText(content.en, `${path}.content.en`),
    },
  };
}

function asHomeMemberText(value: unknown, path: string): HomeMemberText {
  const row = asRecord(value, path);
  return {
    name: asString(row.name, `${path}.name`),
    city: asString(row.city, `${path}.city`),
    bio: text(row, 'bio') ?? '',
    interests: asArray(row.interests, `${path}.interests`).map((interest, index) =>
      asString(interest, `${path}.interests[${index}]`)
    ),
  };
}

export function asHomeMember(value: unknown, path = 'homeMember'): HomeMember {
  const row = asRecord(value, path);
  const content = asRecord(row.content, `${path}.content`);
  return {
    id: asString(row.id, `${path}.id`),
    imageUrl: asString(row.imageUrl, `${path}.imageUrl`),
    age: typeof row.age === 'number' ? row.age : null,
    content: {
      fa: asHomeMemberText(content.fa, `${path}.content.fa`),
      sv: asHomeMemberText(content.sv, `${path}.content.sv`),
      en: asHomeMemberText(content.en, `${path}.content.en`),
    },
  };
}

function flag(row: JsonRecord, key: string): boolean | undefined {
  const value = row[key];
  return typeof value === 'boolean' ? value : undefined;
}

export function asNotification(value: unknown, path = 'notification'): NotificationItem {
  const row = asRecord(value, path);
  const data = asRecordOrNull(row.data) ?? {};
  return {
    id: asString(row.id, `${path}.id`),
    // The server owns the enum; an unknown label still renders through the
    // notification card's default branch, so only its string shape is checked.
    type: asString(row.type, `${path}.type`) as NotificationItem['type'],
    data: {
      eventId: text(data, 'eventId'),
      eventTitle: text(data, 'eventTitle'),
      inviteId: text(data, 'inviteId'),
      title: text(data, 'title'),
      changes: Array.isArray(data.changes)
        ? data.changes.filter((change): change is string => typeof change === 'string')
        : undefined,
      cancelled: flag(data, 'cancelled'),
      senderName: text(data, 'senderName'),
      requesterName: text(data, 'requesterName'),
      acceptedByName: text(data, 'acceptedByName'),
      contextTitle: text(data, 'contextTitle'),
      reportId: text(data, 'reportId'),
      requestId: text(data, 'requestId'),
      approved: flag(data, 'approved'),
      reason:
        typeof data.reason === 'string' ? data.reason : data.reason === null ? null : undefined,
    },
    readAt: typeof row.readAt === 'string' ? row.readAt : null,
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
  };
}

/** A block row may omit the blocked member after an erasure. */
export function asBlockRow(value: unknown, path = 'block'): WireBlockRow {
  const row = asRecord(value, path);
  return {
    user:
      row.user !== undefined && row.user !== null
        ? asUser(row.user, `${path}.user`)
        : undefined,
  };
}

export type RsvpStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WAITLISTED';

/** Unknown enum values become null so the UI shows no invented status. */
export function asRsvpStatus(value: unknown): RsvpStatus | null {
  return value === 'PENDING' ||
    value === 'APPROVED' ||
    value === 'REJECTED' ||
    value === 'WAITLISTED'
    ? value
    : null;
}

