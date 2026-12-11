import type { User } from '../types';
import { ApiShapeError } from './parse';
import type { WireUser } from './wire';

/**
 * The API may store list fields as JSON strings or comma lists. `u` is a
 * checked wire member; a missing relation must be filtered by the caller
 * instead of being cast to a `User`.
 */
export function normalizeUser(u: WireUser): User {
  if (typeof u?.id !== 'string' || typeof u.name !== 'string') {
    throw new ApiShapeError('user', 'an object with id and name');
  }
  let photos = u.photos;
  if (typeof photos === 'string') {
    try {
      photos = JSON.parse(photos);
    } catch {
      photos = [];
    }
  }

  let languages = u.languages;
  if (typeof languages === 'string') {
    languages = languages.split(',').map((s: string) => s.trim()).filter(Boolean);
  }

  let interests = u.interests;
  if (typeof interests === 'string') {
    interests = interests.split(',').map((s: string) => s.trim()).filter(Boolean);
  }

  return {
    ...u,
    age: typeof u.age === 'number' ? u.age : null,
    photos: Array.isArray(photos) ? photos : [],
    languages: Array.isArray(languages) ? languages : [],
    interests: Array.isArray(interests) ? interests : [],
  };
}
