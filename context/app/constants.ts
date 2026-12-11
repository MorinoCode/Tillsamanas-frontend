import type { User } from '@/lib/types';

/**
 * Shape-only identity for signed-out visitors. It is never presented as a
 * member: the profile screen sits behind ProtectedRoute and the navbar only
 * renders the avatar once `isAuthenticated` is true.
 */
export const GUEST_USER: User = {
  id: 'guest',
  name: '',
  age: null,
  city: '',
  avatarUrl: '',
  photos: [],
  bio: '',
  interests: [],
  languages: ['FA', 'SV', 'EN'],
  isVerified: false,
};
