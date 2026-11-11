import type { AdbSync } from '../adb/sync';

// File System Access API: present in Chromium (the only engine with WebUSB),
// but not yet part of TypeScript's lib.dom.
declare global {
  interface Window {
    showSaveFilePicker?: (options?: { suggestedName?: string }) => Promise<FileSystemFileHandle>;
  }
}

/**
 * Triggers a browser download of an in-memory Blob or an existing blob URL.
 * Blob URLs passed in as strings are owned by the caller and not revoked.
 */
export function triggerBrowserDownload(blobOrUrl: Blob | string, fileName: string) {
  const url = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    if (typeof blobOrUrl !== 'string') {
      URL.revokeObjectURL(url);
    }
  }, 60000);
}

/**
 * Saves a remote file to the user's computer.
 *
 * With the File System Access API the file is streamed straight to disk, so
 * multi-gigabyte recordings never have to fit in memory. Otherwise it falls back
 * to a segmented Blob plus an <a download> click.
 *
 * Must be called directly from a user gesture: the save picker is opened
 * before the first await so the transient activation is still valid.
 */
export async function saveRemoteFile(
  sync: AdbSync,
  remotePath: string,
  fileName: string,
  onProgress?: (received: number) => void,
  signal?: AbortSignal
): Promise<void> {
  if (window.showSaveFilePicker) {
    // Rejects with AbortError if the user dismisses the dialog
    const handle = await window.showSaveFilePicker({ suggestedName: fileName });
    const writable = await handle.createWritable();
    await sync.pullToWritable(remotePath, writable, onProgress, signal);
    return;
  }

  const blob = await sync.pullBlob(remotePath, '', onProgress, signal);
  triggerBrowserDownload(blob, fileName);
}
