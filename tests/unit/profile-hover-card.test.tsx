import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ProfileHoverCard, {
  type ProfileHoverCardProps,
} from '@/components/ui/profile-hover-card';

function renderCard(props: Partial<ProfileHoverCardProps> = {}) {
  const base: ProfileHoverCardProps = {
    name: 'Ali',
    location: 'Uppsala',
    distance: '4.2 km away',
    onInvite: vi.fn(),
    onPlan: vi.fn(),
    ...props,
  };
  return render(<ProfileHoverCard {...base} />);
}

describe('ProfileHoverCard', () => {
  it('shows the fallback portrait, defaults and both actions with minimal data', () => {
    const onInvite = vi.fn();
    const onPlan = vi.fn();
    const { container } = render(
      <ProfileHoverCard
        name="Kim"
        location="Uppsala"
        distance="Nearby"
        onInvite={onInvite}
        onPlan={onPlan}
      />
    );
    const card = container.querySelector('[data-slot="profile-hover-card"]') as HTMLElement;
    expect(card).toBeInTheDocument();
    expect(card).toHaveClass('group', 'relative', 'rounded-[24px]');
    expect(screen.getByRole('heading', { level: 3, name: 'Kim' })).toBeInTheDocument();
    expect(screen.getByText('Uppsala')).toBeInTheDocument();
    expect(screen.getByText('Nearby')).toBeInTheDocument();
    expect(screen.queryByText('Verified')).toBeNull();
    expect(card.querySelectorAll('.stamp')).toHaveLength(0);
    expect(container.querySelectorAll('p.line-clamp-2')).toHaveLength(0);
    const portrait = container.querySelector('img');
    expect(portrait?.getAttribute('src') ?? '').toContain('avatar-placeholder');
    expect(portrait).toHaveAttribute('alt', '');

    // No onOpen: no full-card opener, and the two actions use their default labels.
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Invite to Event', 'Suggest Plan']);
    expect(screen.queryByRole('button', { name: 'View profile' })).toBeNull();
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);
    expect(onInvite).toHaveBeenCalledTimes(1);
    expect(onPlan).toHaveBeenCalledTimes(1);
  });

  it('shows the real member data, verified stamp and all interaction handlers', () => {
    const onOpen = vi.fn();
    const onInvite = vi.fn();
    const onPlan = vi.fn();
    const { container } = renderCard({
      name: 'Sara',
      age: 29,
      description: 'Poetry and fika lover',
      image: '/assets/images/launch/launch-02.jpg',
      isVerified: true,
      verifiedLabel: 'Verifierad',
      location: 'Stockholm',
      distance: 'Same city',
      interests: ['Poesi', 'Fika och kaffe', 'Design', 'Natur'],
      openLabel: 'Visa profilen för Sara',
      onOpen,
      inviteLabel: 'Bjud till evenemang',
      onInvite,
      planLabel: 'Föreslå en fika',
      onPlan,
      className: 'custom-card',
    });
    const card = container.querySelector('[data-slot="profile-hover-card"]') as HTMLElement;
    expect(card).toHaveClass('custom-card');
    expect(screen.getByRole('heading', { level: 3, name: 'Sara, 29' })).toBeInTheDocument();
    expect(within(card).getByText('Verifierad')).toBeInTheDocument();
    expect(within(card).getByText('Stockholm')).toBeInTheDocument();
    expect(within(card).getByText('Same city')).toBeInTheDocument();
    expect(within(card).getByText('Poetry and fika lover')).toHaveClass(
      'line-clamp-2',
      '[overflow-wrap:anywhere]'
    );
    // The card owns the three-interest cap.
    expect(within(card).getByText('Poesi')).toBeInTheDocument();
    expect(within(card).getByText('Fika och kaffe')).toBeInTheDocument();
    expect(within(card).getByText('Design')).toBeInTheDocument();
    expect(within(card).queryByText('Natur')).toBeNull();
    expect(container.querySelector('img')?.getAttribute('src') ?? '').toContain(
      'launch-02.jpg'
    );

    // The full-card opener comes first so the first button opens the profile.
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim())).toEqual([
      'Visa profilen för Sara',
      'Bjud till evenemang',
      'Föreslå en fika',
    ]);
    fireEvent.click(buttons[0]);
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.click(buttons[1]);
    expect(onInvite).toHaveBeenCalledTimes(1);
    fireEvent.click(buttons[2]);
    expect(onPlan).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('keeps the default verified label, open label and action labels when omitted', () => {
    const onOpen = vi.fn();
    renderCard({ name: 'Ali', age: null, isVerified: true, onOpen });
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Ali' })).toBeInTheDocument();
    const open = screen.getByRole('button', { name: 'View profile' });
    fireEvent.click(open);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Invite to Event' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Suggest Plan' })).toBeInTheDocument();
  });
});
