/**
 * Browser-side Sentry scrub policy.
 *
 * The server scrubber is stricter than the SDK defaults, and the browser must
 * not be the weaker surface: breadcrumbs can contain console text and fetch
 * URLs, `extra`/`contexts` can be request-derived, and an exception message can
 * contain an email or a reset token. Keep the stack and route, drop the data.
 *
 * This is a separate module so the policy can be exercised by
 * `npm run test:sentry` without loading the SDK or a browser.
 */
export const REDACTED = '[redacted by error-tracking policy]';

// The one constant, non-user-derived message the policy keeps: it is the
// event identity for a web-vital breach, not free text.
const SAFE_MESSAGES = new Set(['web-vital-budget-exceeded']);

type ScrubbableFrame = {
  vars?: unknown;
  context_line?: unknown;
  pre_context?: unknown;
  post_context?: unknown;
};

type ScrubbableException = {
  value?: string;
  stacktrace?: { frames?: ScrubbableFrame[] };
};

export type ScrubbableEvent = {
  request?: {
    data?: unknown;
    cookies?: unknown;
    headers?: unknown;
    query_string?: unknown;
    url?: string;
  };
  breadcrumbs?: unknown;
  extra?: unknown;
  contexts?: unknown;
  message?: unknown;
  logentry?: unknown;
  user?: unknown;
  exception?: { values?: ScrubbableException[] };
};

export function scrubClientEvent<T extends ScrubbableEvent>(event: T): T {
  if (event.request) {
    delete event.request.data;
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.query_string;
    if (event.request.url) {
      try {
        const url = new URL(event.request.url);
        // Keep the path: it is the support-relevant part and cannot carry a
        // reset/verify token, unlike the query string.
        event.request.url = `${url.origin}${url.pathname}`;
      } catch {
        event.request.url = undefined;
      }
    }
  }
  delete event.breadcrumbs;
  delete event.extra;
  delete event.contexts;
  if (typeof event.message !== 'string' || !SAFE_MESSAGES.has(event.message)) {
    delete event.message;
  }
  delete event.logentry;
  delete event.user;
  if (event.exception?.values) {
    for (const exception of event.exception.values) {
      if (exception.value !== undefined) exception.value = REDACTED;
      for (const frame of exception.stacktrace?.frames || []) {
        delete frame.vars;
        delete frame.context_line;
        delete frame.pre_context;
        delete frame.post_context;
      }
    }
  }
  return event;
}
