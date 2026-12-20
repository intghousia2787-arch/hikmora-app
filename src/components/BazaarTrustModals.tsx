import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Delete,
  Download,
  ImagePlus,
  KeyRound,
  Lock,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { BazaarCopy } from '../data/bazaarTrustI18n';
import { BAZAAR_AREAS, BAZAAR_CATEGORY_ORDER } from '../data/bazaarTrustSeed';
import {
  BAZAAR_PIN_SALT,
  bazaarTrustRepo,
  buildGoogleMapsHref,
  buildTelHref,
  buildWhatsAppHref,
  compressShopPhoto,
  formatDisplayPhone,
  formatDistanceKm,
  getListingOpenState,
  isValidIndianMobile,
} from '../lib/bazaarTrustRepo';
import type {
  BazaarCategoryId,
  BazaarListing,
  BazaarListingStatus,
  BazaarReview,
} from '../lib/bazaarTrustTypes';
import { hashPin, verifyPin } from '../lib/crypto';
import { BazaarListingMedia } from './BazaarTrustShared';

/* -------------------------------------------------------------------------- */
/*  Add Your Shop / Service Modal                                             */
/* -------------------------------------------------------------------------- */

interface AddShopModalProps {
  copy: BazaarCopy;
  onClose: () => void;
  onCreated: (listing: BazaarListing) => void;
}

const HOURS_PRESETS = [
  '7:00 AM – 9:30 PM',
  '8:00 AM – 9:00 PM',
  '9:30 AM – 9:00 PM',
  '6:00 AM – 10:30 PM',
];

