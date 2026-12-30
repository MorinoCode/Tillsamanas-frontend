import type { Language } from '../i18n';
import type { ActiveSession, MemberPreview, User } from '../types';
import type { ApiTransportPort } from './core';
import { normalizeUser } from './normalize';
import {
  asArray,
  asBlockRow,
  asBoolean,
  asRecord,
  asRecordOrNull,
  asString,
  asUser,
  readApiEnvelope,
  reportShapeError,
} from './parse';

export interface NearbyUsersQuery {
  limit?: number;
  cursor?: string | null;
  radius?: number;
  city?: string;
  goingOnly?: boolean;
}

export interface NearbyUsersResponse {
  users: User[];
  locationUnknown: boolean;
  hasMore?: boolean;
  nextCursor?: string | null;
}

export class PeopleClient {
  constructor(private readonly core: ApiTransportPort) {}

  async requestHostReview(note?: string): Promise<{ success: boolean; message?: string; status?: string }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request('/users/me/host-review', {
        method: 'POST',
        body: JSON.stringify(note ? { note } : {}),
      });
      const json = await readApiEnvelope(res).catch(() => null);
      const data = asRecordOrNull(json?.data);
      return {
        success: res.ok && json?.success === true,
        message: json?.message,
        status: typeof data?.status === 'string' ? data.status : undefined,
      };
    } catch {
      return { success: false };
    }
  }

  async getNearbyUsers(options: NearbyUsersQuery = {}): Promise<NearbyUsersResponse | null> {
    if (!this.core.getToken()) return null;
    try {
      const params = new URLSearchParams();
      params.set('limit', String(options.limit ?? 24));
      if (options.radius) params.set('radius', String(options.radius));
      if (options.city) params.set('city', options.city);
      if (options.goingOnly) params.set('going_only', 'true');
      if (options.cursor) params.set('cursor', options.cursor);

      const res = await this.core.request(`/users/nearby?${params.toString()}`);
      const json = await readApiEnvelope(res);
      if (json.success && Array.isArray(json.data)) {
        return {
          users: json.data.map((row, index) =>
            normalizeUser(asUser(row, `data[${index}]`))
          ),
          locationUnknown: json.body.locationUnknown === true,
          hasMore: json.body.hasMore === true,
          nextCursor: typeof json.body.nextCursor === 'string' ? json.body.nextCursor : null,
        };
      }
    } catch (err) {
      reportShapeError(err, 'loading nearby members');
    }
    return null;
  }

  /** The reduced member cards a guest may see; needs no session. */
  async getMemberPreviews(): Promise<MemberPreview[] | null> {
    try {
      const res = await this.core.request('/users/preview', {}, { auth: false });
      const json = await readApiEnvelope(res);
      if (json.success && Array.isArray(json.data)) {
        return json.data.map((value, index) => {
          const path = `data[${index}]`;
          const row = asRecord(value, path);
          return {
            name: asString(row.name, `${path}.name`),
            avatarUrl: asString(row.avatarUrl, `${path}.avatarUrl`),
            city: asString(row.city, `${path}.city`),
            interests: asArray(row.interests, `${path}.interests`).map((interest, i) =>
              asString(interest, `${path}.interests[${i}]`)
            ),
          };
        });
      }
    } catch (err) {
      reportShapeError(err, 'loading member previews');
    }
    return null;
  }

  async updateProfile(
    profile: Partial<User> & { onboardingCompleted?: boolean }
  ): Promise<{ success: boolean; user?: User }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request('/users/me', {
        method: 'PUT',
        body: JSON.stringify(profile),
      });
      const json = await readApiEnvelope(res);
      if (json.success && json.data) {
        return { success: true, user: normalizeUser(asUser(json.data, 'data')) };
      }
      return { success: false };
    } catch (err) {
      reportShapeError(err, 'updating the profile');
      return { success: false };
    }
  }

  /** Downloads the member's own data as a JSON file. */
  async exportData(): Promise<{ blob: Blob; filename: string } | null> {
    if (!this.core.getToken()) return null;
    try {
      const res = await this.core.request('/users/me/export');
      if (!res.ok) return null;
      const disposition = res.headers.get('content-disposition') || '';
      const match = /filename="([^"]+)"/.exec(disposition);
      return {
        blob: await res.blob(),
        filename: match?.[1] || 'tillsamanas-export.json',
      };
    } catch {
      return null;
    }
  }

  /** Active login sessions for the member's own security page. */
  async getSessions(): Promise<ActiveSession[] | null> {
    if (!this.core.getToken()) return null;
    try {
      const res = await this.core.request('/users/me/sessions');
      const json = await readApiEnvelope(res);
      if (json.success && Array.isArray(json.data)) {
        return asArray(json.data, 'data').map((row, index) => {
          const path = `data[${index}]`;
          const record = asRecord(row, path);
          return {
            id: asString(record.id, `${path}.id`),
            lastUsedAt: asString(record.lastUsedAt, `${path}.lastUsedAt`),
            userAgent:
              typeof record.userAgent === 'string' && record.userAgent
                ? record.userAgent
                : null,
            current: asBoolean(record.current, `${path}.current`),
          };
        });
      }
    } catch (err) {
      reportShapeError(err, 'loading active sessions');
    }
    return null;
  }

  /** Revokes one session. The current session also clears this browser. */
  async revokeSession(
    sessionId: string
  ): Promise<{ success: boolean; current: boolean }> {
    if (!this.core.getToken()) return { success: false, current: false };
    try {
      const res = await this.core.request(
        `/users/me/sessions/${encodeURIComponent(sessionId)}`,
        { method: 'DELETE' }
      );
      const json = await readApiEnvelope(res).catch(() => null);
      if (!res.ok || json?.success !== true) return { success: false, current: false };
      const current = asRecordOrNull(json.data)?.current;
      if (typeof current !== 'boolean') return { success: false, current: false };
      if (current) this.core.clearSession();
      return { success: true, current };
    } catch {
      return { success: false, current: false };
    }
  }

  async revokeOtherSessions(): Promise<{ success: boolean }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request('/users/me/sessions/revoke-others', {
        method: 'POST',
      });
      const json = await readApiEnvelope(res).catch(() => null);
      return { success: res.ok && json?.success === true };
    } catch {
      return { success: false };
    }
  }

  async deleteAccount(
    passwordOrOptions: string | { password?: string; confirmPhrase?: string },
    lang: Language = 'en'
  ): Promise<{ success: boolean; message?: string }> {
    if (!this.core.getToken()) return { success: false };
    const payload =
      typeof passwordOrOptions === 'string'
        ? { password: passwordOrOptions, lang }
        : { ...passwordOrOptions, lang };
    try {
      const res = await this.core.request('/users/me', {
        method: 'DELETE',
        body: JSON.stringify(payload),
      });
      const json = await readApiEnvelope(res).catch(() => null);
      if (res.ok && json?.success) {
        this.core.clearSession();
        return { success: true };
      }
      return { success: false, message: json?.message };
    } catch {
      return { success: false };
    }
  }

  async blockUser(id: string): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request(`/users/${id}/block`, { method: 'POST' });
      return res.ok;
    } catch {
      return false;
    }
  }

  async unblockUser(id: string): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request(`/users/${id}/block`, { method: 'DELETE' });
      return res.ok;
    } catch {
      return false;
    }
  }

  async getBlockedUsers(): Promise<User[] | null> {
    if (!this.core.getToken()) return null;
    try {
      const res = await this.core.request('/users/me/blocks');
      const json = await readApiEnvelope(res);
      if (json.success && Array.isArray(json.data)) {
        // A row whose member was erased has no user; it must not become a
        // `null` entry that the UI later reads as a member.
        return asArray(json.data, 'data').flatMap((row, index) => {
          const { user } = asBlockRow(row, `data[${index}]`);
          return user ? [normalizeUser(user)] : [];
        });
      }
    } catch (err) {
      reportShapeError(err, 'loading blocked members');
    }
    return null;
  }

  async listFollowing(): Promise<string[] | null> {
    if (!this.core.getToken()) return null;
    try {
      const res = await this.core.request('/users/me/following');
      const json = await readApiEnvelope(res);
      if (json.success && Array.isArray(json.body.hostIds)) {
        return json.body.hostIds.filter((id): id is string => typeof id === 'string');
      }
    } catch {
      // ignore
    }
    return null;
  }

  async setFollowHost(hostId: string, following: boolean): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request(`/users/${encodeURIComponent(hostId)}/follow`, {
        method: following ? 'POST' : 'DELETE',
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}
