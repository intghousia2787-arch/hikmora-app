import {
  BAZAAR_AREAS,
  BAZAAR_SEED_LISTINGS,
  BAZAAR_SEED_REVIEWS,
  DEFAULT_TOWN_COORDS,
} from '../data/bazaarTrustSeed';
import type {
  BazaarLanguage,
  BazaarListing,
  BazaarListingInput,
  BazaarListingStatus,
  BazaarReview,
  BazaarReviewInput,
  BazaarSnapshot,
  BazaarTrustRepository,
} from './bazaarTrustTypes';

const LISTINGS_KEY = 'bazaartrust_listings_v1';
const REVIEWS_KEY = 'bazaartrust_reviews_v1';
const ADMIN_PIN_KEY = 'bazaartrust_admin_pin_hash_v1';
const LANG_KEY = 'bazaartrust_lang_v1';
export const BAZAAR_PIN_SALT = 'BAZAARTRUST_OWNER_ADMIN';

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    throw new Error(
      err instanceof Error ? err.message : 'Unable to persist to localStorage.'
    );
  }
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function normalizeIndianPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidIndianMobile(raw: string): boolean {
  const normalized = normalizeIndianPhone(raw);
  return /^[6-9]\d{9}$/.test(normalized);
}

export function formatDisplayPhone(phone: string): string {
  const digits = normalizeIndianPhone(phone);
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return phone;
}

export function buildTelHref(phone: string): string {
  const digits = normalizeIndianPhone(phone);
  return digits ? `tel:+91${digits}` : '#';
}

export function buildWhatsAppHref(phone: string, message: string): string {
  const digits = normalizeIndianPhone(phone);
  if (!digits) return '#';
  return `https://wa.me/91${digits}?text=${encodeURIComponent(message)}`;
}

export function buildGoogleMapsHref(listing: BazaarListing): string {
  if (
    typeof listing.lat === 'number' &&
    typeof listing.lng === 'number' &&
    Number.isFinite(listing.lat) &&
    Number.isFinite(listing.lng)
  ) {
    const label = encodeURIComponent(
      `${listing.name}, ${listing.area}, Chittoor`
    );
    return `https://www.google.com/maps/search/?api=1&query=${listing.lat},${listing.lng}&query_place_name=${label}`;
  }
  const q = encodeURIComponent(
    `${listing.name}, ${listing.landmark}, ${listing.area}, Chittoor ${listing.pincode}`
  );
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceKm(km: number): string {
  if (!Number.isFinite(km) || km < 0) return '0.2 km';
  if (km < 0.1) return '100 m';
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/**
 * Lightweight parser for simple opening hour strings like "8:00 AM - 9:30 PM".
 * Returns open/close minutes from midnight when both ends are recognized.
 */
export function parseOpeningWindow(hoursText: string): {
  openMinutes?: number;
  closeMinutes?: number;
} {
  const matches = [
    ...String(hoursText || '').matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi),
  ];
  if (matches.length < 2) return {};
  const toMinutes = (m: RegExpMatchArray) => {
    let h = parseInt(m[1], 10);
    const min = m[2] ? parseInt(m[2], 10) : 0;
    const period = m[3].toUpperCase();
    if (period === 'PM' && h < 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  };
  const first = toMinutes(matches[0]);
  const last = toMinutes(matches[matches.length - 1]);
  return { openMinutes: first, closeMinutes: last };
}

export function getListingOpenState(
  listing: BazaarListing,
  now: Date = new Date()
): 'open' | 'closed' | 'unknown' {
  const open = listing.openMinutes;
  const close = listing.closeMinutes;
  if (typeof open !== 'number' || typeof close !== 'number') {
    if (/24\s*hours|24x7/i.test(listing.openingHours)) return 'open';
    return 'unknown';
  }
  const current = now.getHours() * 60 + now.getMinutes();
  if (close > open) {
    return current >= open && current <= close ? 'open' : 'closed';
  }
  // Overnight window (e.g. 6 PM - 2 AM)
  return current >= open || current <= close ? 'open' : 'closed';
}

export function getSavedBazaarLanguage(fallback: BazaarLanguage = 'en'): BazaarLanguage {
  try {
    const raw = window.localStorage.getItem(LANG_KEY);
    if (raw === 'en' || raw === 'te' || raw === 'ur' || raw === 'hi') {
      return raw;
    }
  } catch {
    // Ignore storage read failure
  }
  return fallback;
}

export function saveBazaarLanguage(lang: BazaarLanguage): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore storage write failure
  }
}

