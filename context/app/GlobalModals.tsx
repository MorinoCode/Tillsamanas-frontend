'use client';

import React, { Suspense, type ReactNode, lazy } from 'react';
import type { EventItem, User } from '@/lib/types';
import type { ReportTarget } from '@/components/app/modals/ReportModal';
import { UserProfileModal } from '@/components/app/modals/UserProfileModal';
import { InviteToEventModal } from '@/components/app/modals/InviteToEventModal';
import { SuggestPlanModal } from '@/components/app/modals/SuggestPlanModal';
import { EditProfileModal } from '@/components/app/modals/EditProfileModal';
import { AuthModal } from '@/components/app/modals/AuthModal';
import { ReportModal } from '@/components/app/modals/ReportModal';
import { useApp } from './context';

// Heavy modals loaded dynamically to reduce initial bundle size
const EventDetailModal = lazy(
  () => import('@/components/app/modals/EventDetailModal').then((m) => ({ default: m.EventDetailModal }))
);
const CreateEventModal = lazy(
  () => import('@/components/app/modals/CreateEventModal').then((m) => ({ default: m.CreateEventModal }))
);

interface GlobalModalsProps {
  selectedEvent: EventItem | null;
  editingEvent: EventItem | null;
  copiedEvent: EventItem | null;
  isCreateEventOpen: boolean;
  selectedUser: User | null;
  inviteToEventUser: User | null;
  suggestPlanUser: User | null;
  isEditProfileOpen: boolean;
  isAuthModalOpen: boolean;
  authModalMode: 'login' | 'register';
  reportTarget: ReportTarget | null;
  /** The same live notice, rendered inside dialogs for keyboard users. */
  connectionNotice?: ReactNode;
  onDecideAttendee: (
    eventId: string,
    userId: string,
    approve: boolean,
    reason?: string
  ) => Promise<boolean>;
  onRemoveAttendee: (eventId: string, userId: string, reason?: string) => Promise<boolean>;
  onDeleteEvent: (eventId: string) => void;
  onCloseEvent: () => void;
  onEditEvent: (event: EventItem) => void;
  onCloseCreate: () => void;
  onCloseUser: () => void;
  onCloseInvite: () => void;
  onCloseSuggest: () => void;
  onCloseEditProfile: () => void;
  onCloseAuth: () => void;
  onCloseReport: () => void;
}

/**
 * Presentation-only owner of the global modal stack. It reads shared actions
 * from the context and receives only modal visibility and close callbacks.
 */
export function GlobalModals({
  selectedEvent,
  editingEvent,
  copiedEvent,
  isCreateEventOpen,
  selectedUser,
  inviteToEventUser,
  suggestPlanUser,
  isEditProfileOpen,
  isAuthModalOpen,
  authModalMode,
  reportTarget,
  connectionNotice,
  onDecideAttendee,
  onRemoveAttendee,
  onDeleteEvent,
  onCloseEvent,
  onEditEvent,
  onCloseCreate,
  onCloseUser,
  onCloseInvite,
  onCloseSuggest,
  onCloseEditProfile,
  onCloseAuth,
  onCloseReport,
}: GlobalModalsProps) {
  const app = useApp();

  return (
    <>
      {/* A guest RSVP opens the sign-in dialog. Never leave two aria-modal
          dialogs mounted: the event is restored when the auth dialog closes. */}
      <Suspense fallback={null}>
        <EventDetailModal
          event={isAuthModalOpen ? null : selectedEvent}
          onClose={onCloseEvent}
          onToggleRsvp={app.handleToggleRsvp}
          onEdit={onEditEvent}
          onCopy={app.openCopyEvent}
          onCancel={app.handleCancelEvent}
          onOpenUser={app.isAuthenticated ? app.openUserProfile : undefined}
          onBlockHost={app.isAuthenticated ? app.handleBlockUser : undefined}
          onReportEvent={
            app.isAuthenticated
              ? (eventId) =>
                  app.openReport({
                    targetType: 'EVENT',
                    targetId: eventId,
                    label: selectedEvent?.title,
                  })
              : undefined
          }
          onReportMessage={
            app.isAuthenticated
              ? (messageId, label) =>
                  app.openReport({
                    targetType: 'MESSAGE',
                    targetId: messageId,
                    label,
                  })
              : undefined
          }
          onDecideAttendee={app.isAuthenticated ? onDecideAttendee : undefined}
          onRemoveAttendee={app.isAuthenticated ? onRemoveAttendee : undefined}
          onDelete={app.isAuthenticated ? onDeleteEvent : undefined}
          onSignIn={() => app.openAuthModal('login')}
          viewerIsAuthenticated={app.isAuthenticated}
          currentUserId={app.isAuthenticated ? app.currentUser.id : undefined}
          lang={app.lang}
          getSessionEpoch={app.getSessionEpoch}
          notice={connectionNotice}
        />
      </Suspense>

      <Suspense fallback={null}>
        <CreateEventModal
          isOpen={isCreateEventOpen}
          onClose={onCloseCreate}
          onCreate={app.handleCreateEvent}
          event={editingEvent}
          template={copiedEvent}
          onUpdate={app.handleUpdateEvent}
          defaultCity={app.currentUser.city || ''}
          canHostExclusive={app.currentUser.canHostExclusive === true}
          lang={app.lang}
        />
      </Suspense>

      <UserProfileModal
        user={selectedUser}
        onClose={onCloseUser}
        onInviteToEvent={app.openInviteToEvent}
        onSuggestPlan={app.openSuggestPlan}
        onBlock={app.handleBlockUser}
        onReport={(user) =>
          app.openReport({ targetType: 'PROFILE', targetId: user.id, label: user.name })
        }
        lang={app.lang}
      />

      <InviteToEventModal
        user={inviteToEventUser}
        events={app.events}
        currentUserId={app.currentUser.id}
        onClose={onCloseInvite}
        onSendInvite={app.handleSendEventInvite}
        lang={app.lang}
      />

      <SuggestPlanModal
        user={suggestPlanUser}
        onClose={onCloseSuggest}
        onSendPlan={app.handleSendPlanInvite}
        lang={app.lang}
      />

      <EditProfileModal
        user={app.currentUser}
        isOpen={isEditProfileOpen}
        onClose={onCloseEditProfile}
        onSave={app.handleUpdateProfile}
        lang={app.lang}
        notice={connectionNotice}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={onCloseAuth}
        onSuccess={app.handleAuthSuccess}
        lang={app.lang}
        initialMode={authModalMode}
      />

      <ReportModal
        target={reportTarget}
        onClose={onCloseReport}
        onSubmit={app.handleReport}
        lang={app.lang}
      />
    </>
  );
}
