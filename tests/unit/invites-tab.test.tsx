import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InvitesTab } from '@/components/app/InvitesTab';
import type { InviteItem } from '@/lib/types';
import { makeEvent, member } from './support/harness';

const invites: InviteItem[] = [
  {
    id: 'unknown-member',
    type: 'EVENT',
    status: 'PENDING',
    event: makeEvent({ title: '' }),
  },
  {
    id: 'unknown-event',
    type: 'EVENT',
    status: 'PENDING',
    sender: { ...member, id: 'u2', name: '' },
    event: null,
  },
];

describe('InvitesTab fallbacks', () => {
  it.each(['fa', 'sv'] as const)('localizes missing member and event labels in %s', (lang) => {
    render(
      <InvitesTab
        receivedInvites={invites}
        sentInvites={[]}
        onAccept={vi.fn()}
        onDecline={vi.fn()}
        onOpenChatWith={vi.fn()}
        lang={lang}
      />
    );

    const memberLabel = lang === 'fa' ? 'عضو' : 'Medlem';
    const eventLabel = lang === 'fa' ? 'رویداد' : 'Evenemang';
    const cards = screen.getAllByTestId('invite-card');
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(within(card).getAllByText(new RegExp(memberLabel)).length).toBeGreaterThan(0);
      expect(within(card).getAllByText(new RegExp(eventLabel)).length).toBeGreaterThan(0);
    }
  });
});
