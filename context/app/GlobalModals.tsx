'use client';

import type { ReactNode } from 'react';
import type { EventItem, User } from '@/lib/types';
import type { ReportTarget } from '@/components/app/modals/ReportModal';
import { EventDetailModal } from '@/components/app/modals/EventDetailModal';
import { CreateEventModal } from '@/components/app/modals/CreateEventModal';
import { UserProfileModal } from '@/components/app/modals/UserProfileModal';
import { InviteToEventModal } from '@/components/app/modals/InviteToEventModal';
import { SuggestPlanModal } from '@/components/app/modals/SuggestPlanModal';
import { EditProfileModal } from '@/components/app/modals/EditProfileModal';
import { AuthModal } from '@/components/app/modals/AuthModal';
import { ReportModal } from '@/components/app/modals/ReportModal';
import { useApp } from './context';

interface GlobalModalsProps {
  selectedEvent: EventItem | null;
  editingEvent: EventItem | null;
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
      <EventDetailModal
        event={isAuthModalOpen ? null : selectedEvent}
        onClose={onCloseEvent}
        onToggleRsvp={app.handleToggleRsvp}
        onEdit={onEditEvent}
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
        onDecideAttendee={app.isAuthenticated ? onDecideAttendee : undefined}
        viewerIsAuthenticated={app.isAuthenticated}
        lang={app.lang}
        notice={connectionNotice}
      />

      <CreateEventModal
        isOpen={isCreateEventOpen}
        onClose={onCloseCreate}
        onCreate={app.handleCreateEvent}
        event={editingEvent}
        onUpdate={app.handleUpdateEvent}
        defaultCity={app.currentUser.city || ''}
        lang={app.lang}
      />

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
