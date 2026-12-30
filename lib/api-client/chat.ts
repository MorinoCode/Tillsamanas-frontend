import { formatMessageTime } from '../time';
import type {
  ChatConversation,
  ChatMessage,
  ChatMessagePage,
  ChatMessagePageOptions,
} from '../types';
import type { ApiTransportPort } from './core';
import { normalizeUser } from './normalize';
import {
  asChatMessage,
  asConversation,
  asRecordOrNull,
  readApiEnvelope,
  reportShapeError,
} from './parse';

/** The server default; the client states it so the wire request is explicit. */
export const CHAT_PAGE_SIZE = 50;

function toChatMessage(
  raw: unknown,
  path: string,
  conversationId: string
): ChatMessage {
  const m = asChatMessage(raw, path);
  return {
    id: m.id,
    conversationId,
    senderId: m.senderId,
    text: m.text,
    time: formatMessageTime(m.createdAt, m.timestamp),
    createdAt: m.createdAt || undefined,
    isFromMe: !!m.isFromCurrentUser,
    clientMessageId: m.clientMessageId || undefined,
  };
}

export interface ConversationPageParams {
  limit?: number;
  cursor?: string;
}

export class ChatClient {
  constructor(private readonly core: ApiTransportPort) {}

  async getConversationsPage(
    params: ConversationPageParams = {}
  ): Promise<{ data: ChatConversation[]; nextCursor: string | null } | null> {
    if (!this.core.getToken()) {
      return { data: [], nextCursor: null };
    }
    try {
      const query = new URLSearchParams();
      if (params.limit) query.set('limit', String(params.limit));
      if (params.cursor) query.set('cursor', params.cursor);
      const qs = query.toString();
      const res = await this.core.request(
        qs ? `/chat/conversations?${qs}` : '/chat/conversations'
      );
      const json = await readApiEnvelope(res);
      if (json.success && Array.isArray(json.data)) {
        const pagination = asRecordOrNull(json.body.pagination);
        return {
          data: json.data.map((raw, index) => {
            const c = asConversation(raw, `data[${index}]`);
            return {
              ...c,
              participant: normalizeUser(c.participant),
              // The API sends an ISO instant; the sidebar used to print it raw.
              lastMessageTime: c.lastMessageTime
                ? formatMessageTime(c.lastMessageTime, c.lastMessageTime)
                : '',
            };
          }),
          nextCursor:
            typeof pagination?.nextCursor === 'string' ? pagination.nextCursor : null,
        };
      }
    } catch (err) {
      reportShapeError(err, 'loading conversations');
    }
    return null;
  }

  async getConversations(): Promise<ChatConversation[] | null> {
    const page = await this.getConversationsPage();
    return page ? page.data : null;
  }

  /**
   * The latest page, or the page before `options.before`. Returns `null` when
   * an authenticated request fails, so callers do not cache a failed load as an
   * empty conversation (which used to blank a thread for the rest of the
   * session).
   */
  async getMessagePage(
    conversationId: string,
    options: ChatMessagePageOptions = {}
  ): Promise<ChatMessagePage | null> {
    // Messages only exist for a signed-in participant; a guest has no thread.
    if (!this.core.getToken()) return { messages: [], hasMore: false, nextCursor: null };
    try {
      const query = new URLSearchParams();
      query.set('limit', String(options.limit ?? CHAT_PAGE_SIZE));
      if (options.before) query.set('before', options.before);
      const res = await this.core.request(
        `/chat/conversations/${conversationId}/messages?${query.toString()}`
      );
      const json = await readApiEnvelope(res);
      const data = asRecordOrNull(json.data);
      if (!json.success || !data || !Array.isArray(data.messages)) return null;
      return {
        messages: data.messages.map((raw, index) =>
          toChatMessage(raw, `data.messages[${index}]`, conversationId)
        ),
        // Only the server may claim that older history exists.
        hasMore: data.hasMore === true,
        nextCursor: typeof data.nextCursor === 'string' ? data.nextCursor : null,
      };
    } catch (err) {
      reportShapeError(err, 'loading messages');
      return null;
    }
  }

  /** The latest page as a plain list, for callers that do not page. */
  async getMessages(conversationId: string): Promise<ChatMessage[] | null> {
    const page = await this.getMessagePage(conversationId);
    return page ? page.messages : null;
  }

  async sendMessage(
    conversationId: string,
    text: string,
    clientMessageId?: string
  ): Promise<ChatMessage | null> {
    if (!this.core.getToken()) return null;
    try {
      const res = await this.core.request(`/chat/conversations/${conversationId}/messages`, {
        method: 'POST',
        // A stable id makes retries idempotent and lets every device dedupe
        // the real-time echo of this exact message.
        body: JSON.stringify({ text, clientMessageId }),
      });
      const json = await readApiEnvelope(res);
      if (json.success && json.data) {
        const saved = toChatMessage(json.data, 'data', conversationId);
        return {
          ...saved,
          isFromMe: true,
          clientMessageId: saved.clientMessageId || clientMessageId,
        };
      }
    } catch {
      // Silent failure; caller treats null as a send failure and restores the draft
    }
    return null;
  }
}
