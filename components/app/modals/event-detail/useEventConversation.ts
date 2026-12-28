'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { socketService } from '@/lib/socket';
import type { EventChatMessageItem, EventChatPage, EventMessageChannel } from '@/lib/types';

const PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

/** New and edited messages share one frame, so an id we already hold is replaced. */
export function upsertMessage(
  messages: EventChatMessageItem[],
  incoming: EventChatMessageItem
): EventChatMessageItem[] {
  const index = messages.findIndex(
    (message) =>
      message.id === incoming.id ||
      Boolean(
        incoming.clientMessageId &&
          message.senderId === incoming.senderId &&
          message.clientMessageId === incoming.clientMessageId
      )
  );
  if (index === -1) return [...messages, incoming];
  return messages.map((message, position) => (position === index ? incoming : message));
}

/** Loads one event conversation and keeps it current while `open`. */
export function useEventConversation(eventId: string, channel: EventMessageChannel, open: boolean) {
  const [page, setPage] = useState<EventChatPage | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  // Only the newest read may land: a slow one must not undo a later delete,
  // or put another event's messages in this dialog.
  const requestRef = useRef(0);
  const loadedCount = useRef(0);
  loadedCount.current = page?.messages.length ?? 0;

  const reload = useCallback(async () => {
    const request = ++requestRef.current;
    setLoadFailed(false);
    const limit = Math.min(MAX_PAGE_SIZE, Math.max(PAGE_SIZE, loadedCount.current));
    const fresh = await api.getEventChat(eventId, { channel, limit });
    if (request !== requestRef.current) return;
    setLoadingOlder(false);
    if (fresh) setPage(fresh);
    else setLoadFailed(true);
  }, [eventId, channel]);

  useEffect(() => {
    if (!open) return;
    void reload();
    const invalidate = () => {
      requestRef.current += 1;
    };
    // Public comments have no live room; they load with the section.
    if (channel === 'PUBLIC') return invalidate;
    socketService.joinEventChat(eventId);
    const offMessage = socketService.onEventChatMessage((incoming) => {
      if (incoming.eventId !== eventId) return;
      setPage((current) =>
        current ? { ...current, messages: upsertMessage(current.messages, incoming) } : current
      );
    });
    const offChanged = socketService.onEventChatChanged((payload) => {
      if (payload.eventId === eventId) void reload();
    });
    return () => {
      invalidate();
      offMessage();
      offChanged();
      socketService.leaveEventChat(eventId);
    };
  }, [open, eventId, channel, reload]);

  /** Resolves false when the older page could not be loaded. */
  const loadOlder = async (): Promise<boolean> => {
    if (!page?.nextCursor || loadingOlder) return true;
    const request = requestRef.current;
    setLoadingOlder(true);
    const older = await api.getEventChat(eventId, { channel, before: page.nextCursor });
    if (request !== requestRef.current) return true;
    setLoadingOlder(false);
    if (!older) return false;
    setPage((current) => {
      if (!current) return current;
      const known = new Set(current.messages.map((message) => message.id));
      return {
        ...current,
        hasMore: older.hasMore,
        nextCursor: older.nextCursor,
        messages: [
          ...older.messages.filter((message) => !known.has(message.id)),
          ...current.messages,
        ],
      };
    });
    return true;
  };

  const patch = (change: (current: EventChatPage) => EventChatPage) =>
    setPage((current) => (current ? change(current) : current));

  return { page, loadFailed, loadingOlder, reload, loadOlder, patch };
}