export const AddShopModal: React.FC<AddShopModalProps> = ({
  copy,
  onClose,
  onCreated,
}) => {
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [category, setCategory] = useState<BazaarCategoryId>('barbers');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState(BAZAAR_AREAS[0].name);
  const [landmark, setLandmark] = useState('');
  const [pincode, setPincode] = useState(BAZAAR_AREAS[0].pincode);
  const [openingHours, setOpeningHours] = useState('8:00 AM – 9:30 PM');
  const [servicesText, setServicesText] = useState('');
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleAreaChange = (nextArea: string) => {
    setArea(nextArea);
    const matched = BAZAAR_AREAS.find((a) => a.name === nextArea);
    if (matched) setPincode(matched.pincode);
    setErrors((prev) => ({ ...prev, area: '', pincode: '' }));
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressShopPhoto(file);
      setPhotoDataUrl(compressed);
      setErrors((prev) => ({ ...prev, photo: '' }));
    } catch {
      setErrors((prev) => ({ ...prev, photo: copy.form.errors.photoTooLarge }));
    }
  };

  const validate = (): Record<string, string> => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = copy.form.errors.nameRequired;
    if (!ownerName.trim()) next.ownerName = copy.form.errors.ownerRequired;
    if (!isValidIndianMobile(phone)) next.phone = copy.form.errors.phoneInvalid;
    if (!area.trim()) next.area = copy.form.errors.areaRequired;
    if (!landmark.trim()) next.landmark = copy.form.errors.landmarkRequired;
    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) {
      next.pincode = copy.form.errors.pincodeInvalid;
    }
    if (!openingHours.trim()) next.openingHours = copy.form.errors.hoursRequired;
    if (description.trim().length < 10) {
      next.description = copy.form.errors.descriptionRequired;
    }
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setSubmitting(true);
    try {
      const services = servicesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const created = await bazaarTrustRepo.createListing({
        name,
        ownerName,
        category,
        phone,
        area,
        landmark,
        pincode: pincode.trim() || '517001',
        openingHours,
        services: services.length > 0 ? services : [copy.categories[category]],
        description,
        photoDataUrl,
      });
      onCreated(created);
      setSubmitted(true);
    } catch {
      setErrors({ form: copy.form.errors.saveFailed });
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setName('');
    setOwnerName('');
    setPhone('');
    setLandmark('');
    setServicesText('');
    setDescription('');
    setPhotoDataUrl(undefined);
    setErrors({});
    setSubmitted(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const inputBase =
    'w-full rounded-xl border border-stone-300 dark:border-emerald-700 bg-white dark:bg-[#042F2E] px-3.5 py-2.5 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-emerald-200/45 focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B] focus:ring-2 focus:ring-[#065F46]/15 min-h-[44px]';

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bazaar-add-title"
    >
      <div
        dir={copy.dir}
        className="w-full max-w-xl max-h-[92vh] flex flex-col bg-[#FAF8F5] dark:bg-[#064E3B] rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-amber-400/30 shadow-xl overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-4 bg-white dark:bg-[#042F2E] border-b border-stone-200 dark:border-emerald-800 shrink-0">
          <div className="min-w-0">
            <h2
              id="bazaar-add-title"
              className="font-display text-xl sm:text-2xl font-semibold text-stone-900 dark:text-white leading-tight"
            >
              {copy.form.title}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-emerald-100/80 mt-1">
              {copy.form.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.detail.close}
            className="w-11 h-11 rounded-xl text-stone-500 hover:text-stone-900 dark:text-emerald-200 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-emerald-900 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="p-6 sm:p-8 text-center space-y-4 overflow-y-auto">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-900/80 text-[#065F46] dark:text-emerald-200 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
              {copy.form.successTitle}
            </h3>
            <p className="text-sm text-stone-600 dark:text-emerald-100/85 max-w-md mx-auto leading-relaxed">
              {copy.form.successBody}
            </p>
            <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetForm}
                className="px-5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-700 bg-white dark:bg-[#042F2E] text-stone-800 dark:text-white text-sm font-semibold hover:bg-stone-50 min-h-[44px] cursor-pointer"
              >
                {copy.form.addAnother}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-sm font-semibold min-h-[44px] cursor-pointer"
              >
                {copy.form.done}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col min-h-0 flex-1">
            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
              {errors.form && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs font-medium px-3.5 py-2.5"
                >
                  {errors.form}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                    {copy.form.businessName} *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors((p) => ({ ...p, name: '' }));
                    }}
                    placeholder={copy.form.businessNamePlaceholder}
                    aria-invalid={Boolean(errors.name)}
                    maxLength={80}
                    className={inputBase}
                  />
                  {errors.name && (
                    <p role="alert" className="text-xs text-red-700 dark:text-red-300 mt-1">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                    {copy.form.ownerName} *
                  </label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => {
                      setOwnerName(e.target.value);
                      if (errors.ownerName) setErrors((p) => ({ ...p, ownerName: '' }));
                    }}
                    placeholder={copy.form.ownerNamePlaceholder}
                    aria-invalid={Boolean(errors.ownerName)}
                    maxLength={60}
                    className={inputBase}
                  />
                  {errors.ownerName && (
                    <p role="alert" className="text-xs text-red-700 dark:text-red-300 mt-1">
                      {errors.ownerName}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                    {copy.form.category} *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as BazaarCategoryId)}
                    className={inputBase}
                  >
                    {BAZAAR_CATEGORY_ORDER.map((catId) => (
                      <option key={catId} value={catId}>
                        {copy.categories[catId]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                    {copy.form.phone} *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (errors.phone) setErrors((p) => ({ ...p, phone: '' }));
                    }}
                    placeholder={copy.form.phonePlaceholder}
                    aria-invalid={Boolean(errors.phone)}
                    maxLength={15}
                    className={`${inputBase} tabular-nums`}
                  />
                  <p className="text-[11px] text-stone-500 dark:text-emerald-200/70 mt-1">
                    {copy.form.phoneHint}
                  </p>
                  {errors.phone && (
                    <p role="alert" className="text-xs text-red-700 dark:text-red-300 mt-1">
                      {errors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                    {copy.form.area} *
                  </label>
                  <select
                    value={area}
                    onChange={(e) => handleAreaChange(e.target.value)}
                    className={inputBase}
                  >
                    {BAZAAR_AREAS.map((a) => (
                      <option key={a.id} value={a.name}>
                        {copy.areas[a.name] || `${a.name} (${a.pincode})`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                    {copy.form.pincode}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={pincode}
                    onChange={(e) => {
                      setPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (errors.pincode) setErrors((p) => ({ ...p, pincode: '' }));
                    }}
                    placeholder={copy.form.pincodePlaceholder}
                    className={`${inputBase} tabular-nums`}
                  />
                  {errors.pincode && (
                    <p role="alert" className="text-xs text-red-700 dark:text-red-300 mt-1">
                      {errors.pincode}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                  {copy.form.landmark} *
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => {
                    setLandmark(e.target.value);
                    if (errors.landmark) setErrors((p) => ({ ...p, landmark: '' }));
                  }}
                  placeholder={copy.form.landmarkPlaceholder}
                  aria-invalid={Boolean(errors.landmark)}
                  maxLength={120}
                  className={inputBase}
                />
                {errors.landmark && (
                  <p role="alert" className="text-xs text-red-700 dark:text-red-300 mt-1">
                    {errors.landmark}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                  {copy.form.openingHours} *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={openingHours}
                  onChange={(e) => {
                    setOpeningHours(e.target.value);
                    if (errors.openingHours) setErrors((p) => ({ ...p, openingHours: '' }));
                  }}
                  placeholder={copy.form.openingHoursPlaceholder}
                  aria-invalid={Boolean(errors.openingHours)}
                  maxLength={60}
                  className={inputBase}
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {HOURS_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setOpeningHours(preset)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        openingHours === preset
                          ? 'bg-[#065F46] text-white border-[#065F46]'
                          : 'bg-white dark:bg-[#042F2E] text-stone-600 dark:text-emerald-100 border-stone-200 dark:border-emerald-700 hover:border-[#065F46]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                {errors.openingHours && (
                  <p role="alert" className="text-xs text-red-700 dark:text-red-300 mt-1">
                    {errors.openingHours}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                  {copy.form.services}
                </label>
                <input
                  type="text"
                  value={servicesText}
                  onChange={(e) => setServicesText(e.target.value)}
                  placeholder={copy.form.servicesPlaceholder}
                  maxLength={160}
                  className={inputBase}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                  {copy.form.description} *
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (errors.description) setErrors((p) => ({ ...p, description: '' }));
                  }}
                  placeholder={copy.form.descriptionPlaceholder}
                  aria-invalid={Boolean(errors.description)}
                  maxLength={320}
                  className={`${inputBase} min-h-[88px] resize-y`}
                />
                {errors.description && (
                  <p role="alert" className="text-xs text-red-700 dark:text-red-300 mt-1">
                    {errors.description}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-emerald-100 mb-1.5">
                  {copy.form.photoLabel}
                </label>
                {photoDataUrl ? (
                  <div className="flex items-center gap-4">
                    <img
                      src={photoDataUrl}
                      alt="Uploaded shop preview"
                      className="w-24 h-18 rounded-xl object-cover border border-stone-200 dark:border-emerald-700"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoDataUrl(undefined);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="text-xs font-semibold text-red-700 dark:text-red-300 hover:underline min-h-[40px] cursor-pointer"
                    >
                      {copy.form.removePhoto}
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-stone-300 dark:border-emerald-600 bg-white dark:bg-[#042F2E] hover:border-[#065F46] dark:hover:border-amber-400 cursor-pointer min-h-[52px]">
                    <ImagePlus className="w-5 h-5 text-[#065F46] dark:text-amber-300 shrink-0" />
                    <span className="text-xs text-stone-600 dark:text-emerald-100/85">
                      {copy.form.photoHint}
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handlePhotoSelect(e)}
                      className="sr-only"
                    />
                  </label>
                )}
                {errors.photo && (
                  <p role="alert" className="text-xs text-red-700 dark:text-red-300 mt-1">
                    {errors.photo}
                  </p>
                )}
              </div>

              <p className="text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-500/30 rounded-xl px-3.5 py-2.5">
                {copy.form.sponsorInterestNote}
              </p>
            </div>

            <div className="px-5 sm:px-6 py-4 bg-white dark:bg-[#042F2E] border-t border-stone-200 dark:border-emerald-800 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-stone-700 dark:text-emerald-100 hover:bg-stone-100 dark:hover:bg-emerald-900 min-h-[44px] cursor-pointer"
              >
                {copy.form.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-sm font-semibold min-h-[44px] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? copy.form.submitting : copy.form.submit}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Listing Detail & Community Reviews Modal                                  */
/* -------------------------------------------------------------------------- */

interface ListingDetailModalProps {
  listing: BazaarListing;
  distanceKm: number;
  usingGps: boolean;
  copy: BazaarCopy;
  onClose: () => void;
  onListingUpdated: (listing: BazaarListing) => void;
}

export const ListingDetailModal: React.FC<ListingDetailModalProps> = ({
  listing,
  distanceKm,
  usingGps,
  copy,
  onClose,
  onListingUpdated,
}) => {
  const [reviews, setReviews] = useState<BazaarReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingReviews(true);
    void bazaarTrustRepo.listReviews(listing.id).then((items) => {
      if (active) {
        setReviews(items);
        setLoadingReviews(false);
      }
    });
    return () => {
      active = false;
    };
  }, [listing.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');
    if (!authorName.trim()) {
      setReviewError(copy.detail.nameError);
      return;
    }
    if (rating < 1 || rating > 5) {
      setReviewError(copy.detail.ratingError);
      return;
    }
    if (comment.trim().length < 3) {
      setReviewError(copy.detail.commentError);
      return;
    }
    setPosting(true);
    try {
      const result = await bazaarTrustRepo.addReview({
        listingId: listing.id,
        authorName,
        rating,
        comment,
      });
      setReviews((prev) => [result.review, ...prev]);
      if (result.listing) onListingUpdated(result.listing);
      setAuthorName('');
      setRating(5);
      setComment('');
      setReviewSuccess(copy.detail.reviewSuccess);
    } finally {
      setPosting(false);
    }
  };

  const openState = getListingOpenState(listing);
  const categoryLabel = copy.categories[listing.category];
  const waHref = buildWhatsAppHref(listing.phone, copy.whatsappMessage(listing.name));
  const telHref = buildTelHref(listing.phone);
  const mapsHref = buildGoogleMapsHref(listing);

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bazaar-detail-title"
    >
      <div
        dir={copy.dir}
        className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-[#FAF8F5] dark:bg-[#064E3B] rounded-t-3xl sm:rounded-3xl border border-stone-200 dark:border-amber-400/30 shadow-xl overflow-hidden"
      >
        <div className="relative shrink-0">
          <BazaarListingMedia
            listing={listing}
            categoryLabel={categoryLabel}
            className="aspect-[16/9] max-h-56"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.detail.close}
            className="absolute top-3 end-3 w-11 h-11 rounded-full bg-stone-950/65 hover:bg-stone-950/85 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          <div className="space-y-1.5">
            {listing.featured && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <Award className="w-3.5 h-3.5" />
                {copy.featuredBadge}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-600 dark:text-emerald-100/80">
              <span>{categoryLabel}</span>
              {listing.verified && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#065F46] dark:text-emerald-300">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    {copy.verifiedLabel}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {formatDistanceKm(distanceKm)}{' '}
                {usingGps ? copy.awaySuffix : copy.fromTownCenter}
              </span>
            </div>
            <h2
              id="bazaar-detail-title"
              className="font-display text-2xl sm:text-3xl font-semibold text-stone-900 dark:text-white leading-tight"
            >
              {listing.name}
            </h2>
            <p className="text-xs text-stone-600 dark:text-emerald-100/80">
              {copy.ownerLabel}: <span className="font-medium text-stone-800 dark:text-white">{listing.ownerName}</span>
            </p>
          </div>

          {/* 3 Direct Action Buttons */}
          <div className="grid grid-cols-3 gap-2.5">
            <a
              href={telHref}
              className="min-h-[46px] rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold px-3 flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span className="truncate">{copy.callNow}</span>
            </a>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] rounded-xl bg-white dark:bg-[#042F2E] hover:bg-emerald-50 dark:hover:bg-emerald-950 text-[#065F46] dark:text-emerald-200 border border-[#065F46]/30 dark:border-emerald-600 text-xs sm:text-sm font-semibold px-3 flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">{copy.whatsappBook}</span>
            </a>
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] rounded-xl bg-white dark:bg-[#042F2E] hover:bg-stone-100 dark:hover:bg-emerald-950 text-stone-800 dark:text-white border border-stone-300 dark:border-emerald-700 text-xs sm:text-sm font-semibold px-3 flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Navigation className="w-4 h-4 shrink-0" />
              <span className="truncate">{copy.directions}</span>
            </a>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-stone-200 dark:border-emerald-800 text-sm text-stone-700 dark:text-emerald-100">
            <p className="leading-relaxed">{listing.description}</p>
            <div className="flex items-start gap-2 text-xs sm:text-sm pt-1">
              <MapPin className="w-4 h-4 text-[#065F46] dark:text-amber-300 shrink-0 mt-0.5" />
              <span>
                {listing.landmark}, {listing.area} — {listing.pincode}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <Clock className="w-4 h-4 text-[#065F46] dark:text-amber-300 shrink-0" />
              <span dir="ltr">{listing.openingHours}</span>
              {openState !== 'unknown' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold ${
                      openState === 'open'
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-stone-500 dark:text-emerald-200/65'
                    }`}
                  >
                    {openState === 'open' ? copy.openNow : copy.closedNow}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-stone-600 dark:text-emerald-100/80">
              <span className="font-semibold text-stone-800 dark:text-white">
                {copy.servicesLabel}:
              </span>{' '}
              {listing.services.join(' · ')}
            </p>
            <p className="text-xs text-stone-600 dark:text-emerald-100/80 tabular-nums" dir="ltr">
              {formatDisplayPhone(listing.phone)}
            </p>
          </div>

          {/* Community Reviews */}
          <div className="pt-5 border-t border-stone-200 dark:border-emerald-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-white">
                {copy.detail.reviewsHeading}
              </h3>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 dark:text-amber-200 tabular-nums">
                <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                {listing.reviewCount > 0
                  ? `${listing.rating.toFixed(1)} · ${copy.reviewsCount(listing.reviewCount)}`
                  : copy.noReviewsYet}
              </span>
            </div>

            {loadingReviews ? (
              <p className="text-xs text-stone-500 dark:text-emerald-200/75">
                {copy.loadingListings}
              </p>
            ) : reviews.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-emerald-200/75">
                {copy.noReviewsYet} — {copy.detail.writeReview}.
              </p>
            ) : (
              <ul className="divide-y divide-stone-200 dark:divide-emerald-800">
                {reviews.map((rev) => (
                  <li key={rev.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-stone-900 dark:text-white">
                        {rev.authorName}
                      </span>
                      <span className="inline-flex items-center gap-1 text-stone-600 dark:text-amber-200 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        {rev.rating.toFixed(1)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-stone-700 dark:text-emerald-100/90 leading-relaxed">
                      {rev.comment}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            {/* Add Review Form */}
            <form
              onSubmit={(e) => void handlePostReview(e)}
              className="pt-4 border-t border-stone-200 dark:border-emerald-800 space-y-3"
              noValidate
            >
              <p className="text-sm font-semibold text-stone-900 dark:text-white">
                {copy.detail.writeReview}
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex-1 min-w-[160px]">
                  <label className="sr-only">{copy.detail.yourName}</label>
                  <input
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder={copy.detail.yourNamePlaceholder}
                    maxLength={50}
                    className="w-full rounded-xl border border-stone-300 dark:border-emerald-700 bg-white dark:bg-[#042F2E] px-3 py-2 text-sm text-stone-900 dark:text-white min-h-[42px] focus:outline-none focus:border-[#065F46]"
                  />
                </div>
                <div className="flex items-center gap-1" role="group" aria-label={copy.detail.yourRating}>
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setRating(starVal)}
                      aria-label={`${starVal} / 5`}
                      className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-amber-50 dark:hover:bg-emerald-900 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          starVal <= rating
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-stone-300 dark:text-emerald-700'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={copy.detail.yourCommentPlaceholder}
                maxLength={280}
                className="w-full rounded-xl border border-stone-300 dark:border-emerald-700 bg-white dark:bg-[#042F2E] px-3 py-2 text-sm text-stone-900 dark:text-white focus:outline-none focus:border-[#065F46] resize-y"
              />
              {reviewError && (
                <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                  {reviewError}
                </p>
              )}
              {reviewSuccess && (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {reviewSuccess}
                </p>
              )}
              <button
                type="submit"
                disabled={posting}
                className="px-5 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold min-h-[44px] disabled:opacity-60 cursor-pointer"
              >
                {posting ? copy.detail.posting : copy.detail.postReview}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Admin PIN Modal (First-time Setup, Unlock, or Change PIN)                 */
/* -------------------------------------------------------------------------- */

interface AdminPinModalProps {
  mode: 'setup' | 'unlock' | 'change';
  existingHash: string | null;
  copy: BazaarCopy;
  onSuccess: (newHash?: string) => void;
  onResetPin: () => void;
  onClose: () => void;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  mode,
  existingHash,
  copy,
  onSuccess,
  onResetPin,
  onClose,
}) => {
  const [digits, setDigits] = useState('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const isCreating = mode === 'setup' || mode === 'change';
  const title =
    mode === 'setup'
      ? copy.admin.pinSetupTitle
      : mode === 'change'
        ? copy.admin.pinChangeTitle
        : copy.admin.pinUnlockTitle;
  const subtitle =
    isCreating && firstPin
      ? copy.admin.pinConfirmPrompt
      : mode === 'setup'
        ? copy.admin.pinSetupSubtitle
        : mode === 'change'
          ? copy.admin.pinChangeSubtitle
          : copy.admin.pinUnlockSubtitle;

  const handleDigit = async (num: string) => {
    if (busy || digits.length >= 4) return;
    const next = digits + num;
    setDigits(next);
    setError('');
    if (next.length < 4) return;

    setBusy(true);
    try {
      if (isCreating) {
        if (!firstPin) {
          setFirstPin(next);
          setDigits('');
          return;
        }
        if (firstPin !== next) {
          setError(copy.admin.pinMismatch);
          setFirstPin(null);
          setDigits('');
          return;
        }
        const hashed = await hashPin(next, BAZAAR_PIN_SALT);
        await bazaarTrustRepo.setAdminPinHash(hashed);
        setDigits('');
        onSuccess(hashed);
        return;
      }

      if (!existingHash) {
        setError(copy.admin.pinWrong);
        setDigits('');
        return;
      }
      const ok = await verifyPin(next, BAZAAR_PIN_SALT, existingHash);
      if (ok) {
        setDigits('');
        onSuccess();
      } else {
        setError(copy.admin.pinWrong);
        setDigits('');
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        void handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        setDigits((p) => p.slice(0, -1));
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bazaar-pin-title"
    >
      <div
        dir={copy.dir}
        className="w-full max-w-sm bg-white dark:bg-[#064E3B] rounded-3xl border border-stone-200 dark:border-amber-400/30 p-6 sm:p-7 shadow-xl relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.detail.close}
          className="absolute top-3.5 end-3.5 w-11 h-11 rounded-xl text-stone-400 hover:text-stone-800 dark:hover:text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-amber-300 mx-auto mb-3 flex items-center justify-center">
            {isCreating ? <KeyRound className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
          </div>
          <h2
            id="bazaar-pin-title"
            className="font-display text-2xl font-semibold text-stone-900 dark:text-white"
          >
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-emerald-100/80 mt-1">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center justify-center gap-4 mb-4">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`w-3.5 h-3.5 rounded-full transition-transform ${
                idx < digits.length
                  ? 'bg-[#065F46] dark:bg-amber-400 scale-110'
                  : 'bg-stone-200 dark:bg-[#042F2E]'
              }`}
            />
          ))}
        </div>

        {error ? (
          <p
            role="alert"
            className="text-center text-xs font-medium text-red-700 dark:text-red-200 bg-red-50 dark:bg-red-950/50 rounded-xl py-2 px-3 mb-4"
          >
            {error}
          </p>
        ) : (
          <div className="h-7 mb-2" />
        )}

        <div className="grid grid-cols-3 gap-2.5" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button
              key={n}
              type="button"
              disabled={busy}
              onClick={() => void handleDigit(n)}
              className="h-13 rounded-2xl bg-stone-50 dark:bg-[#042F2E] hover:bg-emerald-50 dark:hover:bg-emerald-900 border border-stone-200 dark:border-emerald-700 text-lg font-semibold font-mono tabular-nums text-stone-900 dark:text-white active:scale-[0.97] transition-transform cursor-pointer"
            >
              {n}
            </button>
          ))}
          <div />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDigit('0')}
            className="h-13 rounded-2xl bg-stone-50 dark:bg-[#042F2E] hover:bg-emerald-50 dark:hover:bg-emerald-900 border border-stone-200 dark:border-emerald-700 text-lg font-semibold font-mono tabular-nums text-stone-900 dark:text-white active:scale-[0.97] transition-transform cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            disabled={busy || digits.length === 0}
            onClick={() => setDigits((p) => p.slice(0, -1))}
            aria-label="Backspace"
            className="h-13 rounded-2xl bg-stone-50 dark:bg-[#042F2E] hover:bg-stone-100 dark:hover:bg-emerald-900 border border-stone-200 dark:border-emerald-700 text-stone-700 dark:text-emerald-100 flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 text-center space-y-2">
          <p className="text-[11px] text-stone-500 dark:text-emerald-200/70">
            {copy.admin.pinHintNote}
          </p>
          {mode === 'unlock' && (
            <div>
              {confirmReset ? (
                <div className="inline-flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onResetPin();
                    }}
                    className="font-semibold text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                  >
                    {copy.admin.pinResetConfirm}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="text-stone-500 dark:text-emerald-200 hover:underline cursor-pointer"
                  >
                    {copy.admin.cancelDelete}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-xs font-medium text-stone-500 dark:text-emerald-200/80 hover:text-[#065F46] dark:hover:text-amber-300 hover:underline cursor-pointer"
                >
                  {copy.admin.pinResetLink}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Admin Approval Panel (Inline View)                                        */
/* -------------------------------------------------------------------------- */

interface BazaarAdminPanelProps {
  listings: BazaarListing[];
  copy: BazaarCopy;
  onUpdate: (
    id: string,
    patch: Partial<Pick<BazaarListing, 'status' | 'verified' | 'featured'>>
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onChangePin: () => void;
  onLock: () => void;
}

export const BazaarAdminPanel: React.FC<BazaarAdminPanelProps> = ({
  listings,
  copy,
  onUpdate,
  onDelete,
  onChangePin,
  onLock,
}) => {
  const [queueTab, setQueueTab] = useState<'pending' | 'approved' | 'rejected' | 'all'>(
    listings.some((l) => l.status === 'pending') ? 'pending' : 'all'
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = {
    total: listings.length,
    pending: listings.filter((l) => l.status === 'pending').length,
    approved: listings.filter((l) => l.status === 'approved').length,
    rejected: listings.filter((l) => l.status === 'rejected').length,
    featured: listings.filter((l) => l.featured && l.status === 'approved').length,
  };

  const filtered = listings.filter((l) =>
    queueTab === 'all' ? true : l.status === queueTab
  );

  const handleAction = async (
    id: string,
    patch: Partial<Pick<BazaarListing, 'status' | 'verified' | 'featured'>>
  ) => {
    setBusyId(id);
    try {
      await onUpdate(id, patch);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = async () => {
    const snapshot = await bazaarTrustRepo.exportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khidmat-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const statusLabel = (s: BazaarListingStatus) =>
    s === 'approved'
      ? copy.admin.statusApproved
      : s === 'pending'
        ? copy.admin.statusPending
        : copy.admin.statusRejected;

  return (
    <section
      aria-label={copy.admin.title}
      className="space-y-6 bg-white dark:bg-[#064E3B] rounded-3xl border border-stone-200 dark:border-amber-400/30 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
            {copy.admin.title}
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-emerald-100/80 mt-1 max-w-2xl">
            {copy.admin.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-700 text-xs font-semibold text-stone-700 dark:text-emerald-100 hover:bg-stone-50 dark:hover:bg-[#042F2E] min-h-[40px] whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {copy.admin.exportJson}
          </button>
          <button
            type="button"
            onClick={onChangePin}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-700 text-xs font-semibold text-stone-700 dark:text-emerald-100 hover:bg-stone-50 dark:hover:bg-[#042F2E] min-h-[40px] whitespace-nowrap cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {copy.admin.changePin}
          </button>
          <button
            type="button"
            onClick={onLock}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 dark:bg-[#042F2E] text-white text-xs font-semibold hover:bg-stone-800 min-h-[40px] whitespace-nowrap cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            {copy.admin.lock}
          </button>
        </div>
      </div>

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-stone-100 dark:border-emerald-800">
        {[
          { label: copy.admin.statTotal, value: counts.total },
          { label: copy.admin.statPending, value: counts.pending, accent: counts.pending > 0 },
          { label: copy.admin.statApproved, value: counts.approved },
          { label: copy.admin.statFeatured, value: counts.featured },
        ].map((stat) => (
          <div
            key={stat.label}
            className="py-2 px-3 rounded-xl bg-[#FAF8F5] dark:bg-[#042F2E]"
          >
            <p className="text-xs text-stone-600 dark:text-emerald-200/80">{stat.label}</p>
            <p
              className={`font-display text-2xl font-semibold tabular-nums mt-0.5 ${
                stat.accent
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-stone-900 dark:text-white'
              }`}
            >
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Queue Filter Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-emerald-800">
        {(
          [
            { id: 'pending', label: `${copy.admin.tabPending} (${counts.pending})` },
            { id: 'approved', label: `${copy.admin.tabApproved} (${counts.approved})` },
            { id: 'rejected', label: `${copy.admin.tabRejected} (${counts.rejected})` },
            { id: 'all', label: `${copy.admin.tabAll} (${counts.total})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setQueueTab(tab.id)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold tabular-nums whitespace-nowrap min-h-[38px] transition-colors cursor-pointer ${
              queueTab === tab.id
                ? 'bg-[#065F46] dark:bg-amber-400 text-white dark:text-stone-950'
                : 'text-stone-600 dark:text-emerald-100 hover:text-stone-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Listings Queue */}
      {filtered.length === 0 ? (
        <p className="text-sm text-stone-500 dark:text-emerald-200/75 py-8 text-center">
          {copy.admin.emptyQueue}
        </p>
      ) : (
        <ul className="divide-y divide-stone-200 dark:divide-emerald-800">
          {filtered.map((item) => {
            const isBusy = busyId === item.id;
            return (
              <li
                key={item.id}
                className="py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span
                      className={`font-semibold ${
                        item.status === 'approved'
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : item.status === 'pending'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-red-700 dark:text-red-300'
                      }`}
                    >
                      {statusLabel(item.status)}
                    </span>
                    <span aria-hidden="true" className="text-stone-400">·</span>
                    <span className="text-stone-600 dark:text-emerald-100/80">
                      {copy.categories[item.category]}
                    </span>
                    {item.featured && (
                      <>
                        <span aria-hidden="true" className="text-stone-400">·</span>
                        <span className="font-semibold text-amber-800 dark:text-amber-300">
                          {copy.featuredBadge}
                        </span>
                      </>
                    )}
                    {item.verified && (
                      <>
                        <span aria-hidden="true" className="text-stone-400">·</span>
                        <span className="text-[#065F46] dark:text-emerald-300 font-medium">
                          {copy.verifiedLabel}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-base font-semibold text-stone-900 dark:text-white truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-stone-600 dark:text-emerald-100/80">
                    {item.ownerName} · <span dir="ltr" className="tabular-nums">{formatDisplayPhone(item.phone)}</span> · {item.area}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {item.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleAction(item.id, { status: 'approved', verified: true })
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-xs font-semibold min-h-[40px] whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {copy.admin.approve}
                    </button>
                  )}
                  {item.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handleAction(item.id, { status: 'rejected', featured: false })
                      }
                      className="px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-700 text-stone-700 dark:text-emerald-100 hover:bg-stone-50 dark:hover:bg-[#042F2E] text-xs font-semibold min-h-[40px] whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      {copy.admin.reject}
                    </button>
                  )}
                  {item.status === 'approved' && (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleAction(item.id, { featured: !item.featured })
                        }
                        className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold min-h-[40px] whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                          item.featured
                            ? 'bg-amber-50 dark:bg-amber-500/20 border-amber-300 dark:border-amber-400 text-amber-900 dark:text-amber-200'
                            : 'border-stone-300 dark:border-emerald-700 text-stone-700 dark:text-emerald-100 hover:bg-amber-50/50'
                        }`}
                      >
                        <Award className="w-3.5 h-3.5" />
                        {item.featured ? copy.admin.unfeature : copy.admin.feature}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleAction(item.id, { verified: !item.verified })
                        }
                        className="px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-700 text-stone-700 dark:text-emerald-100 hover:bg-stone-50 dark:hover:bg-[#042F2E] text-xs font-semibold min-h-[40px] whitespace-nowrap cursor-pointer disabled:opacity-50"
                      >
                        {item.verified ? copy.admin.unverify : copy.admin.verify}
                      </button>
                    </>
                  )}
                  {confirmDeleteId === item.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(item.id)}
                        className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold min-h-[40px] whitespace-nowrap cursor-pointer"
                      >
                        {copy.admin.confirmDelete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-emerald-200 min-h-[40px] cursor-pointer"
                      >
                        {copy.admin.cancelDelete}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`${copy.admin.delete} ${item.name}`}
                      className="w-10 h-10 rounded-xl text-stone-500 hover:text-red-700 dark:text-emerald-200/80 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Owner 1-Week Launch Checklist */}
      <details className="pt-4 border-t border-stone-200 dark:border-emerald-800 group">
        <summary className="text-sm font-semibold text-[#065F46] dark:text-amber-300 cursor-pointer list-none flex items-center justify-between py-1">
          <span>{copy.admin.launchTitle}</span>
          <span className="text-xs text-stone-500 dark:text-emerald-200 group-open:hidden">
            +
          </span>
          <span className="text-xs text-stone-500 dark:text-emerald-200 hidden group-open:inline">
            −
          </span>
        </summary>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          {copy.admin.launchSteps.map((step) => (
            <div key={step.title} className="space-y-1">
              <p className="text-xs font-semibold text-stone-900 dark:text-white">
                {step.title}
              </p>
              <p className="text-xs text-stone-600 dark:text-emerald-100/80 leading-relaxed">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
};
