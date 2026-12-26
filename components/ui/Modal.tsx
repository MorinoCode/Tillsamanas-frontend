'use client';

import React, { useEffect, useRef } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name when the dialog has no visible heading to reference. */
  label?: string;
  /** id of the visible heading inside the dialog. */
  labelledBy?: string;
  /** id of the visible explanation that describes the dialog. */
  describedBy?: string;
  children: React.ReactNode;
  panelClassName?: string;
  overlayClassName?: string;
  closeOnBackdrop?: boolean;
}

const FOCUSABLE =
  'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Open dialogs, oldest first. A nested dialog (report over an event, invite
 * over a profile) must own Escape and Tab; otherwise one key closes both and
 * both focus traps fight.
 */
const modalStack: HTMLElement[] = [];

/**
 * Shared dialog shell: scrim, paper card, focus trap, Escape/backdrop close and
 * body scroll lock. Every app modal uses it so keyboard and screen-reader
 * behavior cannot drift between screens.
 */
export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  label,
  labelledBy,
  describedBy,
  children,
  panelClassName = '',
  overlayClassName = '',
  closeOnBackdrop = true,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    restoreRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = panelRef.current!;
    modalStack.push(panel);
    const isTop = () => modalStack[modalStack.length - 1] === panel;

    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      // A failed async submit can focus its inline alert before this timer.
      // Do not steal that focus back to the first control.
      if (panel?.contains(document.activeElement)) return;
      const firstFocusable = panel?.querySelector<HTMLElement>(FOCUSABLE);
      (firstFocusable ?? panel)?.focus();
    }, 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isTop()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;

      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
      ).filter((element) => element.offsetParent !== null || element === document.activeElement);

      if (!focusables.length) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (document.activeElement === panelRef.current) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!panelRef.current.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      const wasTop = isTop();
      modalStack.splice(modalStack.lastIndexOf(panel), 1);
      // Closing a lower dialog while a child is open must not steal focus.
      if (wasTop) restoreRef.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/45 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] ${overlayClassName}`}
      onClick={closeOnBackdrop ? onClose : undefined}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={labelledBy ? undefined : label}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={`relative my-auto w-full rounded-2xl border border-line bg-surface shadow-2xl outline-none ${panelClassName}`}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};
