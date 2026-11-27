import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { ANDROID_CERT_SHA1, GOOGLE_MAPS_API_KEY } from '@/lib/env';

/**
 * Turns a dropped map pin into human-readable area details.
 *
 * Primary source is the Google Geocoding API so the area/city names match what
 * Google Maps shows for the same coordinates. When the key is missing, the API
 * is not enabled on the project, or the device is offline, we fall back to the
 * on-device geocoder (which is backed by Google Play Services on Android).
 */

export type ResolvedAddress = {
  /** Short, public-safe landmark ("Bagalagunte", "Tumkur Road"). */
  landmark: string;
  /** Locality / sub-locality shown publicly. */
  area: string;
  /** City shown publicly. */
  city: string;
  /** Postal code when Google returns one. */
  pincode: string;
  /** Full formatted address, for the confirmation line under the map. */
  formatted: string;
  source: 'google' | 'device';
};

type AddressComponent = { long_name: string; short_name: string; types: string[] };

type GeocodeResult = {
  formatted_address?: string;
  address_components?: AddressComponent[];
};

type GeocodeResponse = {
  status?: string;
  results?: GeocodeResult[];
  error_message?: string;
};

const GEOCODE_ENDPOINT = 'https://maps.googleapis.com/maps/api/geocode/json';

function pickComponent(components: AddressComponent[], ...types: string[]): string {
  for (const type of types) {
    const match = components.find((component) => component.types.includes(type));
    if (match?.long_name) return match.long_name;
  }
  return '';
}

function buildAddress(components: AddressComponent[], formatted: string, source: ResolvedAddress['source']): ResolvedAddress {
  const landmark =
    pickComponent(
      components,
      'point_of_interest',
      'premise',
      'neighborhood',
      'route',
      'sublocality_level_2',
      'sublocality',
    ) || formatted.split(',')[0]?.trim() || '';

  const area =
    pickComponent(
      components,
      'sublocality_level_2',
      'sublocality_level_3',
      'sublocality',
      'neighborhood',
      'administrative_area_level_3',
      'route',
    ) || landmark;

  const city =
    pickComponent(components, 'locality', 'administrative_area_level_2', 'administrative_area_level_1') || '';

  return {
    landmark,
    area,
    city,
    pincode: pickComponent(components, 'postal_code'),
    formatted,
    source,
  };
}

async function googleReverse(latitude: number, longitude: number): Promise<ResolvedAddress | null> {
  if (!GOOGLE_MAPS_API_KEY) return null;

  const url =
    `${GEOCODE_ENDPOINT}?latlng=${latitude},${longitude}` +
    `&language=en&region=in&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;

  // Sending these two headers lets the request pass an "Android apps" key
  // restriction even though it comes from fetch() instead of the Maps SDK.
  const headers: Record<string, string> =
    Platform.OS === 'android' && ANDROID_CERT_SHA1
      ? { 'X-Android-Package': 'in.gallirent.app', 'X-Android-Cert': ANDROID_CERT_SHA1 }
      : {};

  const response = await fetch(url, { headers });
  if (!response.ok) return null;

  const payload = (await response.json()) as GeocodeResponse;
  if (payload.status !== 'OK') {
    if (payload.status === 'REQUEST_DENIED') {
      console.warn('Google geocoding denied:', payload.error_message);
    }
    return null;
  }

  const result = payload.results?.[0];
  if (!result?.address_components?.length) return null;

  return buildAddress(result.address_components, result.formatted_address ?? '', 'google');
}

async function deviceReverse(latitude: number, longitude: number): Promise<ResolvedAddress | null> {
  const places = await Location.reverseGeocodeAsync({ latitude, longitude });
  const place = places[0];
  if (!place) return null;

  const components: AddressComponent[] = [];
  const add = (value: string | null | undefined, type: string) => {
    const trimmed = value?.trim();
    if (trimmed) components.push({ long_name: trimmed, short_name: trimmed, types: [type] });
  };

  add(place.name, 'point_of_interest');
  add(place.street, 'route');
  add(place.district, 'sublocality_level_2');
  add(place.subregion, 'administrative_area_level_3');
  add(place.city, 'locality');
  add(place.region, 'administrative_area_level_1');
  add(place.postalCode, 'postal_code');

  if (!components.length) return null;

  const formatted = [place.name, place.street, place.district, place.city, place.postalCode]
    .filter((part) => Boolean(part?.trim()))
    .join(', ');

  return buildAddress(components, formatted, 'device');
}

/** Resolves a pin to area details. Never throws — returns null when nothing is known. */
export async function resolveAddress(latitude: number, longitude: number): Promise<ResolvedAddress | null> {
  try {
    const fromGoogle = await googleReverse(latitude, longitude);
    if (fromGoogle) return fromGoogle;
  } catch (error) {
    console.warn('Google geocode failed', error);
  }

  try {
    return await deviceReverse(latitude, longitude);
  } catch (error) {
    console.warn('Device geocode failed', error);
    return null;
  }
}
