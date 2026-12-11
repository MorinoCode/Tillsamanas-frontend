/**
 * `npm run test:sentry`: pins the browser Sentry scrub policy.
 *
 * Run with tsx, not Next: the policy is pure and this must fail in CI if a
 * future refactor starts sending cookies, query strings or free text again.
 */
import assert from 'node:assert/strict';
import { REDACTED, scrubClientEvent } from '../lib/sentryScrub';

let checks = 0;
function check(condition: unknown, message: string): void {
  assert.ok(condition, message);
  checks += 1;
  console.log(`PASS ${checks}: ${message}`);
}

const event = {
  tags: { request_id: 'req-abc.123_XYZ', metric: 'LCP' },
  request: {
    data: { password: 'secret' },
    cookies: 'session=secret',
    headers: { authorization: 'Bearer secret' },
    query_string: 'token=secret',
    url: 'https://tillsamanas.se/auth/reset?token=secret',
  },
  breadcrumbs: [{ message: 'console log with an email a@b.se' }],
  extra: { email: 'a@b.se' },
  contexts: { request: { body: 'secret' } },
  message: 'reset token secret',
  logentry: { message: 'secret' },
  user: { email: 'a@b.se' },
  exception: {
    values: [
      {
        value: 'member a@b.se failed',
        stacktrace: {
          frames: [
            {
              filename: '/app/page.tsx',
              vars: { email: 'a@b.se' },
              context_line: 'const email = "a@b.se"',
              pre_context: ['const token = "secret"'],
              post_context: ['send(email)'],
            },
          ],
        },
      },
    ],
  },
};

const scrubbed = scrubClientEvent(event);

check(scrubbed.tags?.request_id === 'req-abc.123_XYZ', 'tags (correlation) survive');
check(scrubbed.request?.data === undefined, 'request body is removed');
check(scrubbed.request?.cookies === undefined, 'cookies are removed');
check(scrubbed.request?.headers === undefined, 'headers are removed');
check(scrubbed.request?.query_string === undefined, 'query string is removed');
check(
  scrubbed.request?.url === 'https://tillsamanas.se/auth/reset',
  'the URL keeps the path and drops the query'
);
check(scrubbed.breadcrumbs === undefined, 'breadcrumbs are removed');
check(scrubbed.extra === undefined, 'extra data is removed');
check(scrubbed.contexts === undefined, 'contexts are removed');
check(scrubbed.message === undefined, 'the event message is removed');
check(scrubbed.logentry === undefined, 'logentry is removed');
check(scrubbed.user === undefined, 'user identity is removed');
check(
  scrubbed.exception?.values?.[0].value === REDACTED,
  'the exception value is redacted'
);
const frame = scrubbed.exception?.values?.[0].stacktrace?.frames?.[0];
check(frame?.vars === undefined, 'stack frame variables are removed');
check(frame?.context_line === undefined, 'stack frame context line is removed');
check(frame?.pre_context === undefined, 'stack frame pre-context is removed');
check(frame?.post_context === undefined, 'stack frame post-context is removed');
check(
  frame?.filename === '/app/page.tsx',
  'the stack frame filename (where the error happened) survives'
);

const withoutRequest = scrubClientEvent({ message: 'only text' });
check(withoutRequest.message === undefined, 'an event without request is still scrubbed');

const vital = scrubClientEvent({ message: 'web-vital-budget-exceeded' });
check(
  vital.message === 'web-vital-budget-exceeded',
  'the fixed web-vital event identity survives'
);

console.log(`\n${checks} Sentry scrub checks passed`);
