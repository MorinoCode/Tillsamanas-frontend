/**
 * Replay protection for Google and Apple ID tokens. The provider only sees the
 * SHA-256 hash and signs it into the token; the API requires the raw value, so
 * a leaked token is useless without this browser's secret.
 */
export async function createOAuthNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return { raw, hashed: toHex(new Uint8Array(digest)) };
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
