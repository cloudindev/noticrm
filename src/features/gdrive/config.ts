// Google Drive module: configuration (env) and install flag. Shared helpers, no secrets exposed.

export const GDRIVE_MODULE = "gdrive";
export const GDRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

export const isGDriveInstalled = (tenant: { modules: string[] }) => tenant.modules.includes(GDRIVE_MODULE);

/** Server only: the Google Cloud OAuth client and the Picker's browser key + project number are set. */
export function isGDriveConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_API_KEY && process.env.GOOGLE_APP_ID);
}
