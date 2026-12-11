import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LoginView } from '@/components/auth/LoginView';
import { RegisterView } from '@/components/auth/RegisterView';
import { ForgotPasswordView } from '@/components/auth/ForgotPasswordView';
import { ResetPasswordView } from '@/components/auth/ResetPasswordView';
import { VerifyEmailView } from '@/components/auth/VerifyEmailView';
import { EmailChangeView } from '@/components/auth/EmailChangeView';
import { screenFor } from '@/components/app/screens';
import {
  APP_ROUTES,
  AUTH_ROUTES,
  PREFIXED_LOCALES,
  appRouteMetadata,
  authMetadata,
  isAppRoute,
  isAuthRoute,
  isPrefixedLocale,
  type AppRoute,
  type AuthRoute,
  type PrefixedLocale,
} from '@/lib/routes';

interface LocalizedRouteProps {
  params: Promise<{ locale: string; slug: string[] }>;
}

interface LocalizedParams {
  locale: string;
  slug: string[];
}

/**
 * `/en/events`, `/sv/nearby`, `/en/privacy`, ... — the same screens as the
 * unprefixed Persian routes, with their own URL, canonical and hreflang set.
 * Only the two supported prefixes are generated; anything else 404s.
 */
export function generateStaticParams() {
  return PREFIXED_LOCALES.flatMap((locale) => [
    ...APP_ROUTES.map((route) => ({ locale, slug: [route] })),
    // Auth screens are localized too: `/sv/auth/login` is the address a guest
    // redirected from `/sv/nearby` must land on.
    ...AUTH_ROUTES.map((route) => ({ locale, slug: ['auth', route] })),
  ]);
}

// Only these params exist. An unmatched one is caught by `middleware.ts` before
// routing, which serves the localized 404 document; letting Next render it here
// would answer with its own language-less error page instead.
export const dynamicParams = false;

type ResolvedParams =
  | { locale: PrefixedLocale; kind: 'route'; route: AppRoute }
  | { locale: PrefixedLocale; kind: 'auth'; auth: AuthRoute };

/** `null` means "nothing exists at this URL"; the page turns that into a 404. */
function resolveProps(params: LocalizedParams): ResolvedParams | null {
  if (!isPrefixedLocale(params.locale)) return null;

  const [first, second, ...rest] = params.slug || [];
  if (rest.length) return null;

  if (second === undefined && isAppRoute(first)) {
    return { locale: params.locale, kind: 'route', route: first };
  }
  if (first === 'auth' && isAuthRoute(second)) {
    return { locale: params.locale, kind: 'auth', auth: second };
  }

  return null;
}

export async function generateMetadata({ params }: LocalizedRouteProps): Promise<Metadata> {
  const resolved = resolveProps(await params);
  // Throwing `notFound()` from `generateMetadata` skipped this segment's
  // not-found boundary and produced a soft 404 (status 200 with Next's default
  // page); the page below is the single place that decides the 404.
  if (!resolved) return { title: '404 | Tillsamanas', robots: { index: false, follow: false } };

  return resolved.kind === 'auth'
    ? authMetadata(resolved.auth, resolved.locale)
    : appRouteMetadata(resolved.route, resolved.locale);
}

export default async function LocalizedRoutePage({ params }: LocalizedRouteProps) {
  const resolved = resolveProps(await params);
  if (!resolved) notFound();

  if (resolved.kind === 'auth') {
    switch (resolved.auth) {
      case 'login':
        return <LoginView />;
      case 'register':
        return <RegisterView />;
      case 'forgot':
        return <ForgotPasswordView />;
      case 'reset':
        return <ResetPasswordView />;
      case 'verify':
        return <VerifyEmailView />;
      case 'email-change':
        return <EmailChangeView />;
    }
  }

  return screenFor(resolved.route, resolved.locale);
}
