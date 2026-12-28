import type { ReactNode } from 'react';
import { AccountDeletion } from '@/components/legal/AccountDeletion';
import { ChildSafetyStandards } from '@/components/legal/ChildSafetyStandards';
import { PrivacyPolicy } from '@/components/legal/PrivacyPolicy';
import { TermsOfService } from '@/components/legal/TermsOfService';
import type { Language } from '@/lib/i18n';
import type { AppRoute } from '@/lib/routes';
import { ChatPageView } from './pages/ChatPageView';
import { EventsPageView } from './pages/EventsPageView';
import { InvitesPageView } from './pages/InvitesPageView';
import { MyEventsPageView } from './pages/MyEventsPageView';
import { NearbyPageView } from './pages/NearbyPageView';
import { ProfilePageView } from './pages/ProfilePageView';
import { CommunityGuidelines } from '@/components/legal/CommunityGuidelines';
import { AboutPage } from '@/components/info/AboutPage';
import { ContactPage } from '@/components/info/ContactPage';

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
    case 'my-events':
      return <MyEventsPageView />;
    case 'invites':
      return <InvitesPageView />;
    case 'chat':
      return <ChatPageView />;
    case 'profile':
      return <ProfilePageView />;
    case 'privacy':
      return <PrivacyPolicy lang={lang} />;
    case 'terms':
      return <TermsOfService lang={lang} />;
    case 'child-safety':
      return <ChildSafetyStandards lang={lang} />;
    case 'account-deletion':
      return <AccountDeletion lang={lang} />;
    case 'guidelines':
      return <CommunityGuidelines lang={lang} />;
    case 'about':
      return <AboutPage lang={lang} />;
    case 'contact':
      return <ContactPage lang={lang} />;
  }
}
