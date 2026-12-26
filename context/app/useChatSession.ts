'use client';

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { ChatConversation, ChatMessage, InviteItem } from '@/lib/types';
import type { ChatPageInfo } from '@/lib/chatSession';
import type { Language } from '@/lib/i18n';
import { DICTIONARY } from '@/lib/i18n';
import { api } from '@/lib/api';
import { socketService } from '@/lib/socket';
import { ChatSession } from '@/lib/chatSession';
import { pathWithoutLocale } from '@/lib/routes';

interface UseChatSessionOptions {
  currentUserIdRef: MutableRefObject<string>;
  pathnameRef: MutableRefObject<string>;
  langRef: MutableRefObject<Language>;
  addToast: (message: string, type?: 'success' | 'error') => void;
  setInvites: (
    updater: (previous: { received: InviteItem[]; sent: InviteItem[] }) => {
      received: InviteItem[];
      sent: InviteItem[];
    }
  ) => void;
  setInvitesError?: (failed: boolean) => void;
  sessionEpochRef: MutableRefObject<number>;
}

/**
 * Owns the chat controller and the React state it writes: conversations, the
 * active thread and message history. The provider supplies the session refs and
 * the invite setter that socket notifications also update.
 */
export function useChatSession({
  currentUserIdRef,
  pathnameRef,
  langRef,
  addToast,
  setInvites,
  setInvitesError,
  sessionEpochRef,
}: UseChatSessionOptions) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messagesMap, setMessagesMap] = useState<Record<string, ChatMessage[]>>({});
  const [messagePages, setMessagePages] = useState<Record<string, ChatPageInfo>>({});
  const [conversationsError, setConversationsError] = useState(false);

  // Read by the controller at call time; it must not be re-created.
  const conversationsRef = useRef<ChatConversation[]>([]);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // One owner for the chat session wiring (rooms, notifications, opening a
  // thread, sends). The provider supplies the browser adapters; the regression
  // suite instantiates this same class with test adapters.
  const chatSessionRef = useRef<ChatSession | null>(null);
  if (!chatSessionRef.current) {
    chatSessionRef.current = new ChatSession({
      api,
      transport: { joinConversation: (id) => socketService.joinConversation(id) },
      state: {
        getConversations: () => conversationsRef.current,
        setConversations,
        setInvites,
        setActiveConvId,
        setMessagesMap,
        setMessagePages,
      },
      getCurrentUserId: () => currentUserIdRef.current,
      isChatRoute: () => pathWithoutLocale(pathnameRef.current) === '/chat',
      notify: addToast,
      sendFailedMessage: () => DICTIONARY[langRef.current].chatUi.sendFailed,
      loadOlderFailedMessage: () => DICTIONARY[langRef.current].chatUi.loadOlderFailed,
    });
  }
  const chatSession: ChatSession = chatSessionRef.current;

  const applyConversations = useCallback(
    (convs: ChatConversation[]) => chatSession.applyConversations(convs),
    [chatSession]
  );

  const openConversations = useCallback(
    (convs: ChatConversation[]) => chatSession.openLoadedConversations(convs),
    [chatSession]
  );

  const selectConversation = useCallback(
    (conversationId: string | null) => chatSession.selectConversation(conversationId),
    [chatSession]
  );

  const loadOlderMessages = useCallback(
    (conversationId: string) => chatSession.loadOlderMessages(conversationId),
    [chatSession]
  );

  const refreshConversations = useCallback(async () => {
    const epoch = sessionEpochRef.current;
    const conversations = await chatSession.refreshConversations();
    if (epoch !== sessionEpochRef.current) return;
    setConversationsError(!conversations);
  }, [chatSession, sessionEpochRef]);

  const refreshInvites = useCallback(async () => {
    const epoch = sessionEpochRef.current;
    const invites = await chatSession.refreshInvites();
    if (epoch !== sessionEpochRef.current) return;
    setInvitesError?.(!invites);
  }, [chatSession, sessionEpochRef, setInvitesError]);

  const resetChat = useCallback(() => {
    chatSession.reset();
    setConversations([]);
    setConversationsError(false);
    setActiveConvId(null);
    setMessagesMap({});
    // The controller's reset already clears the paging mirror.
  }, [chatSession]);

  return {
    conversations,
    conversationsError,
    setConversations,
    setConversationsError,
    activeConvId,
    messagesMap,
    messagePages,
    chatSession,
    applyConversations,
    openConversations,
    selectConversation,
    loadOlderMessages,
    refreshConversations,
    refreshInvites,
    resetChat,
    setMessagesMap,
  };
}
