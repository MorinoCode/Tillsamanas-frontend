import { formatInviteTime } from '../time';
import type { InviteItem } from '../types';
import type { ApiTransportPort } from './core';
import { normalizeUser } from './normalize';
import {
  asInvite,
  asRecordOrNull,
  readApiEnvelope,
  reportShapeError,
} from './parse';

export interface InviteSendResult {
  success: boolean;
  code?: string;
  message?: string;
}

export interface InvitePayload {
  recipientId: string;
  type: 'EVENT' | 'PLAN';
  eventId?: string;
  planType?: string;
  planWhen?: string;
  planLocation?: string;
  planNote?: string;
}

export interface InvitePageParams {
  limit?: number;
  cursor?: string;
}

export class InvitesClient {
  constructor(private readonly core: ApiTransportPort) {}

  private mapInvite(raw: unknown, path: string): InviteItem {
    const inv = asInvite(raw, path);
    return {
      ...inv,
      sender: inv.sender ? normalizeUser(inv.sender) : undefined,
      recipient: inv.recipient ? normalizeUser(inv.recipient) : undefined,
      timestamp: formatInviteTime(inv.createdAt, inv.timestamp),
    };
  }

  async getInvitesPage(
    type: 'received' | 'sent',
    params: InvitePageParams = {}
  ): Promise<{ data: InviteItem[]; nextCursor: string | null } | null> {
    if (!this.core.getToken()) {
      return { data: [], nextCursor: null };
    }
    try {
      const query = new URLSearchParams({ type });
      if (params.limit) query.set('limit', String(params.limit));
      if (params.cursor) query.set('cursor', params.cursor);
      const res = await this.core.request(`/invites?${query.toString()}`);
      const json = await readApiEnvelope(res);
      if (!Array.isArray(json.data)) return null;
      const pagination = asRecordOrNull(json.body.pagination);
      return {
        data: json.data.map((invite, index) => this.mapInvite(invite, `${type}[${index}]`)),
        nextCursor: typeof pagination?.nextCursor === 'string' ? pagination.nextCursor : null,
      };
    } catch (err) {
      reportShapeError(err, 'loading invites');
    }
    return null;
  }

  async getInvites(): Promise<{ received: InviteItem[]; sent: InviteItem[] } | null> {
    if (!this.core.getToken()) {
      return { received: [], sent: [] };
    }
    const [received, sent] = await Promise.all([
      this.getInvitesPage('received'),
      this.getInvitesPage('sent'),
    ]);
    if (!received || !sent) return null;
    return { received: received.data, sent: sent.data };
  }

  async sendInvite(payload: InvitePayload): Promise<InviteSendResult> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request('/invites', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const json = await readApiEnvelope(res).catch(() => null);
      return {
        success: res.ok && json?.success === true,
        code: json?.code,
        message: json?.message,
      };
    } catch {
      return { success: false };
    }
  }

  async acceptInvite(inviteId: string): Promise<{ success: boolean; conversationId?: string }> {
    if (!this.core.getToken()) return { success: false };
    try {
      const res = await this.core.request(`/invites/${inviteId}/accept`, { method: 'PATCH' });
      const json = await readApiEnvelope(res);
      const data = asRecordOrNull(json.data);
      return {
        success: json.success,
        conversationId:
          typeof data?.conversationId === 'string' ? data.conversationId : undefined,
      };
    } catch {
      return { success: false };
    }
  }

  async declineInvite(inviteId: string): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request(`/invites/${inviteId}/decline`, { method: 'PATCH' });
      const json = await readApiEnvelope(res);
      return json.success;
    } catch {
      return false;
    }
  }
}
