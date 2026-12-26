import { afterEach, describe, expect, it, vi } from 'vitest';
import { Directory, Encoding } from '@capacitor/filesystem';
import { deliverFile } from '@/lib/fileDelivery';

const filesystemMock = vi.hoisted(() => ({ writeFile: vi.fn() }));
const shareMock = vi.hoisted(() => ({ share: vi.fn() }));

vi.mock('@capacitor/filesystem', () => ({
  Filesystem: filesystemMock,
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}));

vi.mock('@capacitor/share', () => ({ Share: shareMock }));

function setNativeRuntime(): void {
  Object.defineProperty(window, 'Capacitor', {
    value: { isNativePlatform: () => true },
    configurable: true,
    writable: true,
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, 'Capacitor');
  filesystemMock.writeFile.mockReset();
  shareMock.share.mockReset();
});

describe('deliverFile', () => {
  it('clicks a blob download link in a normal browser and revokes the URL later', async () => {
    vi.useFakeTimers();
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file');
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
    const blob = new Blob(['{"me":true}']);

    await expect(deliverFile({ blob, filename: 'export.json' }, 'Get data')).resolves.toBe('done');

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(links).toHaveLength(1);
    const link = links[0]!;
    expect(link.getAttribute('href')).toBe('blob:file');
    expect(link.download).toBe('export.json');
    expect(click).toHaveBeenCalledTimes(1);
    expect(connectedAtClick).toBe(true);
    expect(link.isConnected).toBe(false);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(999);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:file');
    expect(filesystemMock.writeFile).not.toHaveBeenCalled();
    expect(shareMock.share).not.toHaveBeenCalled();
  });

  it('reports a failed delivery when the browser download throws', async () => {
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('blocked');
    });

    await expect(
      deliverFile({ blob: new Blob(['x']), filename: 'x.json' }, 'Get data')
    ).resolves.toBe('failed');
  });

  it('writes the file to the app cache and opens the system share sheet in the app', async () => {
    setNativeRuntime();
    filesystemMock.writeFile.mockResolvedValue({ uri: 'file:///cache/export.json' });
    shareMock.share.mockResolvedValue({ activityType: 'com.apple.DocumentsApp' });
    const createObjectURL = vi.spyOn(URL, 'createObjectURL');
    const blob = new Blob(['{"name":"سلام"}']);

    await expect(
      deliverFile({ blob, filename: 'tillsamanas-export-2026-12-25.json' }, 'Get a copy of my data')
    ).resolves.toBe('done');

    expect(filesystemMock.writeFile).toHaveBeenCalledWith({
      path: 'tillsamanas-export-2026-12-25.json',
      data: '{"name":"سلام"}',
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    expect(shareMock.share).toHaveBeenCalledWith({
      title: 'tillsamanas-export-2026-12-25.json',
      files: ['file:///cache/export.json'],
      dialogTitle: 'Get a copy of my data',
    });
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('treats a cancelled native sheet as cancelled and other errors as failed', async () => {
    setNativeRuntime();
    filesystemMock.writeFile.mockResolvedValue({ uri: 'file:///cache/plan.ics' });
    shareMock.share
      .mockRejectedValueOnce(new Error('Share canceled'))
      .mockRejectedValueOnce(new Error('Share cancelled'))
      .mockRejectedValueOnce(new Error('No activity'));
    const file = { blob: new Blob(['BEGIN:VCALENDAR']), filename: 'plan.ics' };

    await expect(deliverFile(file, 'Add to calendar')).resolves.toBe('cancelled');
    await expect(deliverFile(file, 'Add to calendar')).resolves.toBe('cancelled');
    await expect(deliverFile(file, 'Add to calendar')).resolves.toBe('failed');

    // A filesystem failure is failed too, without opening the share sheet.
    filesystemMock.writeFile.mockRejectedValueOnce(new Error('disk full'));
    await expect(deliverFile(file, 'Add to calendar')).resolves.toBe('failed');
    expect(shareMock.share).toHaveBeenCalledTimes(3);
  });

  it('keeps native cache paths inside the cache folder', async () => {
    setNativeRuntime();
    filesystemMock.writeFile.mockResolvedValue({ uri: 'file:///cache/file' });
    shareMock.share.mockResolvedValue({});

    for (const [filename, expected] of [
      ['../nested/plan.ics', 'plan.ics'],
      ['..', 'tillsamanas-file'],
      ['', 'tillsamanas-file'],
    ] as const) {
      await deliverFile({ blob: new Blob(['x']), filename }, 'Title');
      expect(filesystemMock.writeFile).toHaveBeenLastCalledWith(
        expect.objectContaining({ path: expected })
      );
    }
  });
});
