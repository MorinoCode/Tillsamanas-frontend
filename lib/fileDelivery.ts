import { isNativeRuntime } from './nativeRuntime';
import { isShareCancel } from './nativeShare';

export interface DownloadFile {
  blob: Blob;
  filename: string;
}

export type FileDeliveryResult = 'done' | 'cancelled' | 'failed';

// Some browsers cancel a download if its blob URL is revoked in the same tick.
const REVOKE_DELAY_MS = 1000;
const FALLBACK_FILENAME = 'tillsamanas-file';

/** Keep the server filename inside the cache folder, with no path traversal. */
function cachePath(filename: string): string {
  const base = filename.split(/[\\/]/).pop();
  return base && !/^\.+$/.test(base) ? base : FALLBACK_FILENAME;
}

/**
 * Deliver a downloaded file to the user. Browsers get a normal blob download.
 * Inside the Capacitor app the file is written to the cache with
 * `@capacitor/filesystem` and handed to the system share sheet with
 * `@capacitor/share`, so iOS and Android can save it to Files or send it to
 * another app where WebView blob downloads do nothing. The plugin chunks load
 * only inside the native runtime. A cancelled sheet is not a failure.
 */
export async function deliverFile(
  file: DownloadFile,
  dialogTitle: string
): Promise<FileDeliveryResult> {
  if (isNativeRuntime()) {
    try {
      const data = await file.blob.text();
      const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem');
      const { Share } = await import('@capacitor/share');
      const { uri } = await Filesystem.writeFile({
        path: cachePath(file.filename),
        data,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({ title: file.filename, files: [uri], dialogTitle });
      return 'done';
    } catch (error) {
      return isShareCancel(error) ? 'cancelled' : 'failed';
    }
  }
  try {
    const url = URL.createObjectURL(file.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Defer the revoke so the browser can start the download first.
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
    return 'done';
  } catch {
    return 'failed';
  }
}
