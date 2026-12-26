'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { ChatTab } from '@/components/app/ChatTab';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { MessageCircle } from '@/components/icons';

export function ChatPageView() {
  const {
    conversations,
    conversationsError,
    activeConvId,
    setActiveConvId,
    messagesMap,
    messagePages,
    handleSendMessage,
    handleLoadOlderMessages,
    handleBlockUser,
    openEventById,
    openReport,
    refreshConversations,
    lang,
    t,
  } = useApp();

  const currentMessages = activeConvId ? messagesMap[activeConvId] || [] : [];
  const hasMoreHistory = Boolean(activeConvId && messagePages[activeConvId]?.hasMore);

  return (
    <ProtectedRoute>
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[9px] bg-brand-wash text-brand">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold text-ink">{t.chat}</h1>
              <p className="text-[11px] leading-5 text-ink/70">
                {t.chatUi.subtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="h-[calc(100dvh-15.5rem)] min-h-[500px] lg:h-[calc(100vh-12rem)] lg:min-h-[560px]">
          <ChatTab
            conversations={conversations}
            activeConversationId={activeConvId}
            messages={currentMessages}
            hasMoreHistory={hasMoreHistory}
            onLoadOlder={handleLoadOlderMessages}
            onSelectConversation={(cid) => setActiveConvId(cid)}
            onSendMessage={handleSendMessage}
            onBlockUser={handleBlockUser}
            onOpenEvent={openEventById}
            loadError={conversationsError}
            onRefresh={refreshConversations}
            onReportMessage={(message) =>
              openReport({
                targetType: 'MESSAGE',
                targetId: message.id,
                label: message.text.slice(0, 120),
              })
            }
            lang={lang}
          />
        </div>
      </div>
    </ProtectedRoute>
  );
}
