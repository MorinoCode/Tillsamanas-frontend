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

export class InvitesClient {
  constructor(private readonly core: ApiTransportPort) {}

  async getInvites(): Promise<{ received: InviteItem[]; sent: InviteItem[] } | null> {
    if (!this.core.getToken()) {
      return { received: [], sent: [] };
    }
    if (this.core.isOnline && this.core.getToken()) {
      try {
        const [recRes, sentRes] = await Promise.all([
          this.core.request('/invites?type=received'),
          this.core.request('/invites?type=sent'),
        ]);
        const [recJson, sentJson] = await Promise.all([
          readApiEnvelope(recRes),
          readApiEnvelope(sentRes),
        ]);
        if (!Array.isArray(recJson.data) || !Array.isArray(sentJson.data)) return null;
        const mapInvite = (raw: unknown, path: string): InviteItem => {
          const inv = asInvite(raw, path);
          return {
            ...inv,
            sender: inv.sender ? normalizeUser(inv.sender) : undefined,
            recipient: inv.recipient ? normalizeUser(inv.recipient) : undefined,
            timestamp: formatInviteTime(inv.createdAt, inv.timestamp),
          };
        };
        return {
          received: recJson.data.map((invite, index) =>
            mapInvite(invite, `received[${index}]`)
          ),
          sent: sentJson.data.map((invite, index) => mapInvite(invite, `sent[${index}]`)),
        };
      } catch (err) {
        reportShapeError(err, 'loading invites');
      }
    }
    return null;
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
