/**
 * Universal file share/download helper for both Android (Chrome) and iPhone (Safari).
 * Prefers Web Share API with files when supported, and falls back to a standard
 * browser download with iOS-safe object URL revocation timing.
 */

export type ShareOrDownloadOutcome = 'shared' | 'downloaded' | 'cancelled';

export function canShareFile(file: File): boolean {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Delay revoke so iOS Safari finishes initiating the download cleanly
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

export async function shareOrDownloadFile(params: {
  blob: Blob;
  filename: string;
  mimeType: string;
  title?: string;
  text?: string;
}): Promise<ShareOrDownloadOutcome> {
  const { blob, filename, mimeType, title, text } = params;

  try {
    if (typeof File === 'function') {
      const file = new File([blob], filename, { type: mimeType });
      if (canShareFile(file)) {
        try {
          await navigator.share({
            title: title || filename,
            text,
            files: [file],
          });
          return 'shared';
        } catch (err) {
          const domErr = err as DOMException | undefined;
          if (domErr?.name === 'AbortError') {
            return 'cancelled';
          }
          // Non-abort error (e.g., restricted context): gracefully fall back to download
        }
      }
    }
  } catch {
    // Fall through to standard download
  }

  triggerBrowserDownload(blob, filename);
  return 'downloaded';
}
