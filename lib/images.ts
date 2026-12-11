/**
 * `next/image` only optimizes hosts listed in `next.config.mjs`. Events accept a
 * user-supplied image URL, so any other host must render unoptimized — otherwise
 * Next throws "hostname is not configured" and the card shows nothing.
 */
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
