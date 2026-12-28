'use client';

import type { EventItem, User } from '@/lib/types';
import type { EventState } from './useEventState';
import type { ModalState } from './useModalState';

type OpenerModalState = Pick<ModalState, 'requestSignIn' | 'setters'>;

interface UseAppOpenersOptions {
  modalState: OpenerModalState;
  eventState: EventState;
  isAuthenticated: boolean;
  currentUser: User;
  addToast: (message: string, type?: 'success' | 'error') => void;
  toastText: (fa: string, sv: string, en: string) => string;
}

/**
 * App-level actions that couple authentication with opening a modal. Keeping
 * the gate here means the provider stays a composition root instead of holding
 * auth copy and event-editor rules inline.
 */
export function useAppOpeners({
  modalState,
  eventState,
  isAuthenticated,
  currentUser,
  addToast,
  toastText,
}: UseAppOpenersOptions) {
  const { setters } = modalState;

  // `action` is optional: some entry points only need the sign-in prompt (and
  // the toast) without a follow-up action to resume.
  const requireAuthAction = (
    action: (() => void) | undefined,
    customMessage?: string
  ) => {
    if (!isAuthenticated) {
      addToast(
        customMessage ||
          toastText(
            'برای انجام این کار ابتدا وارد حساب کاربری خود شوید.',
            'Logga in först för att fortsätta.',
            'Please sign in first.'
          ),
        'error'
      );
      modalState.requestSignIn();
      return;
    }
    action?.();
  };

  const openUserProfile = (user: User) =>
    requireAuthAction(() => setters.setSelectedUser(user));

  const openInviteToEvent = (user: User) =>
    requireAuthAction(() => setters.setInviteToEventUser(user));

  const openSuggestPlan = (user: User) =>
    requireAuthAction(() => setters.setSuggestPlanUser(user));

  const openEditProfile = () =>
    requireAuthAction(() => setters.setIsEditProfileOpen(true));

  /** Explains why the member cannot host, or runs the action. */
  const requireHost = (action: () => void) => {
    if (!isAuthenticated) {
      requireAuthAction(
        undefined,
        toastText(
          'برای ثبت و میزبانی رویداد جدید ابتدا وارد حساب خود شوید.',
          'Logga in först för att skapa ett evenemang.',
          'Please sign in to host an event.'
        )
      );
      return;
    }
    // The API rejects an unverified host at submit time. Say so before the
    // member fills the whole form instead of after their work is lost.
    if (!currentUser.isVerified && !currentUser.canHostOverride) {
      addToast(
        toastText(
          'برای ساخت ایونت ابتدا ایمیل خود را تأیید کنید. اگر به ایمیل دسترسی ندارید، از بخش پروفایل درخواست بازبینی دستی بدهید.',
          'Verifiera din e-post innan du skapar ett evenemang. Om du inte kan det kan du begära manuell granskning i profilen.',
          'Verify your email before hosting. If you cannot, request a manual review from your profile.'
        ),
        'error'
      );
      return;
    }
    action();
  };

  const openCreateEvent = () => requireHost(() => eventState.setIsCreateEventOpen(true));

  const openCopyEvent = (event: EventItem) =>
    requireHost(() => {
      eventState.closeEventDetail();
      eventState.setCopiedEvent(event);
      eventState.setIsCreateEventOpen(true);
    });

  const openEditEvent = (event: EventItem) => {
    eventState.closeEventDetail();
    eventState.setEditingEvent(event);
    eventState.setIsCreateEventOpen(true);
  };

  return {
    openUserProfile,
    openInviteToEvent,
    openSuggestPlan,
    openEditProfile,
    openCreateEvent,
    openCopyEvent,
    openEditEvent,
  };
}
