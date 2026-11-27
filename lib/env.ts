function required(name: string, value: string | undefined): string {
  const resolved = value?.trim();
  if (!resolved) {
    throw new Error(
      `Missing ${name}. Copy .env.example to .env and set your public project values before starting the native app.`,
    );
  }
  return resolved;
}

function optional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value || undefined;
}

export const SUPABASE_URL = required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL);
export const SUPABASE_ANON_KEY = required('EXPO_PUBLIC_SUPABASE_ANON_KEY', process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

/** Build-time Android AdMob app ID is injected into AndroidManifest by app.config.js. */
export const ADMOB_ANDROID_APP_ID = optional('EXPO_PUBLIC_ADMOB_ANDROID_APP_ID');
export const DEV_BANNER_UNIT_ID = optional('EXPO_PUBLIC_ADMOB_BANNER_UNIT_ID');
export const DEV_REWARDED_UNIT_ID = optional('EXPO_PUBLIC_ADMOB_REWARDED_UNIT_ID');
// Literal member access on purpose: Expo's Babel transform only inlines
// `process.env.EXPO_PUBLIC_*` written exactly like this, not `process.env[name]`.
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL?.trim() || undefined;

/** Maps SDK + Geocoding key, inlined at build time by Expo. */
export const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || undefined;

/**
 * SHA-1 of the certificate that signs the installed APK, uppercase hex without
 * colons. Needed so Geocoding web-service calls satisfy an "Android apps" key
 * restriction. Override with EXPO_PUBLIC_ANDROID_CERT_SHA1 once builds are
 * signed with the Play release key.
 */
export const ANDROID_CERT_SHA1 =
  process.env.EXPO_PUBLIC_ANDROID_CERT_SHA1?.trim().toUpperCase() ||
  'F5AE987175CF2525419C2979662903E6377B3708';

/** CI run number baked at build time, so a test APK can be identified on-device. */
export const BUILD_TAG = process.env.EXPO_PUBLIC_BUILD_TAG?.trim() || undefined;

export const IS_DEV = typeof __DEV__ === 'boolean' ? __DEV__ : process.env.NODE_ENV !== 'production';
