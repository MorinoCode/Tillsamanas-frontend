'use client';

import React from 'react';
import { CheckCircle, AlertCircle } from '@/components/icons';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error';
}

interface ToastProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

/**
 * Toasts are the only confirmation for RSVP, invites and profile saves, so they
 * must be announced. Screen readers ignore a region that is mounted with its
 * content, which is why these live regions stay mounted permanently and only
 * their text changes; the visual stack below is `aria-hidden` to avoid reading
 * every message twice.
 */
export const Toast: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  const successes = toasts.filter((toast) => toast.type === 'success');
  const errors = toasts.filter((toast) => toast.type === 'error');

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="false">
        {successes.map((toast) => (
          <p key={toast.id}>{toast.message}</p>
        ))}
      </div>
      <div className="sr-only" role="alert" aria-live="assertive" aria-atomic="false">
        {errors.map((toast) => (
          <p key={toast.id}>{toast.message}</p>
        ))}
      </div>

      <div
        aria-hidden="true"
        data-testid="toast-stack"
        // Phones with the bottom tab bar keep toasts above it; desktop keeps
        // the compact bottom corner.
        className="pointer-events-none fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] start-6 z-50 flex flex-col gap-2 lg:bottom-6"
      >
        {toasts.map((toast) => {
          const isError = toast.type === 'error';
          return (
            <div
              key={toast.id}
              onClick={() => onDismiss(toast.id)}
              className={`pointer-events-auto flex animate-slide-up items-center gap-3 rounded-xl border border-line border-s-[3px] bg-surface px-4 py-3 shadow-xl ${
                isError ? 'border-s-berry' : 'border-s-brand'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] ${
                  isError ? 'bg-berry/10 text-berry' : 'bg-brand-wash text-brand'
                }`}
              >
                {isError ? (
                  <AlertCircle className="h-4 w-4" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
              </span>
              <span className={`text-sm font-semibold ${isError ? 'text-berry' : 'text-ink'}`}>
                {toast.message}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
};
