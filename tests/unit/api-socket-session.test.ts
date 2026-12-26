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
  const mod = await import('../../lib/socket');
  return mod.socketService;
}

describe('socketService server-ended sessions', () => {
  beforeEach(() => {
    ioMock.mockReset();
  });

  it('notifies the session handler only for a server-ended authenticated socket', async () => {
    const socket = fakeSocket();
    ioMock.mockReturnValue(socket);
    const service = await loadService();
    const ended = vi.fn();
    service.setServerDisconnectHandler(ended);
    service.connect('token-1');

    socket.trigger('disconnect', 'transport close');
    expect(ended).not.toHaveBeenCalled();

    socket.trigger('disconnect', 'io server disconnect');
    expect(ended).toHaveBeenCalledTimes(1);
    expect(ended).toHaveBeenCalledWith('io server disconnect');
  });

  it('ignores a server disconnect on a guest socket and with no handler', async () => {
    const guestSocket = fakeSocket();
    ioMock.mockReturnValueOnce(guestSocket);
    let service = await loadService();
    const ended = vi.fn();
    service.setServerDisconnectHandler(ended);
    service.connect();
    guestSocket.trigger('disconnect', 'io server disconnect');
    expect(ended).not.toHaveBeenCalled();

    const authedSocket = fakeSocket();
    ioMock.mockReturnValueOnce(authedSocket);
    service = await loadService();
    service.connect('token-2');
    expect(() => authedSocket.trigger('disconnect', 'io server disconnect')).not.toThrow();

    const clearedSocket = fakeSocket();
    ioMock.mockReturnValueOnce(clearedSocket);
    service = await loadService();
    const cleared = vi.fn();
    service.setServerDisconnectHandler(cleared);
    service.setServerDisconnectHandler(null);
    service.connect('token-3');
    clearedSocket.trigger('disconnect', 'io server disconnect');
    expect(cleared).not.toHaveBeenCalled();
  });
});
