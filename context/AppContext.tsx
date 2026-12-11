'use client';

/**
 * Public entry point for the application context.
 *
 * The implementation lives in focused feature hooks under `context/app`:
 * session/auth, events, invites, chat, nearby, notifications, profile, safety,
 * toasts and the global modal stack. This file stays small so consumers keep a
 * stable import path while the provider is free to grow by composition, not by
 * one large file.
 */
export { AppProvider } from './app/AppProvider';
export { useApp } from './app/context';
export type { AppContextType } from './app/types';
