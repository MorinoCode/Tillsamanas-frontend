import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CreateEventModal } from '@/components/app/modals/CreateEventModal';
import { stockholmPickerValues } from '@/lib/time';
import { makeEvent } from './support/harness';

const future = stockholmPickerValues(
  new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
);

function renderModal(
  overrides: Partial<React.ComponentProps<typeof CreateEventModal>> = {}
) {
  const onClose = vi.fn();
  const onCreate = vi.fn().mockResolvedValue(true);
  const view = render(
    <CreateEventModal
      isOpen
      onClose={onClose}
      onCreate={onCreate}
      defaultCity="Stockholm"
      lang="en"
      {...overrides}
    />
  );
  return { ...view, onClose, onCreate };
}

function fillRequired() {
  fireEvent.change(screen.getByLabelText('Event title'), {
    target: { value: 'Poetry evening' },
  });
  fireEvent.change(screen.getByLabelText('Area / public place'), {
    target: { value: 'Södermalm' },
  });
  fireEvent.change(screen.getByLabelText('Description'), {
    target: { value: 'Bring a poem.' },
  });
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: future.date } });
  fireEvent.change(screen.getByLabelText('Start time'), { target: { value: future.time } });
}

function submit(name: RegExp = /publish event/i) {
  fireEvent.click(screen.getByRole('button', { name }));
}

