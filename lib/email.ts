/**
 * The auth forms and the email-change form accept the same practical shape.
 * Keeping it here means a fix or a test cannot drift between the four forms.
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}
