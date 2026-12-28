import { beforeEach, describe, expect, it, vi } from 'vitest';

const ioMock = vi.hoisted(() => vi.fn());

vi.mock('socket.io-client', () => ({ io: ioMock }));

type Handler = (...args: any[]) => void;

function fakeSocket() {
  const handlers = new Map<string, Handler[]>();
  const socket: any = {
    id: 'socket-1',
    auth: {},
    connected: false,
    active: true,
    on: vi.fn((event: string, handler: Handler) => {
      handlers.set(event, [...(handlers.get(event) || []), handler]);
    }),
    emit: vi.fn(),
    connect: vi.fn(() => {
      socket.connected = true;
    }),
    disconnect: vi.fn(() => {
      socket.connected = false;
      socket.active = false;
    }),
    trigger(event: string, payload?: unknown) {
      for (const handler of handlers.get(event) || []) handler(payload);
    },
  };
  return socket;
}

async function loadService() {
  vi.resetModules();
  const module = await import('../../lib/socket');
  return module.socketService;
}

describe('socketService', () => {
  beforeEach(() => {
    ioMock.mockReset();
  });

  it('creates one polling-first socket with the cleaned bearer token', async () => {
    const socket = fakeSocket();
    ioMock.mockReturnValue(socket);
    const service = await loadService();

    expect(service.connect('Bearer abc.def')).toBe(socket);
    expect(ioMock).toHaveBeenCalledWith(
      'https://api.tillsamanas.test',
      expect.objectContaining({
        auth: { token: 'abc.def' },
        transports: ['polling', 'websocket'],
        reconnectionAttempts: 5,
      })
    );
    expect(socket.on).toHaveBeenCalledWith('receive_message', expect.any(Function));
    expect(socket.on).toHaveBeenCalledWith('event_changed', expect.any(Function));
  });

  it('falls back to the API URL origin and then localhost', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_ORIGIN', '');
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://socket.example.test/api/v1');
    try {
      ioMock.mockReturnValue(fakeSocket());
      let service = await loadService();
      service.connect('token');
      expect(ioMock).toHaveBeenLastCalledWith(
        'https://socket.example.test',
        expect.any(Object)
      );

      vi.stubEnv('NEXT_PUBLIC_API_URL', '');
      service = await loadService();
      service.connect('token');
      expect(ioMock).toHaveBeenLastCalledWith('http://localhost:4000', expect.any(Object));
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('reuses an existing socket and rejoins rooms for the same token', async () => {
    const socket = fakeSocket();
    ioMock.mockReturnValue(socket);
    const service = await loadService();
    service.connect('token-1');
    service.connect('token-1');
    expect(ioMock).toHaveBeenCalledTimes(1);

    service.joinConversation('c1');
    socket.connected = true;
    socket.emit.mockClear();
    service.connect('token-1');
    expect(socket.auth).toEqual({ token: 'token-1' });
    expect(socket.emit).toHaveBeenCalledWith('join_conversation', 'c1');

    socket.connected = false;
    socket.emit.mockClear();
    service.leaveConversation('c1');
    expect(socket.emit).not.toHaveBeenCalled();
  });

  it('replaces a guest socket when the first access token arrives', async () => {
    const guest = fakeSocket();
    const member = fakeSocket();
    ioMock.mockReturnValueOnce(guest).mockReturnValueOnce(member);
    const service = await loadService();
    service.connect();
    // A sibling tab may ask again before the first token exists; the live
    // guest socket must keep the empty token instead of inventing one.
    expect(service.connect()).toBe(guest);
    expect(guest.auth).toEqual({ token: '' });

    expect(service.connect('token-1')).toBe(member);
    expect(guest.disconnect).toHaveBeenCalled();
    expect(ioMock).toHaveBeenLastCalledWith(
      'https://api.tillsamanas.test',
      expect.objectContaining({ auth: { token: 'token-1' } })
    );
  });

  it('reuses the socket for the same account and reconnects when inactive', async () => {
    const socket = fakeSocket();
    ioMock.mockReturnValue(socket);
    const service = await loadService();
    service.connect('token-1');
    socket.connected = true;
    service.joinConversation('c1');
    expect(socket.emit).toHaveBeenCalledWith('join_conversation', 'c1');

    socket.connected = false;
    socket.active = false;
    expect(service.connect('token-1')).toBe(socket);
    expect(socket.connect).toHaveBeenCalled();
    expect(ioMock).toHaveBeenCalledTimes(1);
  });

  it('tears down an old account before authenticating a new one', async () => {
    const first = fakeSocket();
    const second = fakeSocket();
    ioMock.mockReturnValueOnce(first).mockReturnValueOnce(second);
    const service = await loadService();
    service.connect('token-1');
    service.joinConversation('private-room');

    expect(service.connect('token-2')).toBe(second);
    expect(first.disconnect).toHaveBeenCalled();
    expect(second.emit).not.toHaveBeenCalledWith('join_conversation', 'private-room');
  });

  it('keeps room subscriptions when a refresh replaces the token', async () => {
    const first = fakeSocket();
    const second = fakeSocket();
    ioMock.mockReturnValueOnce(first).mockReturnValueOnce(second);
    const service = await loadService();
    service.connect('token-1');
    service.joinConversation('chat-1');

    expect(service.connect('token-2', true)).toBe(second);
    first.connected = false;
    second.connected = true;
    second.trigger('connect');
    expect(second.emit).toHaveBeenCalledWith('join_conversation', 'chat-1');
  });

  it('rejoins known rooms after a reconnect', async () => {
    const socket = fakeSocket();
    ioMock.mockReturnValue(socket);
    const service = await loadService();
    service.connect('t');
    service.joinConversation('c1');
    service.joinConversation('c2');
    service.joinConversation('');
    socket.emit.mockClear();

    socket.connected = true;
    socket.trigger('connect');
    expect(socket.emit).toHaveBeenCalledWith('join_conversation', 'c1');
    expect(socket.emit).toHaveBeenCalledWith('join_conversation', 'c2');
  });

  it('joins and leaves only when connected and never sends empty input', async () => {
    const socket = fakeSocket();
    ioMock.mockReturnValue(socket);
    const service = await loadService();
    service.connect('t');

    service.joinConversation('c1');
    expect(socket.emit).not.toHaveBeenCalledWith('join_conversation', 'c1');
    socket.connected = true;
    service.joinConversation('c1');
    expect(socket.emit).toHaveBeenCalledWith('join_conversation', 'c1');

    service.leaveConversation('c1');
    expect(socket.emit).toHaveBeenCalledWith('leave_conversation', 'c1');
    service.leaveConversation('');
    service.sendMessage('c1', 'hello', 'client-1');
    expect(socket.emit).toHaveBeenCalledWith('send_message', {
      conversationId: 'c1',
      text: 'hello',
      clientMessageId: 'client-1',
    });

    socket.connected = false;
    socket.emit.mockClear();
    service.sendMessage('c1', 'hello');
    service.joinConversation('c2');
    expect(socket.emit).not.toHaveBeenCalled();
  });

  it('fans out every server event with its kind and supports unsubscribe', async () => {
    const socket = fakeSocket();
    ioMock.mockReturnValue(socket);
    const service = await loadService();
    service.connect('t');

    const messages: any[] = [];
    const notifications: any[] = [];
    const hidden: any[] = [];
    const restored: any[] = [];
    const offMessage = service.onReceiveMessage((message: any) => messages.push(message));
    const offNotification = service.onNewNotification((notification: any) =>
      notifications.push(notification)
    );
    const offHidden = service.onMessageHidden((payload: any) => hidden.push(payload));
    const offRestored = service.onMessageRestored((payload: any) => restored.push(payload));

    socket.trigger('receive_message', { text: 'hi' });
    socket.trigger('message_hidden', { messageId: 'm1' });
    socket.trigger('message_restored', { messageId: 'm1', conversationId: 'c1' });
    socket.trigger('invite_received', { inviteId: 'i1' });
    socket.trigger('invite_accepted', { inviteId: 'i2' });
    socket.trigger('notification', { id: 'n1' });
    socket.trigger('event_notification', { id: 'n2' });
    socket.trigger('event_changed', { eventId: 'e1', kind: 'hidden' });

    expect(messages).toEqual([{ text: 'hi' }]);
    expect(hidden).toEqual([{ messageId: 'm1' }]);
    expect(restored).toEqual([{ messageId: 'm1', conversationId: 'c1' }]);
    expect(notifications).toEqual([
      expect.objectContaining({ inviteId: 'i1', kind: 'invite_received' }),
      expect.objectContaining({ inviteId: 'i2', kind: 'invite_accepted' }),
      expect.objectContaining({ id: 'n1', kind: 'notification' }),
      expect.objectContaining({ id: 'n2', kind: 'event_notification' }),
      expect.objectContaining({
        eventId: 'e1',
        kind: 'event_changed',
        changeKind: 'hidden',
      }),
    ]);

    offMessage();
    offNotification();
    offHidden();
    offRestored();
    socket.trigger('receive_message', { text: 'again' });
    socket.trigger('notification', { id: 'n3' });
    expect(messages).toHaveLength(1);
    expect(notifications).toHaveLength(5);
  });

  it('logs connection lifecycle without blocking listeners', async () => {
    const socket = fakeSocket();
    ioMock.mockReturnValue(socket);
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const service = await loadService();
    service.connect('t');
    socket.trigger('connect');
    socket.trigger('connect_error', new Error('offline'));
    socket.trigger('disconnect', 'transport close');
    expect(log).toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
    log.mockRestore();
    warn.mockRestore();
  });

  it('disconnect clears the token and joined rooms', async () => {
    const socket = fakeSocket();
    ioMock.mockReturnValue(socket);
    const service = await loadService();
    service.connect('token-1');
    service.joinConversation('c1');
    service.disconnect();
    expect(socket.disconnect).toHaveBeenCalled();

    const next = fakeSocket();
    ioMock.mockReturnValue(next);
    service.connect();
    expect(ioMock).toHaveBeenLastCalledWith(
      'https://api.tillsamanas.test',
      expect.objectContaining({ auth: { token: '' } })
    );
    expect(next.emit).not.toHaveBeenCalled();
  });

  it('tells listeners which event chat changed until they unsubscribe', async () => {
    const socket = fakeSocket();
    ioMock.mockReturnValue(socket);
    const service = await loadService();
    service.connect('abc.def');
    const changed = vi.fn();
    const off = service.onEventChatChanged(changed);
    socket.trigger('event_chat_changed', { eventId: 'e1' });
    socket.trigger('event_chat_changed');
    off();
    socket.trigger('event_chat_changed', { eventId: 'e2' });
    expect(changed.mock.calls).toEqual([[{ eventId: 'e1' }], [{}]]);
  });
});
