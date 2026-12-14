/**
 * ============================================================================
 * GOOGLE OAUTH CLIENT ID CONFIGURATION
 * ============================================================================
 * Replace the placeholder below with your Google Cloud OAuth 2.0 Web Client ID
 * (or set VITE_GOOGLE_CLIENT_ID in your .env file).
 *
 * Only the hidden Google Drive App Data scope is requested:
 *   https://www.googleapis.com/auth/drive.appdata
 */
export const GOOGLE_CLIENT_ID: string =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  'YOUR_GOOGLE_OAUTH_CLIENT_ID.apps.googleusercontent.com';

export const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

export const MAX_DRIVE_BACKUPS = 5;
export const BACKUP_REMINDER_DAYS = 7;
export const BACKUP_REMINDER_ENTRIES = 20;

let loggedMissingClientIdHint = false;

export function isGoogleClientConfigured(): boolean {
  const configured =
    Boolean(GOOGLE_CLIENT_ID) &&
    !GOOGLE_CLIENT_ID.includes('YOUR_GOOGLE_OAUTH_CLIENT_ID') &&
    GOOGLE_CLIENT_ID.endsWith('.apps.googleusercontent.com');

  if (!configured && !loggedMissingClientIdHint && typeof console !== 'undefined') {
    loggedMissingClientIdHint = true;
    console.info(
      '[Qist Khata] Google Drive backup is disabled because VITE_GOOGLE_CLIENT_ID is not configured. Set repository variable VITE_GOOGLE_CLIENT_ID (or .env VITE_GOOGLE_CLIENT_ID) to enable Google Drive OAuth.'
    );
  }

  return configured;
}
