import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventShareRow } from '@/components/app/EventShareRow';
import { EVENT_SHARE_LABELS } from '@/lib/eventShare';
import { eventPageUrl } from '@/lib/eventPages';
import { makeEvent } from './support/harness';

const clipboardMock = vi.hoisted(() => ({ write: vi.fn() }));

vi.mock('@capacitor/clipboard', () => ({ Clipboard: clipboardMock }));

describe('native clipboard', () => {
  const event = makeEvent({ id: 'evt-copy-native', title: 'Yalda Night' });

  beforeEach(() => {
    clipboardMock.write.mockReset();
    Object.defineProperty(window, 'Capacitor', {
      value: { isNativePlatform: () => true },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(window, 'Capacitor');
  });

  it('copies through @capacitor/clipboard inside the app and resets after 2.5 s', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    clipboardMock.write.mockResolvedValue(undefined);
    const labels = EVENT_SHARE_LABELS.en;
    const view = render(<EventShareRow event={event} lang="en" />);

    fireEvent.click(screen.getByRole('button', { name: labels.copyLink }));
    await act(async () => {});
    expect(clipboardMock.write).toHaveBeenCalledWith({
      string: eventPageUrl('en', event.id),
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(labels.copied);

    await act(async () => {
      vi.advanceTimersByTime(2500);
    });
    expect(screen.getByRole('status')).toHaveTextContent('');
    view.unmount();
  });

  it('reports a native clipboard rejection as a copy failure', async () => {
    clipboardMock.write.mockRejectedValue(new Error('denied'));
    const labels = EVENT_SHARE_LABELS.sv;
    const view = render(<EventShareRow event={event} lang="sv" />);

    fireEvent.click(screen.getByRole('button', { name: labels.copyCaption }));
    await act(async () => {});
    expect(screen.getByRole('status')).toHaveTextContent(labels.rowCopyFailed);
    view.unmount();
  });
});
