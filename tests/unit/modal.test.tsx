import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Modal } from '@/components/ui/Modal';

// jsdom has no layout engine, so every element reports offsetParent null and
// the focus-trap's visibility filter sees only the active element. Give the
// dialog's descendants a rendered-body parent for this behavior test.
Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
  configurable: true,
  get() {
    return document.body;
  },
});

function panel(): HTMLElement {
  return screen.getByRole('dialog');
}

function overlay(): HTMLElement {
  return panel().parentElement as HTMLElement;
}

describe('Modal', () => {
  afterEach(() => vi.useRealTimers());

  it('renders nothing while closed and locks/restores the page when opened', () => {
    vi.useFakeTimers();
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const { rerender } = render(
      <Modal open={false} onClose={vi.fn()}>
        <button>Inside</button>
      </Modal>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');

    rerender(
      <Modal open onClose={vi.fn()} label="Example">
        <button>Inside</button>
      </Modal>
    );
    expect(screen.getByRole('dialog', { name: 'Example' })).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
    act(() => vi.advanceTimersByTime(25));
    expect(screen.getByRole('button', { name: 'Inside' })).toHaveFocus();

    rerender(
      <Modal open={false} onClose={vi.fn()} label="Example">
        <button>Inside</button>
      </Modal>
    );
    expect(document.body.style.overflow).toBe('');
    expect(trigger).toHaveFocus();
    trigger.remove();
  });

  it('keeps the focused element in the trap even when layout reports it hidden', () => {
    vi.useFakeTimers();
    render(
      <Modal open onClose={vi.fn()} label="Hidden active">
        <button>First</button>
        <button>Last</button>
      </Modal>
    );
    act(() => vi.advanceTimersByTime(25));
    const first = screen.getByRole('button', { name: 'First' });
    Object.defineProperty(first, 'offsetParent', { configurable: true, value: null });
    first.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();
  });

  it('traps tab and shift-tab inside the panel', () => {
    vi.useFakeTimers();
    render(
      <Modal open onClose={vi.fn()} label="Trapped">
        <button>First</button>
        <button>Last</button>
      </Modal>
    );
    act(() => vi.advanceTimersByTime(25));
    const first = screen.getByRole('button', { name: 'First' });
    const last = screen.getByRole('button', { name: 'Last' });

    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();

    first.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();

    panel().focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();
    panel().focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });

  it('focuses the panel when there is nothing focusable and ignores other keys/events', () => {
    vi.useFakeTimers();
    render(
      <Modal open onClose={vi.fn()} label="Empty">
        <p>Nothing to focus</p>
      </Modal>
    );
    act(() => vi.advanceTimersByTime(25));
    expect(panel()).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(panel()).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(panel()).toBeInTheDocument();
  });

  it('closes on Escape, backdrop click and not on panel click', () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} label="Dismiss">
        <button>Inside</button>
      </Modal>
    );
    fireEvent.click(panel());
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(overlay());
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('pulls focus back into the panel when it sits outside', () => {
    vi.useFakeTimers();
    render(
      <Modal open onClose={vi.fn()} label="Outside focus">
        <button>First</button>
      </Modal>
    );
    act(() => vi.advanceTimersByTime(25));
    const first = screen.getByRole('button', { name: 'First' });
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    outside.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();
    outside.remove();
  });

  it('leaves focus alone when tabbing from a middle element inside the panel', () => {
    vi.useFakeTimers();
    render(
      <Modal open onClose={vi.fn()} label="Middle focus">
        <button>First</button>
        <button>Middle</button>
        <button>Last</button>
      </Modal>
    );
    act(() => vi.advanceTimersByTime(25));
    const middle = screen.getByRole('button', { name: 'Middle' });
    middle.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(middle).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(middle).toHaveFocus();
  });

  it('honours closeOnBackdrop false and labelledBy', () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} labelledBy="visible-title" closeOnBackdrop={false}>
        <h2 id="visible-title">Visible title</h2>
      </Modal>
    );
    expect(screen.getByRole('dialog', { name: 'Visible title' })).toBeInTheDocument();
    fireEvent.click(overlay());
    expect(onClose).not.toHaveBeenCalled();
  });
});
