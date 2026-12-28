import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatTab } from '@/components/app/ChatTab';
import { InvitesTab } from '@/components/app/InvitesTab';
import { NearbyTab } from '@/components/app/NearbyTab';
import { MobileNav } from '@/components/MobileNav';
import { api } from '@/lib/api';
import { invokeReactHandler, makeEvent, member, renderWithApp } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';
import type { ChatConversation, ChatMessage, InviteItem, User } from '@/lib/types';

const other: User = { ...member, id: 'u2', name: 'Ali', age: 29, city: 'Uppsala', distanceKm: 4.2 };
const conversation: ChatConversation = {
  id: 'c1',
  participant: other,
  contextType: 'EVENT',
  contextTitle: 'Poetry night',
  isDemo: false,
  lastMessage: 'See you there',
  lastMessageTime: '12:00',
  unreadCount: 2,
};
const messages: ChatMessage[] = [
  {
    id: 'm1',
    conversationId: 'c1',
    senderId: 'u2',
    text: 'Hello from Ali',
    time: '12:00',
    isFromMe: false,
  },
  {
    id: 'm2',
    conversationId: 'c1',
    senderId: 'u1',
    text: 'Hello from me',
    time: '12:01',
    isFromMe: true,
  },
];

beforeEach(() => {
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
});

