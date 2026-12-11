import React from 'react';
import { act, fireEvent, screen, waitFor, type RenderResult } from '@testing-library/react';
import { expect, vi } from 'vitest';
import { AppProvider, useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import type { RealtimeChatMessage } from '@/lib/chatSession';
import {
  makeEvent,
  member,
  renderWithApp,
  setPathname,
} from './harness';
import { stubAppBoundary } from './boundaries';
import type {
  ChatConversation,
  InviteItem,
  NotificationItem,
  User,
} from '@/lib/types';

type App = ReturnType<typeof useApp>;

export const other: User = { ...member, id: 'u2', name: 'Ali', city: 'Uppsala' };
export const conversation: ChatConversation = {
  id: 'c1',
  participant: other,
  contextType: 'EVENT',
  contextTitle: 'Poetry and fika',
  isDemo: false,
  lastMessage: 'See you',
  lastMessageTime: '12:00',
  unreadCount: 2,
};
export const pendingInvite: InviteItem = {
  id: 'i1',
  type: 'EVENT',
  status: 'PENDING',
  sender: other,
  event: makeEvent({ id: 'e1' }),
};
export const sentInvite: InviteItem = {
  id: 'i2',
  type: 'PLAN',
  status: 'PENDING',
  recipient: other,
};
export const notification: NotificationItem = {
  id: 'n1',
  type: 'INVITE_RECEIVED',
  data: {},
  readAt: null,
  createdAt: new Date().toISOString(),
};

export let app: App;
/** The one observable consumer shared by every AppProvider regression suite. */
export function Probe() {
  app = useApp();
  return <div data-testid="probe">{app.events.map((event) => event.id).join(',')}</div>;
}

type NotificationFrame = { kind?: string; changeKind?: string; eventId?: string };
type HiddenFrame = { messageId?: string };
type RestoredFrame = { messageId?: string; conversationId?: string };
export let receiveHandler: ((value: RealtimeChatMessage) => void) | undefined;
export let notificationHandler: ((value: NotificationFrame) => void) | undefined;
export let hiddenHandler: ((value: HiddenFrame) => void) | undefined;
export let restoredHandler: ((value: RestoredFrame) => void) | undefined;
export let tokenHandler:
  | ((token: string | null, reason: 'session' | 'refresh' | 'signout') => void)
  | null
  | undefined;

export function stubBase() {
  api.isOnline = true;
  receiveHandler = undefined;
  notificationHandler = undefined;
  hiddenHandler = undefined;
  restoredHandler = undefined;
  stubAppBoundary({
    auth: 'guest',
    events: [
      makeEvent({ id: 'e1' }),
      makeEvent({ id: 'e-host', hostId: 'u2', title: 'Hosted by Ali' }),
    ],
    nearbyUsers: [other],
    invites: { received: [pendingInvite], sent: [sentInvite] },
    conversations: [conversation],
    notifications: [notification],
    socketHandlers: {
      receive: (handler) => {
        receiveHandler = handler;
      },
      notification: (handler) => {
        notificationHandler = handler;
      },
      hidden: (handler) => {
        hiddenHandler = handler;
      },
      restored: (handler) => {
        restoredHandler = handler;
      },
      token: (listener) => {
        tokenHandler = listener;
      },
    },
  });
}

export async function renderApp(pathname = '/en/events') {
  const view = await renderWithApp(<Probe />, { pathname });
  await waitFor(() => expect(app.isAuthLoading).toBe(false));
  return view;
}

export async function navigateApp(view: RenderResult, pathname: string) {
  setPathname(pathname);
  await act(async () => {
    view.rerender(
      <AppProvider>
        <Probe />
      </AppProvider>
    );
  });
}

export async function signIn() {
  await act(async () => {
    await app.handleAuthSuccess(member, 'token-1');
  });
  await waitFor(() => expect(app.isAuthenticated).toBe(true));
}

export async function closeDialog() {
  await screen.findByRole('dialog');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

export function resetAppContextTest() {
  vi.restoreAllMocks();
  setPathname('/en/events');
  stubBase();
}
