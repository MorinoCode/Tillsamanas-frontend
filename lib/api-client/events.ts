import type { Language } from '../i18n';
import type {
  EventChatMessageItem,
  EventChatPage,
  EventItem,
  EventMessageChannel,
  MyEventsTab,
} from '../types';
import type { ApiTransportPort } from './core';
import { toEventCard, toEventDetail } from './map';
import {
  asEvent,
  asRecordOrNull,
  asRsvpStatus,
  readApiEnvelope,
  reportShapeError,
} from './parse';

export interface CreateEventPayload {
  title: string;
  category: string;
  city: string;
  venue: string;
  startsAt: string;
  endsAt?: string | null;
  priceSEK: number;
  isFree: boolean;
  imageUrl: string;
  description: string;
  spotsLeft?: number;
  joinPolicy?: 'OPEN' | 'APPROVAL' | 'INVITE_ONLY';
  publicArea?: string;
  privateVenue?: string | null;
  privateDetails?: string | null;
  swishNumber?: string | null;
  swishRecipient?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export type UpdateEventPayload = Partial<Omit<CreateEventPayload, 'spotsLeft'>> & {
  spotsLeft?: number | null;
};

export interface EventFeedParams {
  q?: string;
  city?: string;
  category?: string;
  limit?: number;
  scope?: 'upcoming' | 'past';
  when?: 'today' | 'weekend';
  free?: boolean;
}

export interface EventsPageParams extends EventFeedParams {
  cursor?: string;
}

export interface EventMessageResult {
  success: boolean;
  message?: EventChatMessageItem;
  archived?: boolean;
  code?: string;
  error?: string;
}

const messagesPath = (channel?: EventMessageChannel) =>
  channel === 'PUBLIC' ? 'comments' : 'chat';

const messagePath = (eventId: string, messageId: string) =>
  `/events/${encodeURIComponent(eventId)}/messages/${encodeURIComponent(messageId)}`;

async function readMessageResult(res: Response): Promise<EventMessageResult> {
  const json = await readApiEnvelope(res).catch(() => null);
  if (res.ok && json?.success && json.data) {
    return { success: true, message: json.data as EventChatMessageItem };
  }
  return {
    success: false,
    archived: json?.code === 'EVENT_CHAT_ARCHIVED',
    code: json?.code,
    error: json?.message,
  };
}

export class EventsClient {
  constructor(private readonly core: ApiTransportPort) {}

  async getEventsPage(
    params: EventsPageParams = {}
  ): Promise<{ data: EventItem[]; nextCursor: string | null } | null> {
    try {
      // Search and filters are evaluated in SQL: after pagination the client
      // only holds one page, so filtering locally would miss results.
      const query = new URLSearchParams({ limit: String(params.limit ?? 100) });
      if (params.q) query.set('q', params.q);
      if (params.city) query.set('city', params.city);
      if (params.category) query.set('category', params.category);
      if (params.scope === 'past') query.set('scope', 'past');
      if (params.when) query.set('when', params.when);
      if (params.free) query.set('free', '1');
      if (params.cursor) query.set('cursor', params.cursor);

      // Go through request() so a 15-minute access token is refreshed instead
      // of silently degrading the signed-in feed to guest data (isGoing=false).
      const res = await this.core.request(
        `/events?${query.toString()}`,
        {},
        { auth: this.core.hasSession() }
      );
      const json = await readApiEnvelope(res);
      if (json.success && Array.isArray(json.data)) {
        this.core.isOnline = true;
        const signedIn = Boolean(this.core.getToken());
        const pagination = asRecordOrNull(json.body.pagination);
        return {
          data: json.data.map((event, index) =>
            toEventCard(asEvent(event, `data[${index}]`), signedIn)
          ),
          nextCursor:
            typeof pagination?.nextCursor === 'string' ? pagination.nextCursor : null,
        };
      }
    } catch (err) {
      reportShapeError(err, 'loading the event feed');
    }
    // `null` means "could not load", never "no events". Callers keep whatever
    // they already show, and a cold load renders an honest empty/offline state.
    return null;
  }

