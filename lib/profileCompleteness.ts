import type { User } from './types';

export type MissingProfileField = 'name' | 'age' | 'city' | 'interests';

export type ProfileCompletenessCandidate = Pick<User, 'name' | 'age' | 'city' | 'interests'>;

/**
 * Returns every required profile field that is still missing or invalid.
 * Used on every login, OAuth sign-in, session reload, and profile refresh so
 * abandoning onboarding mid-flow can never bypass required member data.
 */
export function getMissingProfileFields(
  user: ProfileCompletenessCandidate | null | undefined
): MissingProfileField[] {
  if (!user) return ['name', 'age', 'city', 'interests'];

  const missing: MissingProfileField[] = [];
  if (typeof user.name !== 'string' || user.name.trim().length < 2) {
    missing.push('name');
  }
  if (
    typeof user.age !== 'number' ||
    !Number.isInteger(user.age) ||
    user.age < 16 ||
    user.age > 99
  ) {
    missing.push('age');
  }
  if (typeof user.city !== 'string' || user.city.trim().length === 0) {
    missing.push('city');
  }
  const interests = Array.isArray(user.interests)
    ? user.interests.filter((item) => typeof item === 'string' && item.trim().length > 0)
    : [];
  if (interests.length === 0) {
    missing.push('interests');
  }
  return missing;
}

export function needsProfileCompletion(
  user: ProfileCompletenessCandidate | null | undefined
): boolean {
  return getMissingProfileFields(user).length > 0;
}
