import os from 'node:os';
import path from 'node:path';

/**
 * The API's file transport writes to `<os tmp>/tillsamanas-mail` when MAIL_DIR
 * is unset. Read the same directory by default, so a local Playwright run can
 * read the verification and reset emails instead of skipping those journeys.
 * An explicit MAIL_DIR still wins.
 */
export const MAIL_DIR =
  process.env.MAIL_DIR || path.join(os.tmpdir(), 'tillsamanas-mail');