  async toggleRsvp(eventId: string): Promise<{
    success: boolean;
    code?: string;
    message?: string;
    status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WAITLISTED' | null;
    isGoing?: boolean;
    attendeeCount?: number;
  }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(`/events/${eventId}/rsvp`, { method: 'POST' });
      const json = await readApiEnvelope(res);
      const data = asRecordOrNull(json.data);
      return {
        success: json.success,
        code: json.code,
        message: json.message,
        status: asRsvpStatus(data?.rsvpStatus),
        isGoing: data?.isGoing === true,
        attendeeCount:
          typeof data?.attendeeCount === 'number' ? data.attendeeCount : undefined,
      };
    } catch {
      return { success: false };
    }
  }

  async decideAttendee(
    eventId: string,
    userId: string,
    approve: boolean,
    reason?: string
  ): Promise<{ success: boolean; message?: string }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(
        `/events/${eventId}/attendees/${userId}/${approve ? 'approve' : 'decline'}`,
        {
          method: 'POST',
          body: JSON.stringify(reason ? { reason } : {}),
        }
      );
      const json = await readApiEnvelope(res).catch(() => null);
      return { success: res.ok && json?.success === true, message: json?.message };
    } catch {
      return { success: false };
    }
  }

  async createEvent(
    eventData: CreateEventPayload
  ): Promise<{ id?: string; error?: string; code?: string } | null> {
    if (!this.core.getToken()) return null;
    try {
      const res = await this.core.request('/events', {
        method: 'POST',
        body: JSON.stringify(eventData),
      });
      const json = await readApiEnvelope(res);
      const data = asRecordOrNull(json.data);
      if (json.success && typeof data?.id === 'string' && data.id) {
        return { id: data.id };
      }
      return { error: json.message || 'Could not create the event', code: json.code };
      } catch {
        // Silent failure; caller treats null as a creation failure
      }
    return null;
  }

  async getEventById(id: string): Promise<EventItem | null> {
    try {
      const res = await this.core.request(
        `/events/${encodeURIComponent(id)}`,
        {},
        { auth: Boolean(this.core.getToken()) }
      );
      const json = await readApiEnvelope(res);
      if (json.success && json.data) return toEventDetail(asEvent(json.data, 'data'));
    } catch (err) {
      reportShapeError(err, 'loading one event');
    }
    return null;
  }

  async updateEvent(
    id: string,
    payload: UpdateEventPayload
  ): Promise<{
    success: boolean;
    event?: EventItem;
    message?: string;
    code?: string;
    notificationWarning?: boolean;
  }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(`/events/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const json = await readApiEnvelope(res).catch(() => null);
      if (res.ok && json?.success && json.data) {
        return {
          success: true,
          event: toEventDetail(asEvent(json.data, 'data')),
          notificationWarning: json.body.notificationWarning === true,
        };
      }
      return { success: false, message: json?.message, code: json?.code };
    } catch (err) {
      reportShapeError(err, 'updating an event');
      return { success: false };
    }
  }

  async cancelEvent(
    id: string,
    reason?: string
  ): Promise<{ success: boolean; message?: string; notificationWarning?: boolean }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(`/events/${id}`, {
        method: 'DELETE',
        ...(reason ? { body: JSON.stringify({ reason }) } : {}),
      });
      const json = await readApiEnvelope(res).catch(() => null);
      return {
        success: res.ok && json?.success === true,
        message: json?.message,
        notificationWarning: json?.body.notificationWarning === true,
      };
    } catch {
      return { success: false };
    }
  }

  /**
   * Fetches with the member's token, so an approved guest gets the private
   * meeting point. `lang` makes the calendar entry link back to the event page
   * in the language the visitor is reading.
   */
  async downloadEventCalendar(
    id: string,
    lang: Language
  ): Promise<{ blob: Blob; filename: string } | null> {
    try {
      const query = new URLSearchParams({ lang });
      const res = await this.core.request(
        `/events/${id}/calendar.ics?${query.toString()}`,
        {},
        { auth: this.core.hasSession() }
      );
      if (!res.ok) return null;
      const disposition = res.headers.get('content-disposition') || '';
      const match = /filename="([^"]+)"/.exec(disposition);
      return { blob: await res.blob(), filename: match?.[1] || 'tillsamanas-event.ics' };
    } catch {
      return null;
    }
  }

  async getEventChat(
    eventId: string,
    options: { limit?: number; before?: string | null; channel?: EventMessageChannel } = {}
  ): Promise<EventChatPage | null> {
    if (!this.core.getToken()) return null;
    try {
      const query = new URLSearchParams();
      if (options.limit) query.set('limit', String(options.limit));
      if (options.before) query.set('before', options.before);
      const qs = query.toString();
      const res = await this.core.request(
        `/events/${encodeURIComponent(eventId)}/${messagesPath(options.channel)}${qs ? `?${qs}` : ''}`
      );
      const json = await readApiEnvelope(res);
      const data = asRecordOrNull(json.data);
      if (!json.success || !data || !Array.isArray(data.messages)) return null;
      return {
        eventId: typeof data.eventId === 'string' ? data.eventId : eventId,
        archived: data.archived === true,
        muted: data.muted === true,
        hasMore: data.hasMore === true,
        nextCursor: typeof data.nextCursor === 'string' ? data.nextCursor : null,
        messages: data.messages as EventChatMessageItem[],
      };
    } catch {
      return null;
    }
  }

  async sendEventChatMessage(
    eventId: string,
    text: string,
    clientMessageId?: string,
    options: { channel?: EventMessageChannel; replyToId?: string } = {}
  ): Promise<EventMessageResult> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(
        `/events/${encodeURIComponent(eventId)}/${messagesPath(options.channel)}`,
        {
          method: 'POST',
          body: JSON.stringify({
            text,
            ...(clientMessageId ? { clientMessageId } : {}),
            ...(options.replyToId ? { replyToId: options.replyToId } : {}),
          }),
        }
      );
      return await readMessageResult(res);
    } catch {
      return { success: false };
    }
  }

  async editEventMessage(
    eventId: string,
    messageId: string,
    text: string
  ): Promise<EventMessageResult> {
    if (!this.core.getToken()) return { success: false };
    try {
      return await readMessageResult(
        await this.core.request(messagePath(eventId, messageId), {
          method: 'PATCH',
          body: JSON.stringify({ text }),
        })
      );
    } catch {
      return { success: false };
    }
  }

  async deleteEventMessage(eventId: string, messageId: string): Promise<EventMessageResult> {
    if (!this.core.getToken()) return { success: false };
    try {
      return await readMessageResult(
        await this.core.request(messagePath(eventId, messageId), { method: 'DELETE' })
      );
    } catch {
      return { success: false };
    }
  }

  async setEventMuted(eventId: string, muted: boolean): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request(`/events/${encodeURIComponent(eventId)}/mute`, {
        method: muted ? 'PUT' : 'DELETE',
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  /** `null` means "could not load", never "no events". */
  async listMyEvents(
    tab: MyEventsTab,
    cursor?: string
  ): Promise<{ data: EventItem[]; nextCursor: string | null } | null> {
    if (!this.core.getToken()) return null;
    try {
      const query = new URLSearchParams({ tab, ...(cursor ? { cursor } : {}) });
      const json = await readApiEnvelope(
        await this.core.request(`/events/mine?${query.toString()}`)
      );
      if (!json.success || !Array.isArray(json.data)) return null;
      const pagination = asRecordOrNull(json.body.pagination);
      return {
        data: json.data.map((event, index) => toEventCard(asEvent(event, `data[${index}]`), true)),
        nextCursor: typeof pagination?.nextCursor === 'string' ? pagination.nextCursor : null,
      };
    } catch (err) {
      reportShapeError(err, 'loading my events');
      return null;
    }
  }

  async removeAttendee(
    eventId: string,
    userId: string,
    reason?: string
  ): Promise<{ success: boolean }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(
        `/events/${encodeURIComponent(eventId)}/attendees/${encodeURIComponent(userId)}/remove`,
        { method: 'POST', body: JSON.stringify(reason ? { reason } : {}) }
      );
      return { success: res.ok };
    } catch {
      return { success: false };
    }
  }

  /** Only an event nobody joined or asked to join; otherwise `code` says why. */
  async deleteEventPermanently(id: string): Promise<{ success: boolean; code?: string }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(`/events/${encodeURIComponent(id)}/permanent`, {
        method: 'DELETE',
      });
      const json = await readApiEnvelope(res).catch(() => null);
      return { success: res.ok && json?.success === true, code: json?.code };
    } catch {
      return { success: false };
    }
  }

  async joinWaitlist(eventId: string): Promise<{ success: boolean; waitlistCount?: number }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(`/events/${encodeURIComponent(eventId)}/waitlist`, {
        method: 'POST',
      });
      const json = await readApiEnvelope(res).catch(() => null);
      const data = asRecordOrNull(json?.data);
      return {
        success: res.ok && json?.success === true,
        waitlistCount: typeof data?.waitlistCount === 'number' ? data.waitlistCount : undefined,
      };
    } catch {
      return { success: false };
    }
  }

  async leaveWaitlist(eventId: string): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request(`/events/${encodeURIComponent(eventId)}/waitlist`, {
        method: 'DELETE',
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async listBookmarks(): Promise<{ eventIds: string[]; events: EventItem[] } | null> {
    if (!this.core.getToken()) return null;
    try {
      const res = await this.core.request('/events/bookmarks');
      const json = await readApiEnvelope(res);
      if (!json.success || !Array.isArray(json.data)) return null;
      const eventIds = Array.isArray(json.body.eventIds)
        ? json.body.eventIds.filter((id): id is string => typeof id === 'string')
        : [];
      return {
        eventIds,
        events: json.data.map((ev, idx) => toEventCard(asEvent(ev, `data[${idx}]`), true)),
      };
    } catch {
      return null;
    }
  }

  async setBookmark(eventId: string, bookmarked: boolean): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request(`/events/${encodeURIComponent(eventId)}/bookmark`, {
        method: bookmarked ? 'POST' : 'DELETE',
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async checkInAttendee(
    eventId: string,
    userId: string,
    checkedIn?: boolean
  ): Promise<{ success: boolean; checkedIn?: boolean; checkedInAt?: string | null }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(
        `/events/${encodeURIComponent(eventId)}/attendees/${encodeURIComponent(userId)}/checkin`,
        {
          method: 'POST',
          body: JSON.stringify(typeof checkedIn === 'boolean' ? { checkedIn } : {}),
        }
      );
      const json = await readApiEnvelope(res).catch(() => null);
      const data = asRecordOrNull(json?.data);
      return {
        success: res.ok && json?.success === true,
        checkedIn: data?.checkedIn === true,
        checkedInAt: typeof data?.checkedInAt === 'string' ? data.checkedInAt : null,
      };
    } catch {
      return { success: false };
    }
  }
}
