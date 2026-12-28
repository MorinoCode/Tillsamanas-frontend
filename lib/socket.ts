import { io, Socket } from 'socket.io-client';
import type { EventChatMessageItem } from './types';
import type { SocketNotificationFrame, SocketRealtimeMessage } from './api-client/wire';

const SOCKET_URL = (
  process.env.NEXT_PUBLIC_API_ORIGIN ||
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, '') ||
  'http://localhost:4000'
).replace(/\/$/, '');

type MessageHandler = (msg: SocketRealtimeMessage) => void;
type EventChatHandler = (msg: EventChatMessageItem) => void;
type EventChatChangedHandler = (payload: { eventId?: string }) => void;
type NotificationHandler = (notification: SocketNotificationFrame) => void;
type MessageHiddenHandler = (payload: { messageId?: string }) => void;
type MessageRestoredHandler = (payload: {
  messageId?: string;
  conversationId?: string;
}) => void;

/**
 * Socket.IO wrapper.
 *
 * The important part is ordering: React effects register listeners *before* the
 * async "who am I" request has finished, so a listener must not depend on a
 * live socket existing yet. Handlers therefore live in this service and are
 * wired to whatever socket is current, and joined rooms are re-emitted after
 * every (re)connect because Socket.IO drops room membership on disconnect.
 */
class SocketService {
  private socket: Socket | null = null;
  private token: string | null = null;
  private joinedConversations = new Set<string>();
  private emittedConversations = new Set<string>();
  private joinedEventChats = new Set<string>();
  private emittedEventChats = new Set<string>();
  private messageHandlers = new Set<MessageHandler>();
  private eventChatHandlers = new Set<EventChatHandler>();
  private eventChatChangedHandlers = new Set<EventChatChangedHandler>();
  private notificationHandlers = new Set<NotificationHandler>();
  private messageHiddenHandlers = new Set<MessageHiddenHandler>();
  private messageRestoredHandlers = new Set<MessageRestoredHandler>();
  private serverDisconnectHandler: ((reason: string) => void) | null = null;

  /**
   * Registers the session probe for a socket the server ended (for example a
   * revoked session). A network drop is not a session end and is not reported.
   */
  setServerDisconnectHandler(handler: ((reason: string) => void) | null): void {
    this.serverDisconnectHandler = handler;
  }

