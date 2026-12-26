import type { Language } from '../i18n';
import type { EventChatMessageItem, EventChatPage, EventItem } from '../types';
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
}

export interface EventsPageParams extends EventFeedParams {
  cursor?: string;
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
    options: { limit?: number; before?: string | null } = {}
  ): Promise<EventChatPage | null> {
    if (!this.core.getToken()) return null;
    try {
      const query = new URLSearchParams();
      if (options.limit) query.set('limit', String(options.limit));
      if (options.before) query.set('before', options.before);
      const qs = query.toString();
      const res = await this.core.request(
        `/events/${encodeURIComponent(eventId)}/chat${qs ? `?${qs}` : ''}`
      );
      const json = await readApiEnvelope(res);
      const data = asRecordOrNull(json.data);
      if (!json.success || !data || !Array.isArray(data.messages)) return null;
      return {
        eventId: typeof data.eventId === 'string' ? data.eventId : eventId,
        archived: data.archived === true,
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
    clientMessageId?: string
  ): Promise<{ success: boolean; message?: EventChatMessageItem; archived?: boolean; error?: string }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(`/events/${encodeURIComponent(eventId)}/chat`, {
        method: 'POST',
        body: JSON.stringify({ text, ...(clientMessageId ? { clientMessageId } : {}) }),
      });
      const json = await readApiEnvelope(res).catch(() => null);
      if (res.ok && json?.success && json.data) {
        return { success: true, message: json.data as EventChatMessageItem };
      }
      return {
        success: false,
        archived: json?.code === 'EVENT_CHAT_ARCHIVED',
        error: json?.message,
      };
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
