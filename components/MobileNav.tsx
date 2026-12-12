'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Calendar, Compass, Mail, MessageCircle, User as UserIcon } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { localizedHref } from '@/lib/routes';

export const MobileNav: React.FC = () => {
  const pathname = usePathname();
  const { isAuthenticated, t, pendingInvitesCount, unreadMessagesCount, currentUser, lang } =
    useApp();

  // Only show the bottom app navigation bar for authenticated users
  if (!isAuthenticated) {
    return null;
  }

  const navItems = [
    { href: '/events', label: t.events, icon: Calendar },
    { href: '/nearby', label: t.nearby, icon: Compass },
    {
      href: '/invites',
      label: t.invites,
      icon: Mail,
      badge: pendingInvitesCount,
    },
    {
      href: '/chat',
      label: t.chat,
      icon: MessageCircle,
      badge: unreadMessagesCount,
    },
    {
      href: '/profile',
      label: t.profile,
      icon: UserIcon,
      avatar: currentUser.avatarUrl,
    },
  ];

  return (
    <nav
      aria-label={t.mainNavigation}
      className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-line bg-paper/95 px-2 py-1.5 shadow-lg backdrop-blur-lg lg:hidden"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const avatar = item.avatar;
        const isActive =
          pathname === item.href || (item.href !== '/' && pathname.endsWith(item.href));

        return (
          <Link
            key={item.href}
            href={localizedHref(lang, item.href)}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-semibold transition ${
              isActive ? 'text-brand' : 'text-ink/70 hover:text-ink'
            }`}
          >
            <span
              className={`absolute inset-x-4 top-0 h-[2px] rounded-full transition ${
                isActive ? 'bg-saffron' : 'bg-transparent'
              }`}
              aria-hidden="true"
            />
            {avatar && isActive ? (
              <Image
                src={avatar}
                alt=""
                width={20}
                height={20}
                sizes="20px"
                className="h-5 w-5 rounded-full border-2 border-brand object-cover"
              />
            ) : (
              <Icon
                className={`h-5 w-5 transition-transform duration-200 ${isActive ? 'scale-110' : ''}`}
                aria-hidden="true"
              />
            )}
            <span>{item.label}</span>

            {item.badge && item.badge > 0 ? (
              <span className="absolute start-1/2 top-0.5 flex h-4 min-w-[16px] translate-x-2.5 items-center justify-center rounded-[4px] bg-saffron px-1 text-[9px] font-bold text-ink">
                <span className="sr-only">{t.unreadBadge}</span>
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
};
