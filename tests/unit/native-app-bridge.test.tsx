import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NativeAppBridge } from '@/components/NativeAppBridge';
import { Modal } from '@/components/ui/Modal';

const appMock = vi.hoisted(() => ({
  addListener: vi.fn(),
  exitApp: vi.fn(),
  getLaunchUrl: vi.fn(),
}));

vi.mock('@capacitor/app', () => ({ App: appMock }));

function setCapacitor(value: unknown): void {
  Object.defineProperty(window, 'Capacitor', {
    value,
    configurable: true,
    writable: true,
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function removeHandle() {
  return vi.fn().mockResolvedValue(undefined);
}

function captureLinkClicks(): string[] {
  const hrefs: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    hrefs.push(this.getAttribute('href') ?? '');
  });
  return hrefs;
}

const nativeRuntime = { isNativePlatform: () => true };

describe('NativeAppBridge', () => {
  beforeEach(() => {
    appMock.addListener.mockReset();
    appMock.exitApp.mockReset();
    appMock.getLaunchUrl.mockReset();
    appMock.getLaunchUrl.mockResolvedValue(null);
    window.sessionStorage.clear();
    delete (window as Window & { Capacitor?: unknown }).Capacitor;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    delete (window as Window & { Capacitor?: unknown }).Capacitor;
  });

  it('renders nothing and registers no listener in a normal browser', () => {
    const view = render(<NativeAppBridge />);
    expect(view.container).toBeEmptyDOMElement();
    expect(appMock.addListener).not.toHaveBeenCalled();
  });

  it('ignores a browser without the native platform probe', () => {
    setCapacitor({});
    render(<NativeAppBridge />);
    expect(appMock.addListener).not.toHaveBeenCalled();

    setCapacitor({ isNativePlatform: () => false });
    render(<NativeAppBridge />);
    expect(appMock.addListener).not.toHaveBeenCalled();
  });

  it('goes back in history, exits at the root, and removes both listeners on unmount', async () => {
    setCapacitor(nativeRuntime);
    const remove = removeHandle();
    appMock.addListener.mockResolvedValue({ remove });
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);

    const view = render(<NativeAppBridge />);
    await waitFor(() => expect(appMock.getLaunchUrl).toHaveBeenCalledTimes(1));
    const onBack = appMock.addListener.mock.calls[0][1] as (data: { canGoBack: boolean }) => void;

    onBack({ canGoBack: true });
    expect(back).toHaveBeenCalledTimes(1);
    expect(appMock.exitApp).not.toHaveBeenCalled();

    onBack({ canGoBack: false });
    expect(appMock.exitApp).toHaveBeenCalledTimes(1);

    view.unmount();
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it('dismisses the top dialog with Back before navigating or exiting', async () => {
    setCapacitor(nativeRuntime);
    const remove = removeHandle();
    appMock.addListener.mockResolvedValue({ remove });
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const onClose = vi.fn();

    const view = render(
      <>
        <NativeAppBridge />
        <Modal open onClose={onClose} label="Sign in">
          <button>Inside</button>
        </Modal>
      </>
    );
    await waitFor(() => expect(appMock.getLaunchUrl).toHaveBeenCalledTimes(1));
    const onBack = appMock.addListener.mock.calls[0][1] as (data: { canGoBack: boolean }) => void;

    onBack({ canGoBack: true });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(back).not.toHaveBeenCalled();
    expect(appMock.exitApp).not.toHaveBeenCalled();

    view.unmount();
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it('keeps a dialog without an Escape handler open instead of leaving the page', async () => {
    setCapacitor(nativeRuntime);
    const remove = removeHandle();
    appMock.addListener.mockResolvedValue({ remove });
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);

    const view = render(
      <>
        <NativeAppBridge />
        <div role="dialog" aria-modal="true">
          Onboarding
        </div>
      </>
    );
    await waitFor(() => expect(appMock.getLaunchUrl).toHaveBeenCalledTimes(1));
    const onBack = appMock.addListener.mock.calls[0][1] as (data: { canGoBack: boolean }) => void;

    onBack({ canGoBack: false });

    expect(back).not.toHaveBeenCalled();
    expect(appMock.exitApp).not.toHaveBeenCalled();

    view.unmount();
  });

  it('ignores plugin registration failures without leaving an unhandled rejection', async () => {
    setCapacitor(nativeRuntime);
    appMock.addListener.mockRejectedValueOnce(new Error('plugin unavailable'));

    const view = render(<NativeAppBridge />);
    await waitFor(() => expect(appMock.addListener).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(appMock.exitApp).not.toHaveBeenCalled();
    view.unmount();
  });

  it('removes the Back listener when the link listener cannot be registered', async () => {
    setCapacitor(nativeRuntime);
    const remove = removeHandle();
    appMock.addListener
      .mockResolvedValueOnce({ remove })
      .mockRejectedValueOnce(new Error('links unavailable'));

    const view = render(<NativeAppBridge />);
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    expect(appMock.getLaunchUrl).not.toHaveBeenCalled();

    view.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('removes both listeners when reading the launch URL fails', async () => {
    setCapacitor(nativeRuntime);
    const remove = removeHandle();
    appMock.addListener.mockResolvedValue({ remove });
    appMock.getLaunchUrl.mockRejectedValueOnce(new Error('launch unavailable'));

    const view = render(<NativeAppBridge />);
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(2));

    view.unmount();
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it('removes the pending Back listener when registration finishes after unmount', async () => {
    setCapacitor(nativeRuntime);
    const remove = removeHandle();
    const handle = deferred<{ remove: typeof remove }>();
    appMock.addListener.mockReturnValueOnce(handle.promise);

    const view = render(<NativeAppBridge />);
    await waitFor(() => expect(appMock.addListener).toHaveBeenCalledTimes(1));

    view.unmount();
    handle.resolve({ remove });
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    expect(appMock.addListener).toHaveBeenCalledTimes(1);
  });

  it('removes the link listener and skips the launch URL when unmounted mid-registration', async () => {
    setCapacitor(nativeRuntime);
    const removeBack = removeHandle();
    const removeLinks = removeHandle();
    const links = deferred<{ remove: typeof removeLinks }>();
    appMock.addListener
      .mockResolvedValueOnce({ remove: removeBack })
      .mockReturnValueOnce(links.promise);
    const launch = deferred<{ url: string } | undefined>();
    appMock.getLaunchUrl.mockReturnValue(launch.promise);

    const view = render(<NativeAppBridge />);
    await waitFor(() => expect(appMock.addListener).toHaveBeenCalledTimes(2));

    view.unmount();
    expect(removeBack).toHaveBeenCalledTimes(1);
    links.resolve({ remove: removeLinks });
    await waitFor(() => expect(removeLinks).toHaveBeenCalledTimes(1));
    expect(appMock.getLaunchUrl).not.toHaveBeenCalled();
  });

  it('opens same-origin links once from a cold start and follows warm appUrlOpen links', async () => {
    setCapacitor(nativeRuntime);
    const remove = removeHandle();
    appMock.addListener.mockResolvedValue({ remove });
    appMock.getLaunchUrl.mockResolvedValue({
      url: `${window.location.origin}/en/events/evt-1?tab=info#top`,
    });
    const clicked = captureLinkClicks();

    const first = render(<NativeAppBridge />);
    await waitFor(() => expect(clicked).toEqual(['/en/events/evt-1?tab=info#top']));

    expect(appMock.addListener.mock.calls[0][0]).toBe('backButton');
    expect(appMock.addListener.mock.calls[1][0]).toBe('appUrlOpen');
    const onUrlOpen = appMock.addListener.mock.calls[1][1] as (event: { url: string }) => void;

    clicked.length = 0;
    onUrlOpen({ url: `${window.location.origin}/sv/guides` });
    expect(clicked).toEqual(['/sv/guides']);

    clicked.length = 0;
    onUrlOpen({ url: 'https://example.test/en/events/evt-1' });
    onUrlOpen({ url: `${window.location.origin}//evil.example/events/evt-1` });
    onUrlOpen({ url: 'not a url' });
    onUrlOpen({ url: `${window.location.origin}${window.location.pathname}` });
    expect(clicked).toEqual([]);
    first.unmount();

    // Switching language remounts the root layout. Capacitor still returns the
    // same cold-start URL; it must not hijack the page the member navigated to.
    const second = render(<NativeAppBridge />);
    await waitFor(() => expect(appMock.getLaunchUrl).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(clicked).toEqual([]);
    second.unmount();
  });

  it('drops a cold-start link when the bridge unmounts before the launch URL resolves', async () => {
    setCapacitor(nativeRuntime);
    const remove = removeHandle();
    appMock.addListener.mockResolvedValue({ remove });
    const launch = deferred<{ url: string } | undefined>();
    appMock.getLaunchUrl.mockReturnValue(launch.promise);
    const clicked = captureLinkClicks();

    const view = render(<NativeAppBridge />);
    await waitFor(() => expect(appMock.getLaunchUrl).toHaveBeenCalledTimes(1));
    view.unmount();
    expect(remove).toHaveBeenCalledTimes(2);

    launch.resolve({ url: `${window.location.origin}/events/evt-2` });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(clicked).toEqual([]);
  });
});
