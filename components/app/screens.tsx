import type { ReactNode } from 'react';
import { PrivacyPolicy } from '@/components/legal/PrivacyPolicy';
import type { Language } from '@/lib/i18n';
import type { AppRoute } from '@/lib/routes';
import { ChatPageView } from './pages/ChatPageView';
import { EventsPageView } from './pages/EventsPageView';
import { InvitesPageView } from './pages/InvitesPageView';
import { NearbyPageView } from './pages/NearbyPageView';
import { ProfilePageView } from './pages/ProfilePageView';
import { CommunityGuidelines } from '@/components/legal/CommunityGuidelines';

/**
 * Which view renders which screen, in one place.
 *
 * Both the Persian routes under `app/(fa)` and the localized `[locale]` catch-all
 * read from here, so a screen can never appear in one language and be missing
 * from the others — the body is never duplicated between languages.
 */
export function screenFor(route: AppRoute, lang: Language): ReactNode {
  switch (route) {
    case 'events':
      return <EventsPageView />;
    case 'nearby':
      return <NearbyPageView />;
    case 'invites':
      return <InvitesPageView />;
    case 'chat':
      return <ChatPageView />;
    case 'profile':
      return <ProfilePageView />;
    case 'privacy':
      return <PrivacyPolicy lang={lang} />;
    case 'guidelines':
      return <CommunityGuidelines lang={lang} />;
  }
}
