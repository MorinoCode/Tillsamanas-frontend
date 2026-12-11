/**
 * Public API entry point. The transport core and domain clients live in
 * `lib/api-client/`; this module keeps the long-standing `@/lib/api` import
 * path stable.
 */
export * from './api-client';
