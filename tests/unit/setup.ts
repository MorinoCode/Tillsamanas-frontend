import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

const routerMock = {
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
};

(globalThis as typeof globalThis & { __nextPathname?: string; __nextRouter?: typeof routerMock }).__nextPathname =
  '/';
(globalThis as typeof globalThis & { __nextPathname?: string; __nextRouter?: typeof routerMock }).__nextRouter =
  routerMock;

// The App Router is not mounted in jsdom. Components only need the URL and the
// router actions, so keep those real inputs controllable without a Next server.
vi.mock('next/navigation', () => ({
  useRouter: () =>
    (globalThis as typeof globalThis & { __nextRouter: typeof routerMock }).__nextRouter,
  usePathname: () =>
    (globalThis as typeof globalThis & { __nextPathname: string }).__nextPathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
  redirect: vi.fn(),
  notFound: vi.fn(),
}));

afterEach(() => {
  cleanup();
});

process.env.NEXT_PUBLIC_SITE_URL = 'https://tillsamanas.test';
process.env.NEXT_PUBLIC_API_URL = 'https://api.tillsamanas.test/api/v1';
process.env.NEXT_PUBLIC_API_ORIGIN = 'https://api.tillsamanas.test';
process.env.API_INTERNAL_URL = 'https://api.tillsamanas.test/api/v1';

// jsdom has no layout engine; components that observe it must not crash.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
});
