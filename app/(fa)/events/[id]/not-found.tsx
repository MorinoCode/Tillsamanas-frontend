import { NotFoundScreen } from '@/components/NotFoundScreen';

/**
 * Boundary for `notFound()` thrown by the Persian event page. It sits inside
 * the `(fa)` root layout, so the 404 keeps the Persian document and shell.
 * Unknown URLs still go through `middleware.ts`; this path only runs for
 * event addresses the middleware let through.
 */
export default function PersianEventNotFoundBoundary() {
  return <NotFoundScreen lang="fa" />;
}
