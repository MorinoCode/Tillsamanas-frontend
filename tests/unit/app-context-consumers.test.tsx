import React from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InvitesPageView } from '@/components/app/pages/InvitesPageView';
import { ChatPageView } from '@/components/app/pages/ChatPageView';
import { ProfilePageView } from '@/components/app/pages/ProfilePageView';
import { api } from '@/lib/api';
import { makeEvent, member, renderWithApp, routerMock } from './support/harness';
import { stubMemberBoundary } from './support/boundaries';
import type { ChatConversation, InviteItem } from '@/lib/types';

const other = { ...member, id: 'u2', name: 'Ali', city: 'Uppsala' };
const invite: InviteItem = {
  id: 'i1',
  type: 'EVENT',
  status: 'PENDING',
  timestamp: 'Now',
  sender: other,
  event: makeEvent({ title: 'Poetry night' }),
};
const planInvite: InviteItem = {
  id: 'i2',
  type: 'PLAN',
  status: 'PENDING',
  sender: other,
  plan: { type: 'Coffee / Fika', when: 'Tomorrow', location: 'Cafe' },
};
const conversation: ChatConversation = {
  id: 'c1',
  participant: other,
  contextType: 'EVENT',
  contextTitle: 'Poetry night',
  isDemo: false,
  lastMessage: 'Hello from Ali',
  lastMessageTime: '12:00',
  unreadCount: 1,
};

beforeEach(() => {
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
});

