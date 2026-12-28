import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventGroupChat } from '@/components/app/modals/event-detail/EventGroupChat';
import { api } from '@/lib/api';
import { socketService } from '@/lib/socket';
import type { EventChatMessageItem, EventChatPage } from '@/lib/types';

let liveMessage: ((message: EventChatMessageItem) => void) | undefined;
let liveChange: ((payload: { eventId?: string }) => void) | undefined;

function message(overrides: Partial<EventChatMessageItem> = {}): EventChatMessageItem {
  return {
    id: 'm1',
    eventId: 'e1',
    senderId: 'u2',
    senderName: 'Ali',
    senderAvatar: null,
    senderDeleted: false,
    text: 'Where do we meet?',
    createdAt: new Date().toISOString(),
    ...overrides,
  } as EventChatMessageItem;
}

function page(messages: EventChatMessageItem[], overrides: Partial<EventChatPage> = {}): EventChatPage {
  return {
    eventId: 'e1',
    archived: false,
    muted: false,
    hasMore: false,
    nextCursor: null,
    messages,
    ...overrides,
  };
}

async function open(
  first: EventChatPage | null,
  overrides: Partial<React.ComponentProps<typeof EventGroupChat>> = {}
) {
  vi.mocked(api.getEventChat).mockResolvedValueOnce(first);
  const view = render(
    <EventGroupChat eventId="e1" lang="en" currentUserId="u1" onReportMessage={vi.fn()} {...overrides} />
  );
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { expanded: false }));
  });
  return view;
}

const row = (text: string) => screen.getByText(text).closest('article') as HTMLElement;
const box = () => screen.getByRole('textbox');
async function click(name: string | RegExp, scope: HTMLElement = document.body) {
  await act(async () => {
    fireEvent.click(within(scope).getByRole('button', { name }));
  });
}
async function type(text: string) {
  fireEvent.change(box(), { target: { value: text } });
  await act(async () => {
    fireEvent.keyDown(box(), { key: 'Enter' });
  });
}