/**
 * Resizes an uploaded shop photo client-side to a compact JPEG data URL
 * so localStorage remains fast and under browser quota limits.
 */
export function compressShopPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Invalid image type'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode image'));
      img.onload = () => {
        const maxWidth = 640;
        const maxHeight = 480;
        const ratio = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function readAllListingsSync(): BazaarListing[] {
  const stored = safeReadJson<BazaarListing[]>(LISTINGS_KEY);
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (item): item is BazaarListing =>
      Boolean(item && typeof item.id === 'string' && typeof item.name === 'string')
  );
}

function readAllReviewsSync(): BazaarReview[] {
  const stored = safeReadJson<BazaarReview[]>(REVIEWS_KEY);
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (item): item is BazaarReview =>
      Boolean(item && typeof item.id === 'string' && typeof item.listingId === 'string')
  );
}

function createLocalStorageBazaarRepo(): BazaarTrustRepository {
  return {
    async seedIfEmpty(): Promise<void> {
      const existingListings = safeReadJson<BazaarListing[]>(LISTINGS_KEY);
      if (!Array.isArray(existingListings) || existingListings.length === 0) {
        safeWriteJson(LISTINGS_KEY, BAZAAR_SEED_LISTINGS);
      }
      const existingReviews = safeReadJson<BazaarReview[]>(REVIEWS_KEY);
      if (!Array.isArray(existingReviews)) {
        safeWriteJson(REVIEWS_KEY, BAZAAR_SEED_REVIEWS);
      }
    },

    async listListings(statusFilter?: BazaarListingStatus): Promise<BazaarListing[]> {
      await this.seedIfEmpty();
      const all = readAllListingsSync();
      if (!statusFilter) return all;
      return all.filter((item) => item.status === statusFilter);
    },

    async getListingById(id: string): Promise<BazaarListing | null> {
      const all = readAllListingsSync();
      return all.find((item) => item.id === id) || null;
    },

    async createListing(input: BazaarListingInput): Promise<BazaarListing> {
      await this.seedIfEmpty();
      const all = readAllListingsSync();
      const areaMeta = BAZAAR_AREAS.find(
        (a) => a.name.toLowerCase() === input.area.trim().toLowerCase()
      );
      const baseLat = input.lat ?? areaMeta?.lat ?? DEFAULT_TOWN_COORDS.lat;
      const baseLng = input.lng ?? areaMeta?.lng ?? DEFAULT_TOWN_COORDS.lng;
      // Tiny deterministic offset so two listings in the same area don't stack on identical pins
      const jitter = ((all.length % 7) - 3) * 0.0004;
      const { openMinutes, closeMinutes } = parseOpeningWindow(input.openingHours);
      const nowIso = new Date().toISOString();

      const cleanedServices = input.services
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);

      const created: BazaarListing = {
        id: createId('bt'),
        name: input.name.trim(),
        ownerName: input.ownerName.trim(),
        category: input.category,
        phone: normalizeIndianPhone(input.phone),
        area: input.area.trim(),
        landmark: input.landmark.trim(),
        pincode: input.pincode.trim() || areaMeta?.pincode || '517001',
        lat: Number((baseLat + jitter).toFixed(5)),
        lng: Number((baseLng - jitter).toFixed(5)),
        openingHours: input.openingHours.trim(),
        ...(typeof openMinutes === 'number' ? { openMinutes } : {}),
        ...(typeof closeMinutes === 'number' ? { closeMinutes } : {}),
        services: cleanedServices,
        description: input.description.trim(),
        ...(input.photoDataUrl ? { photoDataUrl: input.photoDataUrl } : {}),
        rating: 0,
        reviewCount: 0,
        verified: false,
        featured: false,
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      safeWriteJson(LISTINGS_KEY, [created, ...all]);
      return created;
    },

    async updateListing(id, patch) {
      const all = readAllListingsSync();
      const idx = all.findIndex((item) => item.id === id);
      if (idx === -1) return null;
      const updated: BazaarListing = {
        ...all[idx],
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      if (typeof patch.openingHours === 'string') {
        const parsed = parseOpeningWindow(patch.openingHours);
        updated.openMinutes = parsed.openMinutes;
        updated.closeMinutes = parsed.closeMinutes;
      }
      const next = [...all];
      next[idx] = updated;
      safeWriteJson(LISTINGS_KEY, next);
      return updated;
    },

    async deleteListing(id: string): Promise<boolean> {
      const all = readAllListingsSync();
      const next = all.filter((item) => item.id !== id);
      if (next.length === all.length) return false;
      safeWriteJson(LISTINGS_KEY, next);
      // Clean up orphaned reviews for the deleted listing
      const reviews = readAllReviewsSync().filter((r) => r.listingId !== id);
      safeWriteJson(REVIEWS_KEY, reviews);
      return true;
    },

    async listReviews(listingId: string): Promise<BazaarReview[]> {
      await this.seedIfEmpty();
      return readAllReviewsSync()
        .filter((r) => r.listingId === listingId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    async addReview(input: BazaarReviewInput) {
      await this.seedIfEmpty();
      const clampedRating = Math.min(5, Math.max(1, Math.round(input.rating * 2) / 2));
      const review: BazaarReview = {
        id: createId('rev'),
        listingId: input.listingId,
        authorName: input.authorName.trim(),
        rating: clampedRating,
        comment: input.comment.trim(),
        createdAt: new Date().toISOString(),
      };
      const allReviews = [review, ...readAllReviewsSync()];
      safeWriteJson(REVIEWS_KEY, allReviews);

      const forListing = allReviews.filter((r) => r.listingId === input.listingId);
      const avg =
        forListing.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, forListing.length);
      const roundedAvg = Math.round(avg * 10) / 10;

      const allListings = readAllListingsSync();
      const idx = allListings.findIndex((item) => item.id === input.listingId);
      let updatedListing: BazaarListing | null = null;
      if (idx !== -1) {
        updatedListing = {
          ...allListings[idx],
          rating: roundedAvg,
          reviewCount: forListing.length,
          updatedAt: new Date().toISOString(),
        };
        const next = [...allListings];
        next[idx] = updatedListing;
        safeWriteJson(LISTINGS_KEY, next);
      }
      return { review, listing: updatedListing };
    },

    async getAdminPinHash(): Promise<string | null> {
      try {
        return window.localStorage.getItem(ADMIN_PIN_KEY);
      } catch {
        return null;
      }
    },

    async setAdminPinHash(pinHash: string): Promise<void> {
      try {
        window.localStorage.setItem(ADMIN_PIN_KEY, pinHash);
      } catch (err) {
        throw new Error(
          err instanceof Error ? err.message : 'Unable to save Admin PIN.'
        );
      }
    },

    async clearAdminPinHash(): Promise<void> {
      try {
        window.localStorage.removeItem(ADMIN_PIN_KEY);
      } catch {
        // Ignore
      }
    },

    async exportSnapshot(): Promise<BazaarSnapshot> {
      await this.seedIfEmpty();
      return {
        version: 1,
        exportedAt: new Date().toISOString(),
        listings: readAllListingsSync(),
        reviews: readAllReviewsSync(),
      };
    },
  };
}

/**
 * Active repository instance. Swap with a Firestore implementation of
 * BazaarTrustRepository to migrate all screens with zero UI changes.
 */
export const bazaarTrustRepo: BazaarTrustRepository = createLocalStorageBazaarRepo();