describe('AppContext consumer wiring', () => {
  it('accepts and declines invites through InvitesPageView', async () => {
    stubMemberBoundary({
      invites: { received: [invite, planInvite], sent: [] },
      conversations: [conversation],
    });
    vi.spyOn(api, 'acceptInvite').mockResolvedValue({ success: true, conversationId: 'c1' });
    vi.spyOn(api, 'declineInvite').mockResolvedValue(true);
    routerMock.push.mockClear();
    routerMock.push.mockImplementation(() => undefined);
    await renderWithApp(<InvitesPageView />, { pathname: '/en/invites' });

    expect(await screen.findByText('Poetry night')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Accept/ })[0]);
    await waitFor(() => expect(api.acceptInvite).toHaveBeenCalledWith('i1'));
    expect(await screen.findByRole('button', { name: /Chat/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Chat/ }));
    expect(routerMock.push).toHaveBeenCalledWith('/en/chat');

    const decline = screen.getAllByRole('button', { name: 'Decline' })[0];
    fireEvent.click(decline);
    await waitFor(() => expect(api.declineInvite).toHaveBeenCalled());
  });

  it('renders the invites page header in Swedish, not English', async () => {
    stubMemberBoundary({ invites: { received: [invite], sent: [] } });
    await renderWithApp(<InvitesPageView />, { pathname: '/sv/invites' });
    expect(await screen.findByText('Inbjudningscenter')).toBeInTheDocument();
    expect(
      screen.getByText(/Hantera dina inkommande och utgående evenemangsinbjudningar/)
    ).toBeInTheDocument();
    expect(screen.queryByText('Invitation center')).not.toBeInTheDocument();
  });

  it('opens chat even when the invite sender has no conversation', async () => {
    stubMemberBoundary({
      invites: { received: [{ ...invite, status: 'ACCEPTED' }], sent: [] },
      conversations: [],
    });
    routerMock.push.mockClear();
    routerMock.push.mockImplementation(() => undefined);
    await renderWithApp(<InvitesPageView />, { pathname: '/en/invites' });

    fireEvent.click(await screen.findByRole('button', { name: /Chat/ }));
    expect(routerMock.push).toHaveBeenCalledWith('/en/chat');
  });

  it('sends, blocks, reports and switches conversations from ChatPageView', async () => {
    const second: ChatConversation = {
      ...conversation,
      id: 'c2',
      participant: { ...other, id: 'u3', name: 'Nima' },
      lastMessage: 'See you soon',
      unreadCount: 0,
    };
    stubMemberBoundary({ conversations: [conversation, second] });
    const message = {
      id: 'm1',
      conversationId: 'c1',
      senderId: 'u2',
      text: 'Hello from Ali',
      time: '12:00',
      isFromMe: false,
    };
    vi.mocked(api.getMessagePage).mockResolvedValue({
      messages: [message],
      hasMore: false,
      nextCursor: null,
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(api, 'blockUser').mockResolvedValue(true);
    vi.spyOn(api, 'unblockUser').mockResolvedValue(true);
    vi.spyOn(api, 'sendMessage').mockResolvedValue({
      ...message,
      id: 'm2',
      senderId: 'u1',
      text: 'Hello back',
      isFromMe: true,
    });
    vi.spyOn(api, 'report').mockResolvedValue({ success: true });

    await renderWithApp(<ChatPageView />, { pathname: '/en/chat' });
    expect((await screen.findAllByText('Hello from Ali')).length).toBeGreaterThan(0);

    const input = screen.getByPlaceholderText('Type a message...');
    fireEvent.change(input, { target: { value: ' Hello back ' } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
    await waitFor(() => expect(api.sendMessage).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: 'Block member' }));
    await waitFor(() => expect(api.blockUser).toHaveBeenCalledWith('u2'));
    expect(await screen.findByRole('button', { name: /Unblock member/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Report/ }));
    expect(await screen.findByRole('dialog', { name: 'Report a violation' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() => expect(api.report).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /Nima/ }));
    await waitFor(() => expect(api.getMessagePage).toHaveBeenCalledWith('c2'));
  });

  it('loads an older chat page from the thread control', async () => {
    stubMemberBoundary({ conversations: [conversation] });
    const latest = {
      id: 'm2',
      conversationId: 'c1',
      senderId: 'u2',
      text: 'Latest message',
      time: '12:00',
      isFromMe: false,
    };
    const older = {
      ...latest,
      id: 'm1',
      text: 'Earlier message',
      time: '11:00',
    };
    vi.mocked(api.getMessagePage).mockImplementation(async (_id, options) =>
      options?.before
        ? { messages: [older], hasMore: false, nextCursor: null }
        : { messages: [latest], hasMore: true, nextCursor: '2026-12-06T12:00:00.000Z' }
    );

    await renderWithApp(<ChatPageView />, { pathname: '/en/chat' });
    expect(await screen.findByText('Latest message')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load older messages' }));
    await waitFor(() =>
      expect(api.getMessagePage).toHaveBeenLastCalledWith('c1', {
        before: '2026-12-06T12:00:00.000Z',
      })
    );
    expect(await screen.findByText('Earlier message')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Load older messages' })
    ).not.toBeInTheDocument();
  });

  it('shows the localized copy when older history fails to load', async () => {
    stubMemberBoundary({ conversations: [conversation] });
    vi.mocked(api.getMessagePage).mockImplementation(async (_id, options) =>
      options?.before
        ? null
        : {
            messages: [
              {
                id: 'm2',
                conversationId: 'c1',
                senderId: 'u2',
                text: 'Latest message',
                time: '12:00',
                isFromMe: false,
              },
            ],
            hasMore: true,
            nextCursor: '2026-12-06T12:00:00.000Z',
          }
    );

    await renderWithApp(<ChatPageView />, { pathname: '/en/chat' });
    expect(await screen.findByText('Latest message')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load older messages' }));
    expect(
      await screen.findByText('Could not load older messages. Try again.', {
        selector: 'span.text-berry',
      })
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Load older messages' })).toBeEnabled();
  });

  it('renders a chat page with no thread and no older-history control', async () => {
    stubMemberBoundary({ conversations: [] });
    await renderWithApp(<ChatPageView />, { pathname: '/en/chat' });
    expect(
      await screen.findByText('No conversations yet. Send an invite or accept one to chat.')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Load older messages' })
    ).not.toBeInTheDocument();
  });

  it('renders the chat page header in Swedish, not English', async () => {
    // The header subtitle and the sidebar eyebrow used to fall back to English
    // on /sv/chat while the buttons around them were Swedish.
    stubMemberBoundary({ conversations: [conversation] });
    vi.mocked(api.getMessagePage).mockResolvedValue({
      messages: [],
      hasMore: false,
      nextCursor: null,
    });
    await renderWithApp(<ChatPageView />, { pathname: '/sv/chat' });
    expect(
      await screen.findByText(/Direktmeddelanden som låses upp när en inbjudan har accepterats/)
    ).toBeInTheDocument();
    expect(screen.getAllByText('Meddelanden').length).toBeGreaterThan(0);
  });

  it('opens EditProfileModal from ProfilePageView and saves through the provider', async () => {
    stubMemberBoundary({ events: [makeEvent({ isGoing: true })] });
    vi.spyOn(api, 'updateProfile').mockResolvedValue({
      success: true,
      user: { ...member, name: 'Nima' },
    });
    await renderWithApp(<ProfilePageView />, { pathname: '/en/profile' });

    fireEvent.click(await screen.findByRole('button', { name: /Edit profile/ }));
    expect(await screen.findByRole('dialog', { name: 'Edit profile' })).toBeInTheDocument();
    const name = screen.getByDisplayValue('Sara');
    fireEvent.change(name, { target: { value: 'Nima' } });
    fireEvent.submit(name.closest('form') as HTMLFormElement);
    await waitFor(() =>
      expect(api.updateProfile).toHaveBeenCalledWith(expect.objectContaining({ name: 'Nima' }))
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
