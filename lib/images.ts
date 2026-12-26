import type { Language } from './i18n';

/**
 * Shared image assets and helpers for event covers, cards and structured data.
 *
 * `next/image` only optimizes hosts listed in `next.config.mjs`. Events accept a
 * user-supplied image URL, so any other host must render unoptimized — otherwise
 * Next throws "hostname is not configured" and the card shows nothing.
 */
export const EVENT_PLACEHOLDER = '/assets/images/event-placeholder.png';
export const AVATAR_PLACEHOLDER = '/assets/images/avatar-placeholder.png';

/** One 1200×630 social share card per language, checked by the image-asset tests. */
export const SHARE_IMAGE_URL: Record<Language, string> = {
  fa: '/assets/images/og/tillsamanas-og-fa.jpg',
  sv: '/assets/images/og/tillsamanas-og-sv.jpg',
  en: '/assets/images/og/tillsamanas-og-en.jpg',
};

const OPTIMIZED_HOSTS = new Set(['images.unsplash.com', 'plus.unsplash.com']);

export function canOptimizeImage(src?: string | null): boolean {
  if (!src) return true;
  if (src.startsWith('/') || src.startsWith('data:') || src.startsWith('blob:')) return true;
  try {
    return OPTIMIZED_HOSTS.has(new URL(src).hostname);
  } catch {
    return false;
  }
}

/** Props for a member avatar rendered through next/image, unoptimized off-host. */
export function avatarImage(src?: string | null): { src: string; unoptimized: boolean } {
  const resolved = src || AVATAR_PLACEHOLDER;
  return { src: resolved, unoptimized: !canOptimizeImage(resolved) };
}

/** Trimmed event cover URL, or the local illustration when none was supplied. */
export function eventImageSrc(src?: string | null): string {
  const trimmed = src?.trim() ?? '';
  return trimmed || EVENT_PLACEHOLDER;
}

/** True when the event has its own cover photo rather than the default illustration. */
export function hasCustomEventImage(src?: string | null): boolean {
  return eventImageSrc(src) !== EVENT_PLACEHOLDER;
}
