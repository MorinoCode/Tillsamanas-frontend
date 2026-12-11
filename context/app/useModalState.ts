'use client';

import { useState } from 'react';
import type { User } from '@/lib/types';
import type { ReportTarget } from '@/components/app/modals/ReportModal';

/**
 * Visibility state for every modal that is not owned by the event domain.
 * This module has no auth or API dependency, so the session reset can clear
 * these modals through the returned setters without a circular hook.
 */
export function useModalState() {
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [inviteToEventUser, setInviteToEventUser] = useState<User | null>(null);
  const [suggestPlanUser, setSuggestPlanUser] = useState<User | null>(null);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);

  const openAuthModal = (mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  /** A gate or an expired action only ever asks for an existing session. */
  const requestSignIn = () => openAuthModal('login');

  return {
    isAuthModalOpen,
    authModalMode,
    reportTarget,
    selectedUser,
    inviteToEventUser,
    suggestPlanUser,
    isEditProfileOpen,
    setters: {
      setSelectedUser,
      setInviteToEventUser,
      setSuggestPlanUser,
      setReportTarget,
      setIsEditProfileOpen,
    },
    openAuthModal,
    requestSignIn,
    openReport: setReportTarget,
    closeAuthModal: () => setIsAuthModalOpen(false),
    closeReport: () => setReportTarget(null),
    closeUserProfile: () => setSelectedUser(null),
    closeInviteToEvent: () => setInviteToEventUser(null),
    closeSuggestPlan: () => setSuggestPlanUser(null),
    closeEditProfile: () => setIsEditProfileOpen(false),
  };
}

export type ModalState = ReturnType<typeof useModalState>;
