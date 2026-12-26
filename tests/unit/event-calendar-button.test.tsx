import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventCalendarButton } from '@/components/app/EventCalendarButton';
import { api } from '@/lib/api';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => vi.restoreAllMocks());

describe('EventCalendarButton', () => {
  it('skips the download when the session changed while the file was loading', async () => {
    const pending = deferred<{ blob: Blob; filename: string } | null>();
    vi.spyOn(api, 'downloadEventCalendar').mockReturnValue(pending.promise);
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:ics');
    let epoch = 1;
    render(
      <EventCalendarButton
        eventId="evt-1"
        lang="en"
        getSessionEpoch={() => epoch}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add to calendar (ICS)' }));
    epoch = 2;
    await act(async () => {
      pending.resolve({ blob: new Blob(['BEGIN:VCALENDAR']), filename: 'event.ics' });
    });
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add to calendar (ICS)' })).toBeEnabled();
  });

  it('shows the localized error for a current session when the API fails', async () => {
    vi.spyOn(api, 'downloadEventCalendar').mockResolvedValue(null);
    render(<EventCalendarButton eventId="evt-1" lang="en" getSessionEpoch={() => 1} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to calendar (ICS)' }));
    expect(
      await screen.findByText('Could not download the calendar file. Please try again.')
    ).toBeInTheDocument();
  });

  it('does not touch state after unmounting with a request in flight', async () => {
    const pending = deferred<{ blob: Blob; filename: string } | null>();
    vi.spyOn(api, 'downloadEventCalendar').mockReturnValue(pending.promise);
    const { unmount } = render(<EventCalendarButton eventId="evt-1" lang="en" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to calendar (ICS)' }));
    unmount();
    await act(async () => {
      pending.resolve({ blob: new Blob(['BEGIN:VCALENDAR']), filename: 'event.ics' });
    });
  });
});
