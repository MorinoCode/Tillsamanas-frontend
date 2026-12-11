import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Toast } from '../../components/ui/Toast';

describe('Toast', () => {
  it('keeps mounted live regions and announces successes and errors separately', () => {
    render(
      <Toast
        toasts={[
          { id: 's1', message: 'Saved', type: 'success' },
          { id: 'e1', message: 'Failed', type: 'error' },
        ]}
        onDismiss={vi.fn()}
      />
    );

    const status = screen.getByRole('status');
    const alert = screen.getByRole('alert');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(alert).toHaveAttribute('aria-live', 'assertive');
    expect(within(status).getByText('Saved')).toBeInTheDocument();
    expect(within(status).queryByText('Failed')).not.toBeInTheDocument();
    expect(within(alert).getByText('Failed')).toBeInTheDocument();
    expect(within(alert).queryByText('Saved')).not.toBeInTheDocument();
  });

  it('renders the visual stack as aria-hidden so messages are not read twice', () => {
    const { container } = render(
      <Toast toasts={[{ id: 's1', message: 'Saved', type: 'success' }]} onDismiss={vi.fn()} />
    );
    const visual = container.querySelector('[aria-hidden="true"]');
    expect(visual).not.toBeNull();
    expect(visual).toHaveTextContent('Saved');
  });

  it('dismisses the clicked toast', () => {
    const onDismiss = vi.fn();
    const { container } = render(
      <Toast
        toasts={[
          { id: 's1', message: 'Saved', type: 'success' },
          { id: 'e1', message: 'Failed', type: 'error' },
        ]}
        onDismiss={onDismiss}
      />
    );
    const visual = container.querySelector('[aria-hidden="true"]') as HTMLElement;
    fireEvent.click(visual.children[1]);
    expect(onDismiss).toHaveBeenCalledWith('e1');
  });

  it('keeps the live regions mounted when there is nothing to announce', () => {
    render(<Toast toasts={[]} onDismiss={vi.fn()} />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });
});