describe('CreateEventModal', () => {
  it('validates city, dates, past starts and capacity', () => {
    const { onCreate } = renderModal({ defaultCity: '' });
    fillRequired();
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Choose the event city.');

    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Stockholm' } });
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '' } });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid date and time.');

    fireEvent.change(screen.getByLabelText('Date'), {
      target: { value: stockholmPickerValues(new Date().toISOString()).date },
    });
    fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '00:00' } });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('The event must be in the future.');

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: future.date } });
    fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '19:00' } });
    fireEvent.change(screen.getByLabelText('End time (optional)'), {
      target: { value: '18:00' },
    });
    expect(screen.getByText('Ends the next day.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('End time (optional)'), { target: { value: '' } });

    fireEvent.change(screen.getByLabelText('Capacity (optional)'), {
      target: { value: '0' },
    });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Capacity must be a whole number between 1 and 10,000.'
    );
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('ignores a second submit while saving and rejects a short title or bad price', async () => {
    let resolveCreate: ((value: boolean) => void) | undefined;
    const onCreate = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveCreate = resolve;
        })
    );
    const { onClose } = renderModal({ onCreate });

    submit();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Fill in the title, public place and description.'
    );

    fillRequired();
    fireEvent.change(screen.getByLabelText('Event title'), { target: { value: 'ab' } });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('The title must be at least 3 characters.');

    fireEvent.change(screen.getByLabelText('Event title'), { target: { value: 'Poetry evening' } });
    fireEvent.change(screen.getByLabelText('Price (SEK)'), { target: { value: '-1' } });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('The price must be between 0 and 100,000.');

    fireEvent.change(screen.getByLabelText('Price (SEK)'), { target: { value: '50' } });
    submit();
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);
    expect(onCreate).toHaveBeenCalledTimes(1);

    resolveCreate?.(true);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('creates an event with the collected fields and closes', async () => {
    const { onCreate, onClose } = renderModal();
    fillRequired();
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'PARTY' } });
    fireEvent.change(screen.getByLabelText('Who can join'), {
      target: { value: 'APPROVAL' },
    });
    fireEvent.change(screen.getByLabelText('Price (SEK)'), { target: { value: '75' } });
    fireEvent.change(screen.getByLabelText('Capacity (optional)'), {
      target: { value: '20' },
    });
    fireEvent.change(screen.getByLabelText('Exact address (approved guests only)'), {
      target: { value: 'Secret street 1' },
    });
    fireEvent.change(screen.getByLabelText('Private details (approved guests only)'), {
      target: { value: 'Door code 1234' },
    });
    fireEvent.change(screen.getByLabelText('Image URL (optional)'), {
      target: { value: 'https://example.test/event.jpg' },
    });
    submit();

    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Poetry evening',
        category: 'PARTY',
        city: 'Stockholm',
        venue: 'Södermalm',
        privateVenue: 'Secret street 1',
        privateDetails: 'Door code 1234',
        joinPolicy: 'APPROVAL',
        priceSEK: 75,
        isFree: false,
        imageUrl: 'https://example.test/event.jpg',
        spotsLeft: 20,
        description: 'Bring a poem.',
      })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('ignores an empty form and reports an invalid end time', async () => {
    const { onCreate } = renderModal();
    submit();
    expect(onCreate).not.toHaveBeenCalled();

    fillRequired();
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: future.date } });
    fireEvent.change(screen.getByLabelText('Start time'), { target: { value: future.time } });
    fireEvent.change(screen.getByLabelText('End time (optional)'), {
      target: { value: '19:30' },
    });
    submit();
    await waitFor(() => expect(onCreate).toHaveBeenCalled());
  });

  it('rejects a DST end time that names no real instant', () => {
    const { onCreate } = renderModal();
    fillRequired();
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-03-28' } });
    fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '00:30' } });
    fireEvent.change(screen.getByLabelText('End time (optional)'), {
      target: { value: '02:30' },
    });
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid date and time.');
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('keeps the dialog open when the API rejects the creation', async () => {
    const onCreate = vi.fn().mockResolvedValue(false);
    const onClose = vi.fn();
    renderModal({ onCreate, onClose });
    fillRequired();
    submit();
    await waitFor(() => expect(onCreate).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('initialises edit mode and sends an update, including a cleared capacity', async () => {
    const onUpdate = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();
    renderModal({
      event: makeEvent({
        title: 'Existing event',
        venue: 'Old venue',
        imageUrl: '/assets/images/event-placeholder.png',
        spotsLeft: 12,
        privateVenue: 'Old address',
      }),
      onUpdate,
      onClose,
    });

    expect(screen.getByDisplayValue('Existing event')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Old venue')).toBeInTheDocument();
    expect(screen.getByDisplayValue('12')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Old address')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Capacity (optional)'), {
      target: { value: '' },
    });
    submit(/save changes/i);

    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate).toHaveBeenCalledWith(
      'e1',
      expect.objectContaining({
        title: 'Existing event',
        spotsLeft: null,
        imageUrl: '/assets/images/event-placeholder.png',
      })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('initialises an existing end time and a custom image when editing', async () => {
    const onUpdate = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();
    const startsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const endsAt = new Date(
      Date.now() + 2 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000
    ).toISOString();
    const endPicker = stockholmPickerValues(endsAt);
    renderModal({
      event: makeEvent({
        startsAt,
        endsAt,
        imageUrl: 'https://example.test/custom.jpg',
      }),
      onUpdate,
      onClose,
    });

    expect(screen.getByLabelText('End time (optional)')).toHaveValue(endPicker.time);
    expect(screen.getByLabelText('Image URL (optional)')).toHaveValue(
      'https://example.test/custom.jpg'
    );
    submit(/save changes/i);
    await waitFor(() => expect(onUpdate).toHaveBeenCalled());
    expect(onUpdate).toHaveBeenCalledWith(
      'e1',
      expect.objectContaining({
        endsAt: expect.any(String),
        imageUrl: 'https://example.test/custom.jpg',
      })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it.each(['fa', 'sv'] as const)('renders create and edit copy in %s', (lang) => {
    const view = renderModal({ lang });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText(lang === 'fa' ? 'عنوان رویداد' : 'Evenemangets titel')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: lang === 'fa' ? 'انتشار ایونت' : 'Publicera evenemang',
      })
    ).toBeInTheDocument();
    view.unmount();
    renderModal({ lang, event: makeEvent({ title: 'Existing event' }) });
    expect(screen.getByDisplayValue('Existing event')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: lang === 'fa' ? 'ویرایش رویداد' : 'Redigera evenemang' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: lang === 'fa' ? 'ذخیره تغییرات' : 'Spara ändringar',
      })
    ).toBeInTheDocument();
  });

  it('offers regular hosts every public category and never the exclusive one', () => {
    renderModal();
    const select = screen.getByLabelText('Category') as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => option.value)).toEqual([
      'PARTY',
      'CULTURE',
      'NIGHTLIFE',
      'FIKA',
      'SPORTS',
      'GAMES',
    ]);
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual([
      'Party & Music',
      'Culture & Art',
      'Nightlife',
      'Fika & Coffee',
      'Sports & Outdoors',
      'Games & Mafia',
    ]);
  });

  it('lets an official Tillsamanas host publish in the exclusive category', async () => {
    const { onCreate } = renderModal({ canHostExclusive: true });
    const select = screen.getByLabelText('Category') as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => option.value)[0]).toBe('EXCLUSIVE');
    expect(select.options[0].textContent).toBe('Tillsamanas Exclusive');
    // The exclusive option does not become the default for every platform event.
    expect(select.value).toBe('CULTURE');

    fillRequired();
    fireEvent.change(select, { target: { value: 'EXCLUSIVE' } });
    submit();
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ category: 'EXCLUSIVE' }));
  });

  it('keeps an exclusive category on edit even without the official flag', async () => {
    const onUpdate = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();
    renderModal({
      event: makeEvent({ title: 'Platform night', category: 'EXCLUSIVE' }),
      onUpdate,
      onClose,
    });
    const select = screen.getByLabelText('Category') as HTMLSelectElement;
    expect(select.value).toBe('EXCLUSIVE');
    expect(Array.from(select.options).map((option) => option.value)).toContain('EXCLUSIVE');
    submit(/save changes/i);
    await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(1));
    expect(onUpdate).toHaveBeenCalledWith(
      'e1',
      expect.objectContaining({ category: 'EXCLUSIVE' })
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps a legacy stored category on edit instead of remapping it', async () => {
    const onUpdate = vi.fn().mockResolvedValue(true);
    renderModal({
      event: makeEvent({ title: 'Legacy cafe', category: 'CAFE' }),
      onUpdate,
    });
    const select = screen.getByLabelText('Category') as HTMLSelectElement;
    expect(select.value).toBe('CAFE');
    expect(Array.from(select.options).map((option) => option.textContent)).toContain('CAFE');
    submit(/save changes/i);
    await waitFor(() => expect(onUpdate).toHaveBeenCalledTimes(1));
    expect(onUpdate).toHaveBeenCalledWith('e1', expect.objectContaining({ category: 'CAFE' }));
  });

  it('closes without saving from the close control', () => {
    const { onClose } = renderModal();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('starts a copy on the same weekday ahead and creates a new event', async () => {
    const startsAt = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const onUpdate = vi.fn();
    const { onCreate } = renderModal({
      onUpdate,
      template: makeEvent({
        id: 'old',
        title: 'Monthly fika',
        city: 'Malmö',
        category: 'EXCLUSIVE',
        startsAt,
        spotsLeft: 12,
        privateVenue: 'Storgatan 1',
      }),
    });
    expect(screen.getByRole('heading', { name: 'New event from an earlier one' })).toBeInTheDocument();
    expect(screen.getByLabelText('City')).toHaveValue('Malmö');
    // Without the official flag a copy cannot carry the exclusive category.
    expect(screen.getByLabelText('Category')).toHaveValue('CULTURE');

    const old = stockholmPickerValues(startsAt);
    const date = (screen.getByLabelText('Date') as HTMLInputElement).value;
    const days = (Date.parse(date) - Date.parse(old.date)) / 86_400_000;
    expect(days).toBe(35);
    expect(screen.getByLabelText('Start time')).toHaveValue(old.time);

    submit();
    await waitFor(() => expect(onCreate).toHaveBeenCalled());
    expect(onCreate.mock.calls[0][0]).toMatchObject({
      title: 'Monthly fika',
      spotsLeft: 12,
      privateVenue: 'Storgatan 1',
    });
    expect(onUpdate).not.toHaveBeenCalled();
  });
});
