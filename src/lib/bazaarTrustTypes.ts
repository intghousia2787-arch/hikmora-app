import type { SupportedLanguage } from './types';

export type BazaarLanguage = SupportedLanguage;

export type BazaarCategoryId =
  | 'barbers'
  | 'auto'
  | 'halal_food'
  | 'grocery'
  | 'electrician'
  | 'mechanics'
  | 'tailors'
  | 'medical'
  | 'masjids';

export type BazaarListingStatus = 'approved' | 'pending' | 'rejected';

export type BazaarPhotoKey =
  | 'barber'
  | 'meat'
  | 'auto'
  | 'tailor'
  | 'kirana'
  | 'clinic';

export interface BazaarListing {
  id: string;
  name: string;
  ownerName: string;
  category: BazaarCategoryId;
  /** 10-digit normalized Indian mobile number (digits only) */
  phone: string;
  area: string;
  landmark: string;
  pincode: string;
  /** Approximate coordinates for nearest-first sorting & Google Maps pin */
  lat: number;
  lng: number;
  openingHours: string;
  /** Optional 24h open/close minutes from midnight for lightweight Open/Closed indicator */
  openMinutes?: number;
  closeMinutes?: number;
  services: string[];
  description: string;
  /** Stable key mapped to a bundled editorial photo (survives production asset hashing) */
  photoKey?: BazaarPhotoKey;
  /** Optional compressed JPEG data URL uploaded by a vendor */
  photoDataUrl?: string;
  rating: number;
  reviewCount: number;
  verified: boolean;
  featured: boolean;
  status: BazaarListingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BazaarListingInput {
  name: string;
  ownerName: string;
  category: BazaarCategoryId;
  phone: string;
  area: string;
  landmark: string;
  pincode: string;
  openingHours: string;
  services: string[];
  description: string;
  photoDataUrl?: string;
  lat?: number;
  lng?: number;
}

export interface BazaarReview {
  id: string;
  listingId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface BazaarReviewInput {
  listingId: string;
  authorName: string;
  rating: number;
  comment: string;
}

export interface BazaarAreaOption {
  id: string;
  name: string;
  pincode: string;
  lat: number;
  lng: number;
}

export interface BazaarSnapshot {
  version: number;
  exportedAt: string;
  listings: BazaarListing[];
  reviews: BazaarReview[];
}

/**
 * Storage contract designed so the default localStorage adapter can be
 * replaced with a Firebase Firestore adapter without rewriting UI components.
 */
export interface BazaarTrustRepository {
  seedIfEmpty(): Promise<void>;
  listListings(statusFilter?: BazaarListingStatus): Promise<BazaarListing[]>;
  getListingById(id: string): Promise<BazaarListing | null>;
  createListing(input: BazaarListingInput): Promise<BazaarListing>;
  updateListing(
    id: string,
    patch: Partial<
      Pick<
        BazaarListing,
        | 'status'
        | 'verified'
        | 'featured'
        | 'name'
        | 'ownerName'
        | 'phone'
        | 'area'
        | 'landmark'
        | 'pincode'
        | 'openingHours'
        | 'services'
        | 'description'
        | 'category'
      >
    >
  ): Promise<BazaarListing | null>;
  deleteListing(id: string): Promise<boolean>;
  listReviews(listingId: string): Promise<BazaarReview[]>;
  addReview(input: BazaarReviewInput): Promise<{
    review: BazaarReview;
    listing: BazaarListing | null;
  }>;
  getAdminPinHash(): Promise<string | null>;
  setAdminPinHash(pinHash: string): Promise<void>;
  clearAdminPinHash(): Promise<void>;
  exportSnapshot(): Promise<BazaarSnapshot>;
}
