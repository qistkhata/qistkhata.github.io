/**
 * Cross-platform browser detection and strict feature detection.
 * Never assumes Chrome-only APIs exist; works cleanly on iOS Safari and Android Chrome.
 */

export interface PlatformInfo {
  isIOS: boolean;
  isAndroid: boolean;
  isSafari: boolean;
  isIOSNonSafari: boolean;
  isInAppBrowser: boolean;
  inAppBrowserName: 'whatsapp' | 'facebook' | 'instagram' | 'messenger' | 'generic' | null;
  isStandalone: boolean;
}

export function detectInAppBrowser(
  ua: string
): PlatformInfo['inAppBrowserName'] {
  if (!ua) return null;
  if (/WhatsApp/i.test(ua)) return 'whatsapp';
  if (/Messenger/i.test(ua)) return 'messenger';
  if (/Instagram/i.test(ua)) return 'instagram';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'facebook';
  if (/\bwv\b|BytedanceWebview|musical_ly|Line\/|Snapchat|MicroMessenger/i.test(ua)) {
    return 'generic';
  }
  return null;
}

export function detectPlatform(): PlatformInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isSafari: false,
      isIOSNonSafari: false,
      isInAppBrowser: false,
      inAppBrowserName: null,
      isStandalone: false,
    };
  }

  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  const isIPhoneIPodIPad = /iPhone|iPad|iPod/i.test(ua);
  // Modern iPadOS reports MacIntel with touch points > 1
  const isIPadOSDesktopUA = platform === 'MacIntel' && maxTouchPoints > 1;
  const isIOS = isIPhoneIPodIPad || isIPadOSDesktopUA;

  const isAndroid = /Android/i.test(ua);
  const inAppBrowserName = detectInAppBrowser(ua);
  const isInAppBrowser = inAppBrowserName !== null;

  // Safari on iOS does not contain CriOS (Chrome), FxiOS (Firefox), EdgiOS (Edge), OPiOS, or in-app WebViews
  const isThirdPartyIOSBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  const isSafari =
    /Safari/i.test(ua) &&
    !/Chrome|Chromium|Android/i.test(ua) &&
    !isThirdPartyIOSBrowser &&
    !isInAppBrowser;
  const isIOSNonSafari = isIOS && (isThirdPartyIOSBrowser || isInAppBrowser);

  const standaloneMedia =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches);
  const iosStandalone =
    (navigator as unknown as { standalone?: boolean }).standalone === true;

  return {
    isIOS,
    isAndroid,
    isSafari,
    isIOSNonSafari,
    isInAppBrowser,
    inAppBrowserName,
    isStandalone: Boolean(standaloneMedia || iosStandalone),
  };
}

/**
 * Contact Picker API (Android Chrome only; unsupported on iOS Safari / desktop).
 */
export function supportsContactPicker(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const nav = navigator as unknown as {
    contacts?: { select?: (...args: unknown[]) => Promise<unknown> };
  };
  return Boolean(
    'contacts' in navigator &&
      typeof nav.contacts?.select === 'function' &&
      'ContactsManager' in window
  );
}

export interface PickedContact {
  name: string;
  phone: string;
}

export async function pickDeviceContact(): Promise<PickedContact | null> {
  if (!supportsContactPicker()) return null;
  const nav = navigator as unknown as {
    contacts: {
      select: (
        properties: string[],
        options?: { multiple?: boolean }
      ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
    };
  };

  try {
    const selected = await nav.contacts.select(['name', 'tel'], { multiple: false });
    if (!selected || selected.length === 0) return null;
    const first = selected[0];
    return {
      name: (first.name?.[0] || '').trim(),
      phone: (first.tel?.[0] || '').trim(),
    };
  } catch {
    return null;
  }
}

/**
 * Checks whether navigator.storage.persist() is available.
 */
export function supportsPersistentStorage(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.storage) &&
    typeof navigator.storage.persist === 'function'
  );
}

/**
 * Checks whether native file input selection is supported.
 */
export function supportsFilePicker(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const input = document.createElement('input');
    input.type = 'file';
    return 'files' in input;
  } catch {
    return false;
  }
}

/**
 * Checks whether window.print() is available.
 */
export function supportsPrint(): boolean {
  return typeof window !== 'undefined' && typeof window.print === 'function';
}

/**
 * Safely reads a File as UTF-8 text (falls back to FileReader on older Safari).
 */
export function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
    reader.readAsText(file, 'utf-8');
  });
}
