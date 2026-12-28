import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OnboardingSteps } from '@/components/app/onboarding/OnboardingSteps';
import { AVATAR_PRESETS } from '@/lib/avatars';
import { invokeReactHandler } from './support/harness';

function moveToStepTwo() {
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Stockholm' } });
  fireEvent.click(screen.getByRole('button', { name: 'Coffee / Fika' }));
  fireEvent.click(screen.getByRole('button', { name: /next/i }));
}

describe('OnboardingSteps', () => {
  it('blocks the first step until a city and an interest are chosen', () => {
    render(<OnboardingSteps lang="en" onComplete={vi.fn()} />);
    const next = screen.getByRole('button', { name: /next/i });
    expect(next).toBeDisabled();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Stockholm' } });
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Poetry' }));
    expect(next).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Poetry' }));
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Poetry' }));
    fireEvent.click(next);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
  });

  it('labels the city choice and preset interests in Swedish', () => {
    render(<OnboardingSteps lang="sv" onComplete={vi.fn()} />);
    expect(screen.getByRole('option', { name: 'Välj din stad' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Choose your city' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fika och kaffe' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iransk musik' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Coffee / Fika' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Persian music' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fika och kaffe' }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Stockholm' } });
    fireEvent.click(screen.getByRole('button', { name: 'Nästa' }));
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
  });

  it('ignores a queued next click when no interest is selected', () => {
    render(<OnboardingSteps lang="en" onComplete={vi.fn()} />);
    const next = screen.getByRole('button', { name: /next/i });

    invokeReactHandler(next, 'onClick');

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(next).toBeDisabled();
  });

  it('walks back and forward and submits the collected profile', async () => {
    const completed = vi.fn().mockResolvedValue(undefined);
    render(<OnboardingSteps lang="en" onComplete={completed} />);
    moveToStepTwo();

    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '3');
    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
    fireEvent.click(screen.getByRole('button', { name: /next/i }));

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'I like long walks.' } });
    fireEvent.click(screen.getByRole('button', { name: /done/i }));
    await waitFor(() =>
      expect(completed).toHaveBeenCalledWith({
        city: 'Stockholm',
        interests: ['Coffee / Fika'],
        bio: 'I like long walks.',
        avatarUrl: '',
        weeklyDigest: false,
      })
    );
  });

  it('chooses a preset avatar and shows it in the preview', () => {
    const { container } = render(<OnboardingSteps lang="en" onComplete={vi.fn()} />);
    moveToStepTwo();
    const preset = screen.getByRole('button', { name: 'Choose profile picture 2' });
    fireEvent.click(preset);
    expect(container.querySelector('img')?.getAttribute('src')).toContain(
      'photo-1539571696357'
    );
    expect(preset).toHaveAttribute('aria-pressed', 'true');
  });

  it('submits the chosen preset avatar', async () => {
    const completed = vi.fn().mockResolvedValue(undefined);
    render(<OnboardingSteps lang="en" onComplete={completed} />);
    moveToStepTwo();
    fireEvent.click(screen.getByRole('button', { name: 'Choose profile picture 2' }));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /done/i }));
    await waitFor(() =>
      expect(completed).toHaveBeenCalledWith(
        expect.objectContaining({ avatarUrl: AVATAR_PRESETS[1] })
      )
    );
  });

  it.each(['fa', 'sv'] as const)('walks and submits the localized %s onboarding', async (lang) => {
    const completed = vi.fn().mockResolvedValue(undefined);
    render(<OnboardingSteps lang={lang} onComplete={completed} />);
    const nextLabel = lang === 'fa' ? /ادامه/ : /Nästa/;
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Stockholm' } });
    const next = screen.getByRole('button', { name: nextLabel });
    const interest = screen
      .getAllByRole('button')
      .find((button) => button !== next && button.getAttribute('type') !== 'submit');
    fireEvent.click(interest as HTMLElement);
    expect(next).toBeEnabled();
    fireEvent.click(next);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
    fireEvent.click(screen.getByRole('button', { name: nextLabel }));
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '3');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hej!' } });
    fireEvent.click(document.querySelector('button[type="submit"]') as HTMLButtonElement);
    await waitFor(() =>
      expect(completed).toHaveBeenCalledWith(
        expect.objectContaining({ city: 'Stockholm', bio: 'Hej!', interests: [expect.any(String)] })
      )
    );
  });

  it('clears a chosen avatar with the no-photo option', async () => {
    const completed = vi.fn().mockResolvedValue(undefined);
    const { container } = render(<OnboardingSteps lang="en" onComplete={completed} />);
    moveToStepTwo();
    fireEvent.click(screen.getByRole('button', { name: 'Choose profile picture 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'No photo' }));
    expect(container.querySelector('img')?.getAttribute('src')).toContain(
      'avatar-placeholder'
    );
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /done/i }));
    await waitFor(() =>
      expect(completed).toHaveBeenCalledWith(expect.objectContaining({ avatarUrl: '' }))
    );
  });

  it('shows the spinner immediately after a direct form submit', async () => {
    let resolveSave: (() => void) | undefined;
    const completed = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        })
    );
    render(<OnboardingSteps lang="en" onComplete={completed} />);
    moveToStepTwo();
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(document.querySelector('.animate-spin')).toBeInTheDocument());
    resolveSave?.();
    await waitFor(() => expect(screen.getByText('Done & Get Started')).toBeInTheDocument());
  });

  it('shows the loading state while the final save is pending', async () => {
    let resolveSave: (() => void) | undefined;
    const completed = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        })
    );
    render(<OnboardingSteps lang="en" onComplete={completed} />);
    moveToStepTwo();
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /done/i }));

    expect(screen.getByText('Done & Get Started')).toBeInTheDocument();
    expect(document.querySelector('button[type="submit"]')).toBeNull();
    resolveSave?.();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /done/i })).toBeEnabled()
    );
  });
});
