import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveEventCalendar } from '@/lib/eventCalendar';

const filesystemMock = vi.hoisted(() => ({ writeFile: vi.fn() }));
const shareMock = vi.hoisted(() => ({ share: vi.fn() }));

vi.mock('@capacitor/filesystem', () => ({
  Filesystem: filesystemMock,
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}));

vi.mock('@capacitor/share', () => ({ Share: shareMock }));

const OPTIONS = { dialogTitle: 'Add to calendar (ICS)' };

function setNativeRuntime(): void {
  Object.defineProperty(window, 'Capacitor', {
    value: { isNativePlatform: () => true },
    configurable: true,
    writable: true,
  });
}

describe('saveEventCalendar', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, 'Capacitor');
    filesystemMock.writeFile.mockReset();
    shareMock.share.mockReset();
  });

  it('clicks a download link with the server filename and revokes the URL later', async () => {
    vi.useFakeTimers();
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:ics');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const links: HTMLAnchorElement[] = [];
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((
      tag: string,
      options?: ElementCreationOptions
    ) => {
      const element = createElement(tag, options);
      if (tag === 'a') links.push(element as HTMLAnchorElement);
      return element;
    }) as typeof document.createElement);
    let connectedAtClick = false;
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        connectedAtClick = this.isConnected;
      });
    const blob = new Blob(['BEGIN:VCALENDAR']);
    const download = vi
      .fn<(id: string) => Promise<{ blob: Blob; filename: string } | null>>()
      .mockResolvedValue({ blob, filename: 'tillsamanas-evt-1.ics' });

    await expect(saveEventCalendar(download, 'evt-1', OPTIONS)).resolves.toBe(true);

    expect(download).toHaveBeenCalledWith('evt-1');
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(links).toHaveLength(1);
    const link = links[0]!;
    expect(link.getAttribute('href')).toBe('blob:ics');
    expect(link.download).toBe('tillsamanas-evt-1.ics');
    expect(click).toHaveBeenCalledTimes(1);
    expect(connectedAtClick).toBe(true);
    expect(link.isConnected).toBe(false);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(999);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:ics');
  });

  it('returns false without creating a blob URL when the API has no file', async () => {
    const createObjectURL = vi.spyOn(URL, 'createObjectURL');
    const download = vi.fn().mockResolvedValue(null);

    await expect(saveEventCalendar(download, 'evt-1', OPTIONS)).resolves.toBe(false);
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('returns false when the download request fails', async () => {
    const createObjectURL = vi.spyOn(URL, 'createObjectURL');
    const download = vi.fn().mockRejectedValue(new Error('offline'));

    await expect(saveEventCalendar(download, 'evt-1', OPTIONS)).resolves.toBe(false);
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('skips delivery when the session is no longer current', async () => {
    const createObjectURL = vi.spyOn(URL, 'createObjectURL');
    const download = vi.fn().mockResolvedValue({
      blob: new Blob(['BEGIN:VCALENDAR']),
      filename: 'tillsamanas-evt-1.ics',
    });

    await expect(
      saveEventCalendar(download, 'evt-1', { ...OPTIONS, isCurrent: () => false })
    ).resolves.toBe(false);
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('hands the calendar file to the native save/share sheet in the app', async () => {
    setNativeRuntime();
    filesystemMock.writeFile.mockResolvedValue({ uri: 'file:///cache/plan.ics' });
    shareMock.share.mockResolvedValue({ activityType: 'com.apple.mobilecal' });
    const createObjectURL = vi.spyOn(URL, 'createObjectURL');
    const download = vi.fn().mockResolvedValue({
      blob: new Blob(['BEGIN:VCALENDAR\nSUMMARY:شب یلدا']),
      filename: 'poetry.ics',
    });

    await expect(saveEventCalendar(download, 'evt-1', OPTIONS)).resolves.toBe(true);

    expect(filesystemMock.writeFile).toHaveBeenCalledWith({
      path: 'poetry.ics',
      data: 'BEGIN:VCALENDAR\nSUMMARY:شب یلدا',
      directory: 'CACHE',
      encoding: 'utf8',
    });
    expect(shareMock.share).toHaveBeenCalledWith({
      title: 'poetry.ics',
      files: ['file:///cache/plan.ics'],
      dialogTitle: 'Add to calendar (ICS)',
    });
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('treats a cancelled native sheet as handled and a delivery failure as false', async () => {
    setNativeRuntime();
    filesystemMock.writeFile.mockResolvedValue({ uri: 'file:///cache/plan.ics' });
    shareMock.share
      .mockRejectedValueOnce(new Error('Share canceled'))
      .mockRejectedValueOnce(new Error('No calendar app'));
    const download = vi.fn().mockResolvedValue({
      blob: new Blob(['BEGIN:VCALENDAR']),
      filename: 'poetry.ics',
    });

    await expect(saveEventCalendar(download, 'evt-1', OPTIONS)).resolves.toBe(true);
    await expect(saveEventCalendar(download, 'evt-1', OPTIONS)).resolves.toBe(false);
  });
});
