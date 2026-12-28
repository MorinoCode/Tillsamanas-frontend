import { useEffect, useState } from 'react';
import type { DICTIONARY } from '@/lib/i18n';
import { pathWithoutLocale } from '@/lib/routes';
import {
  Calendar,
  ClipboardList,
  Compass,
  HelpCircle,
  Home,
  Mail,
  MessageCircle,
  type IconComponent,
} from '@/components/icons';

export interface NavLink {
  href: string;
  label: string;
  Icon: IconComponent;
  badge?: number;
}

type Dictionary = (typeof DICTIONARY)['fa'];

export function guestNavLinks(t: Dictionary): NavLink[] {
  return [
    { href: '/', label: t.home, Icon: Home },
    { href: '/events', label: t.events, Icon: Calendar },
    { href: '/nearby', label: t.nearby, Icon: Compass },
    { href: '/#how', label: t.howItWorks, Icon: ClipboardList },
    { href: '/#faq', label: t.faq, Icon: HelpCircle },
  ];
}

export function memberNavLinks(
  t: Dictionary,
  badges: { invites: number; chat: number }
): NavLink[] {
  return [
    { href: '/events', label: t.events, Icon: Calendar },
    { href: '/nearby', label: t.nearby, Icon: Compass },
    { href: '/invites', label: t.invites, Icon: Mail, badge: badges.invites },
    { href: '/chat', label: t.chat, Icon: MessageCircle, badge: badges.chat },
  ];
}

/** Landing sections the guest links point at, in page order. */
const LANDING_SECTIONS = ['how', 'faq'];
/** A section is current once its top passes this share of the viewport. */
const SECTION_LINE = 0.4;

/** Index of the link for the current screen or landing section, or -1. */
export function useActiveNavIndex(pathname: string, links: NavLink[]): number {
  const path = pathWithoutLocale(pathname);
  const onLanding = path === '/';
  const [section, setSection] = useState('');

  useEffect(() => {
    if (!onLanding) return;
    const readSection = () => {
      const line = window.innerHeight * SECTION_LINE;
      const passed = LANDING_SECTIONS.filter((id) => {
        const element = document.getElementById(id);
        return element !== null && element.getBoundingClientRect().top <= line;
      });
      setSection(passed.length ? `#${passed[passed.length - 1]}` : '');
    };
    readSection();
    window.addEventListener('scroll', readSection, { passive: true });
    return () => window.removeEventListener('scroll', readSection);
  }, [onLanding]);

  const current = onLanding ? `/${section}` : path;
  return links.findIndex(
    ({ href }) => href === current || (href !== '/' && current.startsWith(`${href}/`))
  );
}
