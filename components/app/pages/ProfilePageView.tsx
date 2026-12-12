'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { ProfileTab } from '@/components/app/ProfileTab';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

export function ProfilePageView() {
  const {
    currentUser,
    events,
    openEditProfile,
    handleTogglePrivateMode,
    handleToggleHosting,
    handleUpdateProfile,
    handleLogout,
    handleLogoutAll,
    handleSessionEnded,
    handleBlockUser,
    lang,
  } = useApp();

  return (
    <ProtectedRoute>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <ProfileTab
          user={currentUser}
          eventsCount={events.filter((e) => e.isGoing).length}
          onEditProfile={openEditProfile}
          onTogglePrivateMode={handleTogglePrivateMode}
          onToggleHosting={handleToggleHosting}
          onUpdateProfile={handleUpdateProfile}
          onLogout={handleLogout}
          onLogoutAll={handleLogoutAll}
          onSessionEnded={handleSessionEnded}
          onBlockChange={handleBlockUser}
          onAccountDeleted={handleSessionEnded}
          lang={lang}
        />
      </div>
    </ProtectedRoute>
  );
}
