/**
 * Web Share rejects with an `AbortError` when the user closes the share sheet.
 * `@capacitor/share` rejects with "Share canceled" (iOS and Android) when the
 * system sheet is dismissed. Both mean the user backed out, not a failure.
 */
export function isShareCancel(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  if (name === 'AbortError') return true;
  if (typeof message !== 'string') return false;
  const normalized = message.trim().toLowerCase();
  return normalized === 'share canceled' || normalized === 'share cancelled';
}
