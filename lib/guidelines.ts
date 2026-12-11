/**
 * Must match `backend/src/services/guidelines.ts`. The API rejects an
 * acceptance of an older version, so a deploy that changes one side must change
 * the other in the same release.
 */
export const COMMUNITY_GUIDELINES_VERSION = '2026-12-01';

export const REPORT_REASON_LABELS: Record<
  string,
  { fa: string; sv: string; en: string }
> = {
  HARASSMENT: { fa: 'آزار یا تهدید', sv: 'Trakasserier eller hot', en: 'Harassment or threats' },
  SPAM: { fa: 'هرزنامه یا تبلیغ', sv: 'Spam eller reklam', en: 'Spam or advertising' },
  FAKE_PROFILE: { fa: 'پروفایل جعلی', sv: 'Falsk profil', en: 'Fake profile' },
  INAPPROPRIATE_CONTENT: {
    fa: 'محتوای نامناسب',
    sv: 'Olämpat innehåll',
    en: 'Inappropriate content',
  },
  SAFETY_RISK: { fa: 'خطر ایمنی', sv: 'Säkerhetsrisk', en: 'Safety risk' },
  OTHER: { fa: 'دلیل دیگر', sv: 'Annat', en: 'Something else' },
};