describe('ChatTab', () => {
  it('renders the empty conversation and no-selection states', () => {
    render(
      <ChatTab
        conversations={[]}
        activeConversationId={null}
        messages={[]}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        lang="en"
      />
    );
    expect(screen.getByText('Chat')).toBeInTheDocument();
    expect(
      screen.getByText('No conversations yet. Send an invite or accept one to chat.')
    ).toBeInTheDocument();
    expect(screen.getByText('No conversation selected.')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Load older messages' })
    ).not.toBeInTheDocument();
  });

  it('caps a large unread count at 9+', () => {
    render(
      <ChatTab
        conversations={[{ ...conversation, unreadCount: 12 }]}
        activeConversationId={null}
        messages={[]}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        lang="en"
      />
    );
    expect(screen.getByText('9+')).toBeInTheDocument();
  });

  it('clears a draft on a thread change, restores it after a failed send, and aligns bubbles logically', async () => {
    const second: ChatConversation = {
      ...conversation,
      id: 'c2',
      participant: { ...other, id: 'u3', name: 'Nima' },
    };
    const onSendMessage = vi.fn().mockResolvedValue(false);
    const view = render(
      <ChatTab
        conversations={[conversation, second]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={onSendMessage}
        lang="en"
      />
    );

    expect(screen.getByText('Hello from me').closest('div')).toHaveClass('self-end');
    expect(screen.getByText('Hello from Ali').closest('div')).toHaveClass('self-start');

    fireEvent.change(screen.getByPlaceholderText('Type a message...'), {
      target: { value: 'Private note' },
    });
    view.rerender(
      <ChatTab
        conversations={[conversation, second]}
        activeConversationId="c2"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={onSendMessage}
        lang="en"
      />
    );
    expect(screen.getByPlaceholderText('Type a message...')).toHaveValue('');

    fireEvent.change(screen.getByPlaceholderText('Type a message...'), {
      target: { value: 'Retry me' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    await waitFor(() => expect(onSendMessage).toHaveBeenCalledWith('c2', 'Retry me'));
    await waitFor(() =>
      expect(screen.getByPlaceholderText('Type a message...')).toHaveValue('Retry me')
    );
  });

  it('loads older history and disables the control while the page is in flight', async () => {
    let resolveOlder: (value: boolean) => void = () => {};
    const onLoadOlder = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveOlder = resolve;
        })
    );
    const view = render(
      <ChatTab
        conversations={[conversation]}
        activeConversationId="c1"
        messages={messages}
        hasMoreHistory
        onLoadOlder={onLoadOlder}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        lang="en"
      />
    );
    const button = screen.getByRole('button', { name: 'Load older messages' });
    fireEvent.click(button);
    expect(onLoadOlder).toHaveBeenCalledWith('c1');
    await waitFor(() => expect(button).toBeDisabled());
    expect(button).toHaveTextContent('Loading older messages...');

    await act(async () => {
      resolveOlder(false);
    });
    await waitFor(() => expect(button).toBeEnabled());
    expect(button).toHaveTextContent('Load older messages');

    // Without a loader the flag alone must not render a dead control.
    view.rerender(
      <ChatTab
        conversations={[conversation]}
        activeConversationId="c1"
        messages={messages}
        hasMoreHistory
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        lang="en"
      />
    );
    expect(
      screen.queryByRole('button', { name: 'Load older messages' })
    ).not.toBeInTheDocument();
  });

  it('ignores an empty submit in an open thread', () => {
    const onSend = vi.fn();
    render(
      <ChatTab
        conversations={[conversation]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={onSend}
        lang="en"
      />
    );
    const input = screen.getByPlaceholderText('Type a message...');
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
    expect(onSend).not.toHaveBeenCalled();
  });

  it('selects, sends, reports and blocks from an open thread', () => {
    const onSelect = vi.fn();
    const onSend = vi.fn();
    const onBlock = vi.fn();
    const onReport = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(
      <ChatTab
        conversations={[conversation]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={onSelect}
        onSendMessage={onSend}
        onBlockUser={onBlock}
        onReportMessage={onReport}
        lang="en"
      />
    );

    expect(screen.getByText('Hello from Ali')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Block member' }));
    expect(onBlock).toHaveBeenCalledWith('u2', true);
    fireEvent.click(screen.getByRole('button', { name: /report/i }));
    expect(onReport).toHaveBeenCalledWith(messages[0]);

    const input = screen.getByPlaceholderText('Type a message...');
    fireEvent.change(input, { target: { value: '  A new message  ' } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
    expect(onSend).toHaveBeenCalledWith('c1', 'A new message');
    expect(input).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: 'Back to conversations' }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('opens the event behind a conversation from its context badge', () => {
    const onOpenEvent = vi.fn();
    const { rerender } = render(
      <ChatTab
        conversations={[{ ...conversation, eventId: 'e1' }]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onOpenEvent={onOpenEvent}
        lang="sv"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Poetry night' }));
    expect(onOpenEvent).toHaveBeenCalledWith('e1');

    // Without a handler the title stays a plain label, not a dead control.
    rerender(
      <ChatTab
        conversations={[{ ...conversation, eventId: 'e1' }]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        lang="sv"
      />
    );
    expect(
      screen.queryByRole('button', { name: 'Poetry night' })
    ).not.toBeInTheDocument();
  });

  it('sends a typed message from the Swedish thread', () => {
    const onSend = vi.fn();
    render(
      <ChatTab
        conversations={[{ ...conversation, isDemo: true }]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={onSend}
        lang="sv"
      />
    );
    expect(screen.getByText('Hello from Ali')).toBeInTheDocument();
    const input = screen.getByPlaceholderText('Skriv ett meddelande...');
    // The send control has its own label, not the placeholder repeated.
    expect(screen.getByRole('button', { name: 'Skicka meddelande' })).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'Hej!' } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
    expect(onSend).toHaveBeenCalledWith('c1', 'Hej!');
    expect(input).toHaveValue('');
  });

  it('localizes the safety controls for a Swedish member', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onBlock = vi.fn();
    const blocked = { ...conversation, isBlocked: true, blockedByMe: true };
    const { rerender } = render(
      <ChatTab
        conversations={[]}
        activeConversationId={null}
        messages={[]}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        lang="sv"
      />
    );
    expect(
      screen.getByText('Inga samtal än. Skicka en inbjudan eller acceptera en för att chatta.')
    ).toBeInTheDocument();
    expect(screen.getByText('Inget samtal valt.')).toBeInTheDocument();

    rerender(
      <ChatTab
        conversations={[conversation]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={onBlock}
        onReportMessage={vi.fn()}
        lang="sv"
      />
    );
    // The page's own copy must be Swedish too, not just the new buttons.
    expect(screen.getAllByText('Meddelanden').length).toBeGreaterThan(0);
    const gated = screen.getAllByText(/Direktchatten är upplåst genom att acceptera/)[0];
    // The full stop belongs to the sentence, not to a separate text node.
    expect(gated.textContent).toContain('«Poetry night».');
    expect(gated.textContent).not.toContain('» .');
    expect(screen.getByRole('button', { name: 'Blockera medlem' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anmäl' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Blockera medlem' }));
    expect(confirmSpy).toHaveBeenCalledWith(
      'Blockera den här medlemmen? Meddelanden stängs av åt båda hållen.'
    );
    expect(onBlock).not.toHaveBeenCalled();

    rerender(
      <ChatTab
        conversations={[{ ...conversation, isBlocked: true, blockedByMe: false }]}
        activeConversationId="c1"
        messages={[]}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        lang="sv"
      />
    );
    expect(screen.getByText('Det här samtalet är stängt.')).toBeInTheDocument();

    rerender(
      <ChatTab
        conversations={[blocked]}
        activeConversationId="c1"
        messages={[]}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={vi.fn()}
        lang="sv"
      />
    );
    expect(
      screen.getByText('Du har blockerat den här medlemmen. Häv blockeringen för att fortsätta.')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Häv blockeringen' })).toBeInTheDocument();
  });

  it('keeps the member unblocked when the confirmation is cancelled', () => {
    const onBlock = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(
      <ChatTab
        conversations={[conversation]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={onBlock}
        lang="en"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Block member' }));
    expect(onBlock).not.toHaveBeenCalled();
  });

  it('shows blocked and deleted states and the unblock action', () => {
    const onBlock = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const blocked = { ...conversation, isBlocked: true, blockedByMe: true };
    const { rerender } = render(
      <ChatTab
        conversations={[blocked]}
        activeConversationId="c1"
        messages={[]}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={onBlock}
        lang="en"
      />
    );
    expect(screen.getByText('You blocked this member. Unblock them to continue.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /unblock member/i }));
    expect(onBlock).toHaveBeenCalledWith('u2', false);

    rerender(
      <ChatTab
        conversations={[{ ...conversation, participantDeleted: true }]}
        activeConversationId="c1"
        messages={[]}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={onBlock}
        lang="en"
      />
    );
    expect(
      screen.getByText(/This member deleted their account/)
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Block member' })).not.toBeInTheDocument();
  });

  it('renders the Persian demo thread copy and report action', () => {
    const onReport = vi.fn();
    render(
      <ChatTab
        conversations={[{ ...conversation, isDemo: true }]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onReportMessage={onReport}
        lang="fa"
      />
    );
    expect(screen.getAllByText('پیام‌ها').length).toBeGreaterThan(0);
    expect(screen.getByPlaceholderText('پیام خود را بنویسید...')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /گزارش/ }));
    expect(onReport).toHaveBeenCalled();
  });

  it('falls back to the placeholder avatar when the participant has no image', () => {
    render(
      <ChatTab
        conversations={[{ ...conversation, participant: { ...other, avatarUrl: '' } }]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        lang="en"
      />
    );
    expect(screen.getByText('Hello from Ali')).toBeInTheDocument();
    expect(document.querySelectorAll('img[src*="avatar-placeholder"]').length).toBeGreaterThan(0);
  });

  it('renders off-host and malformed participant avatars unoptimized without crashing', () => {
    render(
      <ChatTab
        conversations={[
          {
            ...conversation,
            id: 'c-ext',
            participant: { ...other, id: 'u3', avatarUrl: 'https://attacker.example/a.png' },
          },
          {
            ...conversation,
            id: 'c-bad',
            participant: { ...other, id: 'u4', avatarUrl: 'not a url' },
          },
        ]}
        activeConversationId="c-ext"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        lang="en"
      />
    );
    expect(
      document.querySelector('img[src="https://attacker.example/a.png"]')
    ).toBeInTheDocument();
    expect(document.querySelector('img[src="not a url"]')).toBeInTheDocument();
  });

  it('confirms a Persian block of an unblocked member', () => {
    const onBlock = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(
      <ChatTab
        conversations={[conversation]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={onBlock}
        lang="fa"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'بلاک کاربر' }));
    expect(onBlock).toHaveBeenCalledWith('u2', true);
  });

  it('confirms a Persian block and unblocks a member blocked by me', () => {
    const onBlock = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const blocked = { ...conversation, isBlocked: true, blockedByMe: true };
    render(
      <ChatTab
        conversations={[blocked]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={onBlock}
        lang="fa"
      />
    );
    expect(
      screen.getByText('شما این کاربر را بلاک کرده‌ید. برای ادامه، بلاک را بردارید.')
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'برداشتن بلاک' }));
    expect(onBlock).toHaveBeenCalledWith('u2', false);
  });

  it('shows localized deleted and closed conversation states in Persian and Swedish', () => {
    const { rerender } = render(
      <ChatTab
        conversations={[{ ...conversation, participantDeleted: true }]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={vi.fn()}
        lang="fa"
      />
    );
    expect(screen.getByText(/این عضو حسابش را حذف کرده است/)).toBeInTheDocument();

    rerender(
      <ChatTab
        conversations={[{ ...conversation, participantDeleted: true }]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={vi.fn()}
        lang="sv"
      />
    );
    expect(screen.getByText(/Medlemmen har raderat sitt konto/)).toBeInTheDocument();

    rerender(
      <ChatTab
        conversations={[{ ...conversation, isBlocked: true, blockedByMe: false }]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={vi.fn()}
        lang="en"
      />
    );
    expect(screen.getByText('This conversation is closed.')).toBeInTheDocument();

    rerender(
      <ChatTab
        conversations={[{ ...conversation, isBlocked: true, blockedByMe: false }]}
        activeConversationId="c1"
        messages={messages}
        onSelectConversation={vi.fn()}
        onSendMessage={vi.fn()}
        onBlockUser={vi.fn()}
        lang="fa"
      />
    );
    expect(screen.getByText('این گفت‌وگو بسته شده است.')).toBeInTheDocument();
  });
});

const pendingEvent: InviteItem = {
  id: 'i1',
  type: 'EVENT',
  status: 'PENDING',
  timestamp: 'Now',
  sender: other,
  event: makeEvent({ title: 'Poetry night', isDemo: true }),
};
const acceptedPlan: InviteItem = {
  id: 'i2',
  type: 'PLAN',
  status: 'ACCEPTED',
  timestamp: 'Yesterday',
  sender: other,
  plan: { type: 'Coffee / Fika', when: 'Tomorrow', location: 'Cafe', note: 'Bring a poem' },
};
const declinedPlan: InviteItem = {
  id: 'i3',
  type: 'PLAN',
  status: 'DECLINED',
  sender: other,
  plan: { type: 'Coffee / Fika', when: 'Friday', location: 'Park' },
};
const sentEvent: InviteItem = {
  id: 'i4',
  type: 'EVENT',
  status: 'PENDING',
  recipient: other,
  event: makeEvent({ title: 'My event' }),
};

describe('InvitesTab', () => {
  it('switches tabs and shows both empty states', () => {
    render(
      <InvitesTab
        receivedInvites={[]}
        sentInvites={[]}
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onOpenChatWith={vi.fn()}
        lang="en"
      />
    );
    expect(screen.getByText('No invites in this section yet.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sent/ }));
    expect(screen.getByText('No invites in this section yet.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Received/ }));
    expect(screen.getByText('No invites in this section yet.')).toBeInTheDocument();
  });

  it('accepts, declines, opens chat and renders all invite statuses and plan details', async () => {
    const onAccept = vi.fn();
    const onDecline = vi.fn();
    const onChat = vi.fn();
    const { rerender } = render(
      <InvitesTab
        receivedInvites={[pendingEvent, acceptedPlan, declinedPlan]}
        sentInvites={[]}
        onAccept={onAccept}
        onDecline={onDecline}
        onOpenChatWith={onChat}
        lang="en"
      />
    );
    expect(screen.getByText('Poetry night')).toBeInTheDocument();
    expect(screen.getByText(/Bring a poem/)).toBeInTheDocument();
    expect(screen.getByText(/Accepted/)).toBeInTheDocument();
    expect(screen.getByText(/Declined/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Accept/ }));
    expect(onAccept).toHaveBeenCalledWith('i1');
    // The row is removed while the decision is in flight; it returns when the
    // mocked accept resolves immediately.
    const declineButton = await screen.findByRole('button', { name: 'Decline' });
    fireEvent.click(declineButton);
    expect(onDecline).toHaveBeenCalledWith('i1');
    fireEvent.click(screen.getByRole('button', { name: /Chat/ }));
    expect(onChat).toHaveBeenCalledWith('u2');

    rerender(
      <InvitesTab
        receivedInvites={[]}
        sentInvites={[sentEvent]}
        onAccept={onAccept}
        onDecline={onDecline}
        onOpenChatWith={onChat}
        lang="en"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Sent/ }));
    expect(screen.getByText('My event')).toBeInTheDocument();
    expect(screen.getByText('Ali, 29')).toBeInTheDocument();
  });

  it('keeps keyboard focus in the card while deciding and on chat after success', async () => {
    let finishAccept!: (accepted: boolean) => void;
    const onAccept = vi.fn(
      () => new Promise<boolean>((resolve) => { finishAccept = resolve; })
    );
    const pendingProps = {
      receivedInvites: [pendingEvent],
      sentInvites: [],
      onAccept,
      onDecline: vi.fn(async () => true),
      onOpenChatWith: vi.fn(),
      lang: 'en' as const,
    };
    const { rerender } = render(<InvitesTab {...pendingProps} />);
    const card = screen.getByTestId('invite-card');
    const accept = within(card).getByRole('button', { name: /Accept/ });
    accept.focus();
    fireEvent.click(accept);

    await waitFor(() => expect(card).toHaveFocus());
    // The accepted row replaces the decision buttons while the request is in
    // flight. Focus follows the card, not the removed button.
    rerender(
      <InvitesTab
        {...pendingProps}
        receivedInvites={[{ ...pendingEvent, status: 'ACCEPTED' }]}
      />
    );
    expect(card).toHaveFocus();

    await act(async () => finishAccept(true));
    await waitFor(() =>
      expect(within(card).getByRole('button', { name: /Chat/ })).toHaveFocus()
    );
  });

  it('leaves a failed or rejected decision retryable', async () => {
    const onAccept = vi.fn(async () => {
      throw new Error('offline');
    });
    const onDecline = vi.fn(async () => false);
    render(
      <InvitesTab
        receivedInvites={[pendingEvent]}
        sentInvites={[]}
        onAccept={onAccept}
        onDecline={onDecline}
        onOpenChatWith={vi.fn()}
        lang="en"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Accept/ }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Accept/ })).toBeEnabled()
    );
    expect(screen.queryByText('Accepted')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Decline' })).toBeEnabled()
    );
    expect(screen.queryByText('Declined')).not.toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
  });

  it('keeps a pending decision on another invite when an earlier one finishes', async () => {
    let finishAccept!: (accepted: boolean) => void;
    let finishDecline!: (declined: boolean) => void;
    const onAccept = vi.fn(() => new Promise<boolean>((resolve) => { finishAccept = resolve; }));
    const onDecline = vi.fn(() => new Promise<boolean>((resolve) => { finishDecline = resolve; }));
    const secondInvite: InviteItem = {
      ...pendingEvent,
      id: 'i2',
      plan: { ...pendingEvent.plan!, note: 'Second pending invite' },
    };
    render(
      <InvitesTab
        receivedInvites={[pendingEvent, secondInvite]}
        sentInvites={[]}
        onAccept={onAccept}
        onDecline={onDecline}
        onOpenChatWith={vi.fn()}
        lang="en"
      />
    );
    const [firstCard, secondCard] = screen.getAllByTestId('invite-card');
    fireEvent.click(within(firstCard).getByRole('button', { name: /Accept/ }));
    fireEvent.click(within(secondCard).getByRole('button', { name: 'Decline' }));
    expect(onDecline).toHaveBeenCalledWith('i2');
    // Both invites are in flight: neither decision row is reachable.
    expect(within(firstCard).queryByRole('button', { name: /Accept|Decline/ })).toBeNull();
    expect(within(secondCard).queryByRole('button', { name: /Accept|Decline/ })).toBeNull();

    await act(async () => finishAccept(true));
    // Only the finished invite returns; the second is still in flight.
    expect(within(firstCard).getByRole('button', { name: /Accept/ })).toBeInTheDocument();
    expect(within(secondCard).queryByRole('button', { name: 'Decline' })).toBeNull();
    await act(async () => finishDecline(true));
    await waitFor(() =>
      expect(within(secondCard).getByRole('button', { name: 'Decline' })).toBeInTheDocument()
    );
  });

  it('ignores a second synchronous decision before the row unmounts', async () => {
    let finishAccept!: (accepted: boolean) => void;
    const onAccept = vi.fn(
      () => new Promise<boolean>((resolve) => { finishAccept = resolve; })
    );
    render(
      <InvitesTab
        receivedInvites={[pendingEvent]}
        sentInvites={[]}
        onAccept={onAccept}
        onDecline={vi.fn()}
        onOpenChatWith={vi.fn()}
        lang="en"
      />
    );
    const accept = screen.getByRole('button', { name: /Accept/ });
    act(() => {
      invokeReactHandler(accept, 'onClick');
      invokeReactHandler(accept, 'onClick');
    });
    expect(onAccept).toHaveBeenCalledTimes(1);
    await act(async () => finishAccept(true));
  });

  it('hides accept on a cancelled event and ignores a repeated decision', async () => {
    const onAccept = vi.fn();
    const onDecline = vi.fn();
    const cancelled: InviteItem = {
      ...pendingEvent,
      event: makeEvent({
        title: 'Poetry night',
        cancelledAt: new Date().toISOString(),
        cancelledReason: 'Rain',
      }),
    };
    const { rerender } = render(
      <InvitesTab
        receivedInvites={[cancelled]}
        sentInvites={[]}
        onAccept={onAccept}
        onDecline={onDecline}
        onOpenChatWith={vi.fn()}
        lang="en"
      />
    );
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Accept/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(onDecline).toHaveBeenCalledWith('i1');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Decline' })).toBeEnabled()
    );

    for (const [lang, copy] of [
      ['fa', 'لغو شد'],
      ['sv', 'Inställt'],
    ] as const) {
      rerender(
        <InvitesTab
          receivedInvites={[cancelled]}
          sentInvites={[]}
          onAccept={onAccept}
          onDecline={onDecline}
          onOpenChatWith={vi.fn()}
          lang={lang}
        />
      );
      expect(screen.getByText(copy)).toBeInTheDocument();
    }

    onAccept.mockImplementation(() => new Promise<void>(() => {}));
    rerender(
      <InvitesTab
        receivedInvites={[pendingEvent]}
        sentInvites={[]}
        onAccept={onAccept}
        onDecline={onDecline}
        onOpenChatWith={vi.fn()}
        lang="en"
      />
    );
    const declineCalls = onDecline.mock.calls.length;
    const accept = screen.getByRole('button', { name: /Accept/ });
    fireEvent.click(accept);
    expect(onAccept).toHaveBeenCalledTimes(1);
    // The decision row is gone while the accept is in flight: the retained old
    // node cannot send a second decision.
    expect(screen.queryByRole('button', { name: /Accept/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Decline' })).not.toBeInTheDocument();
    expect(onAccept).toHaveBeenCalledTimes(1);
    expect(onDecline).toHaveBeenCalledTimes(declineCalls);
  });

  it.each(['fa', 'sv'] as const)('renders populated invite copy in %s', (lang) => {
    render(
      <InvitesTab
        receivedInvites={[pendingEvent, acceptedPlan, declinedPlan]}
        sentInvites={[sentEvent]}
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onOpenChatWith={vi.fn()}
        lang={lang}
      />
    );
    expect(screen.getByText('Poetry night')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sent|ارسال|Skickade/i }));
    expect(screen.getByText('My event')).toBeInTheDocument();
  });

  it('renders fallbacks for an invite with missing participant and context data', () => {
    const emptyEvent = makeEvent({ title: '', startsAt: '', city: '' });
    const missingParticipant: InviteItem = {
      id: 'i5',
      type: 'EVENT',
      status: 'PENDING',
      timestamp: 'Now',
      sender: undefined,
      event: emptyEvent,
    };
    const emptyPlan: InviteItem = {
      id: 'i6',
      type: 'PLAN',
      status: 'PENDING',
      timestamp: 'Now',
      recipient: undefined,
      plan: { type: '', when: '', location: '' },
    };
    const { rerender } = render(
      <InvitesTab
        receivedInvites={[missingParticipant, emptyPlan]}
        sentInvites={[]}
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onOpenChatWith={vi.fn()}
        lang="en"
      />
    );
    expect(screen.getAllByText('Member').length).toBe(2);
    expect(screen.getByText('Event')).toBeInTheDocument();
    expect(screen.getByText('Coffee / Fika')).toBeInTheDocument();

    rerender(
      <InvitesTab
        receivedInvites={[]}
        sentInvites={[missingParticipant]}
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onOpenChatWith={vi.fn()}
        lang="en"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Sent/ }));
    expect(screen.getByText('Member')).toBeInTheDocument();
    expect(screen.getByText('Event')).toBeInTheDocument();
  });

  it('renders Persian invite copy', () => {
    render(
      <InvitesTab
        receivedInvites={[]}
        sentInvites={[]}
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onOpenChatWith={vi.fn()}
        lang="fa"
      />
    );
    expect(screen.getByText('در حال حاضر دعوتی در این بخش ندارید.')).toBeInTheDocument();
  });
});

describe('NearbyTab', () => {
  const users: User[] = [
    { ...other, isVerified: true, bio: 'Engineer', interests: ['Poetry', 'Fika'] },
    { ...other, id: 'u3', name: 'Kim', age: null, distanceKm: null, interests: [] },
  ];

  it('renders unknown, empty and populated states with actions', () => {
    const onOpen = vi.fn();
    const onInvite = vi.fn();
    const { rerender } = render(
      <NearbyTab
        users={[]}
        onOpenUser={onOpen}
        onInviteToEvent={onInvite}
        locationUnknown
        lang="en"
      />
    );
    expect(
      screen.getByText(/Your city is not set yet/)
    ).toBeInTheDocument();

    rerender(
      <NearbyTab
        users={[]}
        onOpenUser={onOpen}
        onInviteToEvent={onInvite}
        locationUnknown={false}
        lang="en"
      />
    );
    expect(screen.getByText('Nobody nearby right now.')).toBeInTheDocument();

    rerender(
      <NearbyTab
        users={users}
        onOpenUser={onOpen}
        onInviteToEvent={onInvite}
        lang="en"
      />
    );
    const cards = screen.getAllByTestId('nearby-card');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getAllByText(/^Verified · /).length).toBeGreaterThan(0);
    expect(within(cards[0]).getAllByText(/4.2 km/).length).toBeGreaterThan(0);
    // No age and no distance: neither is invented.
    expect(within(cards[1]).queryByText('Age')).not.toBeInTheDocument();
    expect(within(cards[1]).queryByText(/km/)).not.toBeInTheDocument();
    fireEvent.click(within(cards[0]).getAllByRole('button')[0]);
    expect(onOpen).toHaveBeenCalledWith(users[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /Invite to Event/ })[0]);
    expect(onInvite).toHaveBeenCalledWith(users[0]);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('labels the member card controls for Persian and Swedish readers', () => {
    const cases = [
      ['fa', 'تأییدشده', 'دعوت به ایونت'],
      ['sv', 'Verifierad', 'Bjud till evenemang'],
    ] as const;
    for (const [lang, verified, invite] of cases) {
      const onOpen = vi.fn();
      const { unmount } = render(
        <NearbyTab
          users={[users[0]]}
          onOpenUser={onOpen}
          onInviteToEvent={vi.fn()}
          lang={lang}
        />
      );
      const card = screen.getByTestId('nearby-card');
      expect(within(card).getAllByText(new RegExp(`^${verified} · `)).length).toBeGreaterThan(0);
      fireEvent.click(within(card).getByRole('button', { name: users[0].name }));
      expect(onOpen).toHaveBeenCalledWith(users[0]);
      expect(within(card).getByRole('button', { name: `${invite} — ${users[0].name}` })).toBeEnabled();
      unmount();
    }
  });

  it('renders the Persian and Swedish empty variants', () => {
    const { rerender } = render(
      <NearbyTab
        users={[]}
        onOpenUser={vi.fn()}
        onInviteToEvent={vi.fn()}
        locationUnknown
        lang="fa"
      />
    );
    expect(screen.getByText(/شهر شما هنوز مشخص نیست/)).toBeInTheDocument();
    rerender(
      <NearbyTab
        users={[]}
        onOpenUser={vi.fn()}
        onInviteToEvent={vi.fn()}
        locationUnknown={false}
        lang="fa"
      />
    );
    expect(screen.getByText('کسی در اطراف شما پیدا نشد.')).toBeInTheDocument();
    rerender(
      <NearbyTab
        users={[]}
        onOpenUser={vi.fn()}
        onInviteToEvent={vi.fn()}
        locationUnknown
        lang="sv"
      />
    );
    expect(screen.getByText('Din stad är inte angiven. Välj din stad i profilen för att se personer i närheten.')).toBeInTheDocument();
    rerender(
      <NearbyTab
        users={[]}
        onOpenUser={vi.fn()}
        onInviteToEvent={vi.fn()}
        locationUnknown={false}
        lang="sv"
      />
    );
    expect(screen.getByText('Ingen i närheten just nu.')).toBeInTheDocument();
  });

  it('renders members without avatars or interest arrays', () => {
    render(
      <NearbyTab
        users={[
          { ...users[0], avatarUrl: '' },
          { ...users[1], interests: null as unknown as string[] },
        ]}
        onOpenUser={vi.fn()}
        onInviteToEvent={vi.fn()}
        lang="en"
      />
    );
    expect(document.querySelectorAll('img[src*="avatar-placeholder"]').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('nearby-card')).toHaveLength(2);
  });
});

describe('MobileNav', () => {
  it('renders the site links for guests, with a lens only on a page in the bar', async () => {
    stubGuestBoundary();
    const landing = await renderWithApp(<MobileNav />, { pathname: '/en' });
    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    expect(within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/en',
      '/en/events',
      '/en/nearby',
      '/en#how',
      '/en#faq',
    ]);
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(nav.querySelector('[style*="translateX(0%)"]')).toBeInTheDocument();
    landing.unmount();

    await renderWithApp(<MobileNav />, { pathname: '/en/privacy' });
    expect(document.querySelector('[data-mobile-nav] [aria-current]')).toBeNull();
    expect(document.querySelector('[data-mobile-nav] [style*="translateX"]')).toBeNull();
  });

  it('follows the landing sections while scrolling, right to left in Persian', async () => {
    stubGuestBoundary();
    const tops: Record<string, number> = { how: 100, faq: 900 };
    const sections = Object.keys(tops).map((id) => {
      const section = document.createElement('section');
      section.id = id;
      section.getBoundingClientRect = () => ({ top: tops[id] }) as DOMRect;
      document.body.append(section);
      return section;
    });
    try {
      await renderWithApp(<MobileNav />, { pathname: '/' });
      const nav = document.querySelector('[data-mobile-nav]') as HTMLElement;
      expect(nav.querySelector('[aria-current="location"]')).toHaveAttribute('href', '/#how');
      expect(nav.querySelector('[style*="translateX(-300%)"]')).toBeInTheDocument();

      Object.assign(tops, { how: -1000, faq: 0 });
      fireEvent.scroll(window);
      expect(nav.querySelector('[aria-current="location"]')).toHaveAttribute('href', '/#faq');

      Object.assign(tops, { how: 900, faq: 1800 });
      fireEvent.scroll(window);
      expect(nav.querySelector('[aria-current="page"]')).toHaveAttribute('href', '/');
    } finally {
      sections.forEach((section) => section.remove());
    }
  });

  it('renders member navigation with badges and active state', async () => {

    stubMemberBoundary({
      invites: { received: [pendingEvent], sent: [] },
      conversations: [{ ...conversation, unreadCount: 3 }],
    });
    vi.spyOn(api, 'getMessagePage').mockResolvedValue(null);
    await renderWithApp(<MobileNav />, { pathname: '/en/events' });
    const nav = await screen.findByRole('navigation', { name: /main navigation/i });
    expect(within(nav).getByRole('link', { name: /Events/ })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(within(nav).getByRole('link', { name: /Invites/ })).toHaveTextContent('1');
    expect(within(nav).getByRole('link', { name: /Chat/ })).toHaveTextContent('3');
    expect(within(nav).getByRole('link', { name: /Profile/ })).toHaveAttribute(
      'href',
      '/en/profile'
    );
  });

  it('renders the active profile avatar link', async () => {
    stubMemberBoundary();
    await renderWithApp(<MobileNav />, { pathname: '/en/profile' });
    const profile = await screen.findByRole('link', { name: /Profile/ });
    expect(profile).toHaveAttribute('aria-current', 'page');
    expect(profile.querySelector('img')).toBeInTheDocument();
  });

  it('caps large badges at 99+ and falls back to the user icon without an avatar', async () => {
    stubMemberBoundary({
      user: { ...member, avatarUrl: '' },
      invites: {
        received: Array.from({ length: 120 }, (_, index) => ({
          ...pendingEvent,
          id: `pending-${index}`,
        })),
        sent: [],
      },
    });
    await renderWithApp(<MobileNav />, { pathname: '/en/events' });
    const nav = await screen.findByRole('navigation', { name: /main navigation/i });
    expect(within(nav).getByRole('link', { name: /Invites/ })).toHaveTextContent('99+');
    const profile = within(nav).getByRole('link', { name: /Profile/ });
    expect(profile.querySelector('img')).toBeNull();
  });
});