describe('event conversation', () => {
  beforeEach(() => {
    vi.spyOn(api, 'getEventChat');
    vi.spyOn(api, 'sendEventChatMessage');
    vi.spyOn(api, 'editEventMessage');
    vi.spyOn(api, 'deleteEventMessage');
    vi.spyOn(api, 'setEventMuted');
    vi.spyOn(socketService, 'joinEventChat').mockImplementation(() => undefined);
    vi.spyOn(socketService, 'leaveEventChat').mockImplementation(() => undefined);
    vi.spyOn(socketService, 'onEventChatMessage').mockImplementation((handler) => {
      liveMessage = handler;
      return () => undefined;
    });
    vi.spyOn(socketService, 'onEventChatChanged').mockImplementation((handler) => {
      liveChange = handler;
      return () => undefined;
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('quotes the message a member replies to', async () => {
    await open(page([message()]));
    await click(/^Reply/);
    expect(screen.getByText('Replying to Ali')).toBeInTheDocument();
    vi.mocked(api.sendEventChatMessage).mockResolvedValueOnce({
      success: true,
      message: message({
        id: 'm2',
        senderId: 'u1',
        senderName: 'Sara',
        text: 'At the door',
        replyTo: { id: 'm1', senderName: 'Ali', text: 'Where do we meet?', deleted: false },
      }),
    });
    await type('  At the door ');

    expect(api.sendEventChatMessage).toHaveBeenCalledWith('e1', 'At the door', expect.any(String), {
      channel: 'CHAT',
      replyToId: 'm1',
    });
    expect(within(row('At the door')).getByText('Where do we meet?')).toBeInTheDocument();
    expect(screen.queryByText('Replying to Ali')).not.toBeInTheDocument();
    expect(box()).toHaveValue('');
  });

  it('lets only the author edit, and only inside the window', async () => {
    await open(
      page([
        message(),
        message({ id: 'old', senderId: 'u1', text: 'Old words', createdAt: '2026-01-01T10:00:00.000Z' }),
        message({ id: 'mine', senderId: 'u1', text: 'Fresh words' }),
      ])
    );
    expect(within(row('Where do we meet?')).queryByRole('button', { name: /^Edit/ })).toBeNull();
    expect(within(row('Old words')).queryByRole('button', { name: /^Edit/ })).toBeNull();

    await click(/^Edit/, row('Fresh words'));
    expect(box()).toHaveValue('Fresh words');
    vi.mocked(api.editEventMessage).mockResolvedValueOnce({
      success: false,
      code: 'MESSAGE_EDIT_EXPIRED',
    });
    await type('Better words');
    expect(screen.getByRole('alert')).toHaveTextContent('within 15 minutes');
    expect(box()).toHaveValue('Better words');

    vi.mocked(api.editEventMessage).mockResolvedValueOnce({
      success: true,
      message: message({
        id: 'mine',
        senderId: 'u1',
        text: 'Better words',
        editedAt: new Date().toISOString(),
      }),
    });
    await click('Save');
    expect(screen.queryByText('Fresh words')).toBeNull();
    expect(row('Better words')).toHaveTextContent('edited');
    expect(api.sendEventChatMessage).not.toHaveBeenCalled();
  });

  it('drops the edited text when the member leaves the edit with Escape', async () => {
    await open(page([message({ senderId: 'u1' })]));
    await click(/^Edit/);
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(box()).toHaveValue('');
    expect(screen.queryByText('Editing message')).toBeNull();
  });

  it('deletes after confirmation and reads the quotes again', async () => {
    await open(page([message()]), { viewerIsHost: true });
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await click(/^Delete/);
    expect(api.deleteEventMessage).not.toHaveBeenCalled();

    vi.mocked(api.deleteEventMessage).mockResolvedValueOnce({ success: false });
    await click(/^Delete/);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not delete');

    await click(/^Reply/);
    vi.mocked(api.deleteEventMessage).mockResolvedValueOnce({ success: true });
    vi.mocked(api.getEventChat).mockResolvedValueOnce(
      page([message({ text: '', deleted: true })])
    );
    await click(/^Delete/);
    const placeholder = screen.getByText('Message deleted').closest('article') as HTMLElement;
    expect(within(placeholder).queryByRole('button')).toBeNull();
    expect(screen.queryByText('Replying to Ali')).toBeNull();
  });

  it('gives a plain guest no delete button for somebody else, and reports the message', async () => {
    const onReportMessage = vi.fn();
    await open(page([message()]), { onReportMessage });
    expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull();
    await click(/^Report message/);
    expect(onReportMessage).toHaveBeenCalledWith('m1', 'Ali');
  });

  it('writes server notices and unavailable quotes in the reader’s language', async () => {
    const notice = (id: string, systemType: string, extra = {}) =>
      message({ id, text: '', systemType, ...extra } as Partial<EventChatMessageItem>);
    await open(
      page([
        notice('s1', 'GUEST_JOINED'),
        notice('s2', 'GUEST_JOINED', { senderDeleted: true }),
        notice('s3', 'EVENT_CHANGED', { systemDetail: 'time' }),
        notice('s4', 'EVENT_CHANGED', { systemDetail: 'place' }),
        notice('s5', 'EVENT_CHANGED', { systemDetail: 'time,place' }),
        notice('s6', 'EVENT_CHANGED'),
        notice('s7', 'EVENT_CANCELLED'),
        message({
          id: 'q',
          senderDeleted: true,
          text: 'Yes',
          replyTo: { id: 'x', senderName: null, text: '', deleted: true },
        }),
      ])
    );
    for (const text of [
      'Ali joined the event',
      'Former member joined the event',
      'The host changed the time',
      'The host changed the place',
      'The host changed the time and place',
      'The host changed the event',
      'The host cancelled the event',
      'This message is not available',
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });

  it('applies live messages once, replaces edits, and re-reads after a removal', async () => {
    await open(page([message()]));
    act(() => liveMessage?.(message({ text: 'Edited live', editedAt: new Date().toISOString() })));
    act(() => liveMessage?.(message({ id: 'm2', clientMessageId: 'c1', text: 'New live' })));
    act(() => liveMessage?.(message({ id: 'm2b', clientMessageId: 'c1', text: 'New live' })));
    act(() => liveMessage?.(message({ id: 'z', eventId: 'other', text: 'Elsewhere' })));
    expect(screen.queryByText('Where do we meet?')).toBeNull();
    expect(screen.getAllByText('New live')).toHaveLength(1);
    expect(screen.queryByText('Elsewhere')).toBeNull();

    act(() => liveChange?.({ eventId: 'other' }));
    expect(api.getEventChat).toHaveBeenCalledTimes(1);
    vi.mocked(api.getEventChat).mockResolvedValueOnce(page([]));
    await act(async () => liveChange?.({ eventId: 'e1' }));
    expect(screen.queryByText('New live')).toBeNull();
  });

  it('loads older messages above the ones already read', async () => {
    await open(page([message()], { hasMore: true, nextCursor: 'older-cursor' }));
    vi.mocked(api.getEventChat).mockResolvedValueOnce(null);
    await click('Older messages');
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load older');

    vi.mocked(api.getEventChat).mockResolvedValueOnce(
      page([message({ id: 'm0', text: 'Hello all' }), message()])
    );
    await click('Older messages');
    expect(api.getEventChat).toHaveBeenLastCalledWith('e1', {
      channel: 'CHAT',
      before: 'older-cursor',
    });
    expect(screen.getAllByRole('article').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Hello all'),
      expect.stringContaining('Where do we meet?'),
    ]);
    expect(screen.queryByRole('button', { name: 'Older messages' })).toBeNull();
  });

  it('mutes the event and says when that failed', async () => {
    await open(page([]));
    vi.mocked(api.setEventMuted).mockResolvedValueOnce(false);
    await click('Mute notifications');
    expect(screen.getByRole('alert')).toHaveTextContent('notification setting');
    vi.mocked(api.setEventMuted).mockResolvedValueOnce(true);
    await click('Mute notifications');
    expect(api.setEventMuted).toHaveBeenLastCalledWith('e1', true);
    expect(screen.getByRole('button', { name: 'Unmute notifications' })).toBeInTheDocument();
  });

  it('retries a failed load and closes the form when the event is archived', async () => {
    await open(null);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load group messages');
    expect(screen.queryByRole('textbox')).toBeNull();
    vi.mocked(api.getEventChat).mockResolvedValueOnce(page([message({ senderId: 'u1' })]));
    await click('Try again');

    vi.mocked(api.sendEventChatMessage).mockResolvedValueOnce({ success: false });
    await type('Hi');
    expect(screen.getByRole('alert')).toHaveTextContent('Could not send message');
    vi.mocked(api.sendEventChatMessage).mockResolvedValueOnce({ success: false, archived: true });
    await click('Send');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('archived');
    // The words stay their author's: deleting still works, editing does not.
    expect(screen.queryByRole('button', { name: /^(Edit|Reply)/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Delete/ })).toBeInTheDocument();
  });

  it('keeps public comments out of the live chat room', async () => {
    await open(page([]), { channel: 'PUBLIC', showMute: false, lang: 'sv' });
    expect(api.getEventChat).toHaveBeenCalledWith('e1', { channel: 'PUBLIC', limit: 50 });
    expect(socketService.joinEventChat).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Stäng av aviseringar' })).toBeNull();
    vi.mocked(api.sendEventChatMessage).mockResolvedValueOnce({
      success: false,
      code: 'COMMENT_PRIVATE_LOCATION',
    });
    await type('Storgatan 1');
    expect(screen.getByRole('alert')).toHaveTextContent('exakta adressen');
  });

  it('ignores a load that finishes after the section closed', async () => {
    let finish: (value: EventChatPage) => void = () => undefined;
    vi.mocked(api.getEventChat).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    render(<EventGroupChat eventId="e1" lang="en" />);
    fireEvent.click(screen.getByRole('button', { expanded: false }));
    fireEvent.click(screen.getByRole('button', { expanded: true }));
    await act(async () => finish(page([message()])));
    vi.mocked(api.getEventChat).mockResolvedValueOnce(page([]));
    fireEvent.click(screen.getByRole('button', { expanded: false }));
    await waitFor(() => expect(screen.getByText(/No messages yet/)).toBeInTheDocument());
    expect(socketService.leaveEventChat).toHaveBeenCalledWith('e1');
  });
});
