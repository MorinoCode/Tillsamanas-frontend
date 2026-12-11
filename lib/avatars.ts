/**
 * Shared avatar choices.
 *
 * These are short URLs, not data URLs: the profile API caps `avatarUrl` at
 * 2,000 characters, so an uploaded photo encoded as base64 could never be
 * saved. The onboarding and edit-profile screens use the same list.
 */
export const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=80',
] as const;

export const PLACEHOLDER_AVATAR = '/assets/images/avatar-placeholder.png';