  connect(token?: string, preserveRooms = false) {
    const cleanToken =
      typeof token === 'string' ? token.replace(/^Bearer\s+/i, '').trim() : '';

    // A new access token must start a new handshake. Updating socket.auth alone
    // leaves the live transport authenticated with the token it connected with,
    // so the next server event would use the expired identity. A refresh keeps
    // the rooms; a sign-in is a new account and clears them.
    if (this.socket && cleanToken && cleanToken !== this.token) {
      this.teardown(preserveRooms);
    }
    if (cleanToken) this.token = cleanToken;

    if (this.socket) {
      this.socket.auth = { token: this.token || '' };
      if (!this.socket.active) this.socket.connect();
      if (this.socket.connected) this.rejoinConversations();
      return this.socket;
    }

    const socket = io(SOCKET_URL, {
      auth: {
        token: this.token || '',
      },
      transports: ['polling', 'websocket'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
      timeout: 10000,
    });
    this.socket = socket;

    socket.on('connect', () => {
      console.log('⚡ Socket.IO connected successfully! ID:', socket.id);
      this.rejoinConversations();
    });

    socket.on('connect_error', (err) => {
      console.warn('Socket connection note (retrying):', err.message);
    });

    socket.on('disconnect', (reason) => {
      console.log('⚡ Socket.IO disconnected:', reason);
      this.emittedConversations.clear();
      this.emittedEventChats.clear();
      // The server only closes an authenticated socket with disconnect(true)
      // when its session ended; a transport drop lets Socket.IO reconnect.
      if (reason === 'io server disconnect' && this.token) {
        this.serverDisconnectHandler?.(reason);
      }
    });

    // Bound once per socket; the service fans out to every registered handler.
    socket.on('receive_message', (msg) => {
      this.messageHandlers.forEach((handler) => handler(msg));
    });
    socket.on('event_chat_message', (msg: EventChatMessageItem) => {
      this.eventChatHandlers.forEach((handler) => handler(msg));
    });
    socket.on('event_chat_changed', (payload) => {
      this.eventChatChangedHandlers.forEach((handler) => handler(payload ?? {}));
    });
    socket.on('message_hidden', (payload) => {
      this.messageHiddenHandlers.forEach((handler) => handler(payload));
    });
    socket.on('message_restored', (payload) => {
      this.messageRestoredHandlers.forEach((handler) => handler(payload));
    });
    socket.on('invite_received', (notification) => {
      this.notificationHandlers.forEach((handler) =>
        handler({ ...notification, kind: 'invite_received' })
      );
    });
    socket.on('invite_accepted', (notification) => {
      this.notificationHandlers.forEach((handler) =>
        handler({ ...notification, kind: 'invite_accepted' })
      );
    });
    socket.on('notification', (notification) => {
      this.notificationHandlers.forEach((handler) =>
        handler({ ...notification, kind: 'notification' })
      );
    });
    socket.on('event_notification', (notification) => {
      this.notificationHandlers.forEach((handler) =>
        handler({ ...notification, kind: 'event_notification' })
      );
    });
    socket.on('event_changed', (change) => {
      this.notificationHandlers.forEach((handler) =>
        handler({ ...change, kind: 'event_changed', changeKind: change?.kind })
      );
    });

    return socket;
  }

  /** Socket.IO forgets rooms across reconnects; re-join them explicitly. */
  private rejoinConversations() {
    if (!this.socket?.connected) return;
    this.emittedConversations.clear();
    this.joinedConversations.forEach((conversationId) => {
      this.socket?.emit('join_conversation', conversationId);
      this.emittedConversations.add(conversationId);
    });
    this.emittedEventChats.clear();
    this.joinedEventChats.forEach((eventId) => {
      this.socket?.emit('join_event_chat', eventId);
      this.emittedEventChats.add(eventId);
    });
  }

  joinEventChat(eventId: string) {
    if (!eventId) return;
    this.joinedEventChats.add(eventId);
    if (this.socket?.connected && !this.emittedEventChats.has(eventId)) {
      this.socket.emit('join_event_chat', eventId);
      this.emittedEventChats.add(eventId);
    }
  }

  leaveEventChat(eventId: string) {
    if (!eventId) return;
    this.joinedEventChats.delete(eventId);
    this.emittedEventChats.delete(eventId);
    if (this.socket?.connected) {
      this.socket.emit('leave_event_chat', eventId);
    }
  }

  onEventChatMessage(callback: EventChatHandler): () => void {
    this.eventChatHandlers.add(callback);
    return () => {
      this.eventChatHandlers.delete(callback);
    };
  }

  /** A message was deleted or hidden, or a notice was added: re-read the chat. */
  onEventChatChanged(callback: EventChatChangedHandler): () => void {
    this.eventChatChangedHandlers.add(callback);
    return () => {
      this.eventChatChangedHandlers.delete(callback);
    };
  }

  joinConversation(conversationId: string) {
    if (!conversationId) return;
    this.joinedConversations.add(conversationId);
    if (this.socket?.connected && !this.emittedConversations.has(conversationId)) {
      this.socket.emit('join_conversation', conversationId);
      this.emittedConversations.add(conversationId);
    }
  }

  leaveConversation(conversationId: string) {
    if (!conversationId) return;
    this.joinedConversations.delete(conversationId);
    this.emittedConversations.delete(conversationId);
    if (this.socket?.connected) {
      this.socket.emit('leave_conversation', conversationId);
    }
  }

  sendMessage(conversationId: string, text: string, clientMessageId?: string) {
    if (!this.socket?.connected || !conversationId || !text) return;
    this.socket.emit('send_message', { conversationId, text, clientMessageId });
  }

  /**
   * Registered handlers are kept across (re)connects; call this before or after
   * connecting. Messages that arrive while the socket is being established are
   * delivered by the server once the room join completes on the next connect.
   */
  onReceiveMessage(callback: MessageHandler): () => void {
    this.messageHandlers.add(callback);
    return () => {
      this.messageHandlers.delete(callback);
    };
  }

  onNewNotification(callback: NotificationHandler): () => void {
    this.notificationHandlers.add(callback);
    return () => {
      this.notificationHandlers.delete(callback);
    };
  }

  onMessageHidden(callback: MessageHiddenHandler): () => void {
    this.messageHiddenHandlers.add(callback);
    return () => {
      this.messageHiddenHandlers.delete(callback);
    };
  }

  onMessageRestored(callback: MessageRestoredHandler): () => void {
    this.messageRestoredHandlers.add(callback);
    return () => {
      this.messageRestoredHandlers.delete(callback);
    };
  }

  private teardown(preserveRooms = false) {
    this.socket?.disconnect();
    this.socket = null;
    this.emittedConversations.clear();
    this.emittedEventChats.clear();
    if (!preserveRooms) {
      this.joinedConversations.clear();
      this.joinedEventChats.clear();
    }
  }

  disconnect() {
    this.teardown();
    this.token = null;
  }
}

export const socketService = new SocketService();
