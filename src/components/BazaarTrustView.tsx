import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  Clock,
  Crosshair,
  LayoutGrid,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Star,
  Store,
  X,
} from 'lucide-react';
import { BAZAAR_COPY, BAZAAR_LANGUAGE_OPTIONS } from '../data/bazaarTrustI18n';
import {
  BAZAAR_AREAS,
  BAZAAR_CATEGORY_ORDER,
  DEFAULT_TOWN_COORDS,
} from '../data/bazaarTrustSeed';
import {
  bazaarTrustRepo,
  buildGoogleMapsHref,
  buildTelHref,
  buildWhatsAppHref,
  calculateDistanceKm,
  formatDistanceKm,
  getListingOpenState,
  getSavedBazaarLanguage,
  saveBazaarLanguage,
} from '../lib/bazaarTrustRepo';
import type {
  BazaarCategoryId,
  BazaarLanguage,
  BazaarListing,
} from '../lib/bazaarTrustTypes';
import { ThemeToggleButton } from '../lib/theme';
import {
  AddShopModal,
  AdminPinModal,
  BazaarAdminPanel,
  ListingDetailModal,
} from './BazaarTrustModals';
import { BAZAAR_CATEGORY_ICONS, BazaarListingMedia } from './BazaarTrustShared';
import { PWAInstallButton } from './PWAInstallControls';

interface BazaarTrustViewProps {
  embedded?: boolean;
  initialLanguage?: BazaarLanguage;
  onLanguageChange?: (lang: BazaarLanguage) => void;
  onBack?: () => void;
}

export const BazaarTrustView: React.FC<BazaarTrustViewProps> = ({
  embedded = false,
  initialLanguage,
  onLanguageChange,
  onBack,
}) => {
  const [lang, setLang] = useState<BazaarLanguage>(() =>
    initialLanguage ?? getSavedBazaarLanguage('en')
  );
  const [listings, setListings] = useState<BazaarListing[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<BazaarCategoryId | 'all'>('all');
  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');
  const [shareNotice, setShareNotice] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [activeListingId, setActiveListingId] = useState<string | null>(null);

  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminPinHash, setAdminPinHash] = useState<string | null>(null);
  const [pinModalMode, setPinModalMode] = useState<'setup' | 'unlock' | 'change' | null>(
    null
  );

  useEffect(() => {
    if (initialLanguage && initialLanguage !== lang) {
      setLang(initialLanguage);
    }
  }, [initialLanguage, lang]);

  const copy = BAZAAR_COPY[lang] || BAZAAR_COPY.en;

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const [items, storedHash] = await Promise.all([
        bazaarTrustRepo.listListings(),
        bazaarTrustRepo.getAdminPinHash(),
      ]);
      setListings(items);
      setAdminPinHash(storedHash);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const handleSelectLanguage = (nextLang: BazaarLanguage) => {
    setLang(nextLang);
    saveBazaarLanguage(nextLang);
    if (onLanguageChange) onLanguageChange(nextLang);
  };

  const handleUseMyLocation = () => {
    if (userCoords) {
      setUserCoords(null);
      setLocationNotice('');
      return;
    }
    if (!navigator.geolocation) {
      setLocationNotice(copy.locationUnsupported);
      return;
    }
    setLocating(true);
    setLocationNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocating(false);
      },
      () => {
        setLocationNotice(copy.locationDenied);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 }
    );
  };

  const handleShareDirectory = async () => {
    const shareUrl = `${window.location.origin}/?view=bazaartrust`;
    const shareText = `${copy.shareMessage} ${shareUrl}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
        setShareNotice(copy.linkCopied);
        window.setTimeout(() => setShareNotice(''), 2600);
        return;
      }
    } catch {
      // Fall through silently
    }
    setShareNotice(shareUrl);
    window.setTimeout(() => setShareNotice(''), 4000);
  };

  const handleOpenAdmin = () => {
    if (adminUnlocked) {
      setAdminUnlocked(false);
      return;
    }
    setPinModalMode(adminPinHash ? 'unlock' : 'setup');
  };

  const handleResetPin = async () => {
    await bazaarTrustRepo.clearAdminPinHash();
    setAdminPinHash(null);
    setPinModalMode('setup');
  };

  const handleAdminUpdate = async (
    id: string,
    patch: Partial<Pick<BazaarListing, 'status' | 'verified' | 'featured'>>
  ) => {
    const updated = await bazaarTrustRepo.updateListing(id, patch);
    if (updated) {
      setListings((prev) => prev.map((item) => (item.id === id ? updated : item)));
    }
  };

  const handleAdminDelete = async (id: string) => {
    const removed = await bazaarTrustRepo.deleteListing(id);
    if (removed) {
      setListings((prev) => prev.filter((item) => item.id !== id));
      if (activeListingId === id) setActiveListingId(null);
    }
  };

  const handleListingCreated = (created: BazaarListing) => {
    setListings((prev) => [created, ...prev]);
  };

  const handleListingUpdated = (updated: BazaarListing) => {
    setListings((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const resetFilters = () => {
    setQuery('');
    setSelectedCategory('all');
    setSelectedArea('all');
    setFeaturedOnly(false);
  };

  const pendingCount = useMemo(
    () => listings.filter((l) => l.status === 'pending').length,
    [listings]
  );

  const refCoords = userCoords || DEFAULT_TOWN_COORDS;

  const visibleListings = useMemo(() => {
    const q = query.trim().toLowerCase();
    const approved = listings.filter((item) => item.status === 'approved');

    const filtered = approved.filter((item) => {
      if (featuredOnly && !item.featured) return false;
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (selectedArea !== 'all' && item.area !== selectedArea) return false;
      if (!q) return true;
      const localizedCat = (copy.categories[item.category] || '').toLowerCase();
      const haystack = [
        item.name,
        item.ownerName,
        item.category,
        localizedCat,
        item.area,
        item.landmark,
        item.pincode,
        item.description,
        ...(item.services || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    const withDistance = filtered.map((item) => ({
      item,
      distanceKm: calculateDistanceKm(
        refCoords.lat,
        refCoords.lng,
        item.lat,
        item.lng
      ),
    }));

    withDistance.sort((a, b) => {
      // Featured Local Partners stay pinned to top of results
      if (a.item.featured !== b.item.featured) {
        return a.item.featured ? -1 : 1;
      }
      if (userCoords) {
        return a.distanceKm - b.distanceKm;
      }
      // Keep photo-backed curated listings balanced near the top, then higher rating
      const aHasPhoto = Boolean(a.item.photoKey || a.item.photoDataUrl);
      const bHasPhoto = Boolean(b.item.photoKey || b.item.photoDataUrl);
      if (aHasPhoto !== bHasPhoto) return aHasPhoto ? -1 : 1;
      if (b.item.rating !== a.item.rating) return b.item.rating - a.item.rating;
      return a.distanceKm - b.distanceKm;
    });

    return withDistance;
  }, [
    copy.categories,
    featuredOnly,
    listings,
    query,
    refCoords.lat,
    refCoords.lng,
    selectedArea,
    selectedCategory,
    userCoords,
  ]);

  const activeListing = useMemo(
    () => listings.find((l) => l.id === activeListingId) || null,
    [activeListingId, listings]
  );

  const shareWhatsAppHref = `https://wa.me/?text=${encodeURIComponent(
    `${copy.shareMessage} ${window.location.origin}/?view=bazaartrust`
  )}`;

  const hasActiveFilters =
    Boolean(query.trim()) ||
    selectedCategory !== 'all' ||
    selectedArea !== 'all' ||
    featuredOnly;

  return (
    <div
      dir={copy.dir}
      className={
        embedded
          ? 'w-full min-w-0 overflow-x-hidden space-y-6'
          : 'min-h-screen w-full overflow-x-hidden bg-[#FAF8F5] dark:bg-[#042F2E] text-stone-900 dark:text-[#F8FAFC]'
      }
    >
      {/* Standalone Compact 3-Zone Top Bar (56px mobile — under 15% sticky cap) */}
      {!embedded && (
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white border-b border-[#D97706]/80">
          <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8">
            {/* Zone 1: Brand */}
            <div className="flex items-center gap-2 shrink-0 min-w-0">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label={copy.backToHikmora}
                  className="w-10 h-10 -ms-2 rounded-xl text-emerald-100 hover:text-white hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <ArrowLeft className={`w-5 h-5 ${copy.dir === 'rtl' ? 'rotate-180' : ''}`} />
                </button>
              )}
              <span className="font-display text-xl font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
                {copy.brand}
              </span>
            </div>

            {/* Zone 2: Clean single-line text nav links (desktop) */}
            <nav
              aria-label="BazaarTrust navigation"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-emerald-100"
            >
              <button
                type="button"
                onClick={() => {
                  setAdminUnlocked(false);
                  setFeaturedOnly(false);
                }}
                className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !adminUnlocked && !featuredOnly ? 'text-white underline underline-offset-4 decoration-amber-300' : ''
                }`}
              >
                {copy.navDirectory}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminUnlocked(false);
                  setFeaturedOnly(true);
                }}
                className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !adminUnlocked && featuredOnly ? 'text-white underline underline-offset-4 decoration-amber-300' : ''
                }`}
              >
                {copy.navFeatured}
              </button>
              <button
                type="button"
                onClick={handleOpenAdmin}
                className={`hover:text-white transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                  adminUnlocked ? 'text-amber-300 underline underline-offset-4' : ''
                }`}
              >
                {copy.navAdmin}
                {pendingCount > 0 ? ` (${pendingCount})` : ''}
              </button>
              <a
                href={shareWhatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                {copy.shareDirectory}
              </a>
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="shrink-0 min-w-0">
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 h-10 max-w-[160px] sm:max-w-none rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="truncate">{copy.addShopCta}</span>
              </button>
            </div>
          </div>
        </header>
      )}

      <main
        className={
          embedded
            ? 'space-y-6'
            : 'max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-14 space-y-6'
        }
      >
        {/* Non-sticky Language & Utility Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!embedded ? (
            <div
              dir="ltr"
              role="group"
              aria-label="Language"
              className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-800 max-w-full overflow-x-auto"
            >
              {BAZAAR_LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleSelectLanguage(opt.code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 min-h-[36px] transition-colors cursor-pointer ${
                    lang === opt.code
                      ? 'bg-[#065F46] dark:bg-amber-400 text-white dark:text-stone-950'
                      : 'text-stone-600 dark:text-emerald-100 hover:text-stone-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <Store className="w-5 h-5 text-[#065F46] dark:text-amber-300 shrink-0" />
              <span className="font-display text-xl font-semibold text-stone-900 dark:text-white truncate">
                {copy.brand}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {/* Mobile-visible or embedded quick controls */}
            <button
              type="button"
              onClick={handleOpenAdmin}
              className={`${embedded ? 'inline-flex' : 'inline-flex md:hidden'} items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-700 bg-white dark:bg-[#064E3B] text-xs font-semibold text-stone-700 dark:text-emerald-100 min-h-[40px] whitespace-nowrap tabular-nums cursor-pointer`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#065F46] dark:text-amber-300" />
              {copy.navAdmin}
              {pendingCount > 0 ? ` (${pendingCount})` : ''}
            </button>
            <button
              type="button"
              onClick={() => void handleShareDirectory()}
              className={`${embedded ? 'inline-flex' : 'inline-flex md:hidden'} items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-700 bg-white dark:bg-[#064E3B] text-xs font-semibold text-stone-700 dark:text-emerald-100 min-h-[40px] whitespace-nowrap cursor-pointer`}
            >
              <Share2 className="w-3.5 h-3.5" />
              {copy.shareDirectory}
            </button>
            {embedded && (
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold min-h-[40px] whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {copy.addShopCta}
              </button>
            )}
            {!embedded && (
              <>
                <PWAInstallButton variant="surface" />
                <div className="bg-[#065F46] dark:bg-[#064E3B] rounded-xl">
                  <ThemeToggleButton />
                </div>
              </>
            )}
          </div>
        </div>

        {shareNotice && (
          <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700 rounded-xl px-3.5 py-2">
            {shareNotice}
          </p>
        )}

        {/* Admin Mode Console */}
        {adminUnlocked ? (
          <BazaarAdminPanel
            listings={listings}
            copy={copy}
            onUpdate={handleAdminUpdate}
            onDelete={handleAdminDelete}
            onChangePin={() => setPinModalMode('change')}
            onLock={() => setAdminUnlocked(false)}
          />
        ) : (
          <>
            {/* Compact Hero & Instant Search */}
            <section className="space-y-4">
              <div className="max-w-2xl space-y-1.5">
                <p className="text-xs sm:text-sm font-semibold text-[#B45309] dark:text-amber-300">
                  {copy.heroEyebrow}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold tracking-tight text-stone-900 dark:text-white leading-[1.12] [text-wrap:balance]">
                  {copy.heroTitle}
                </h1>
                <p className="text-sm sm:text-base text-stone-600 dark:text-emerald-100/85 leading-relaxed">
                  {copy.heroSubtitle}
                </p>
              </div>

              {/* Search Bar + Area Filter + Use My Location */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
                <div className="lg:col-span-6 relative">
                  <Search className="w-5 h-5 text-stone-400 dark:text-emerald-200/70 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={copy.searchPlaceholder}
                    aria-label={copy.searchPlaceholder}
                    className="w-full h-12 rounded-2xl border border-stone-300 dark:border-emerald-700 bg-white dark:bg-[#064E3B] ps-11 pe-10 text-sm text-stone-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-emerald-200/55 focus:outline-none focus:border-[#065F46] dark:focus:border-amber-400 focus:ring-2 focus:ring-[#065F46]/15"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label={copy.clearSearch}
                      className="absolute top-1/2 -translate-y-1/2 end-1.5 w-9 h-9 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="lg:col-span-3 relative">
                  <MapPin className="w-4 h-4 text-stone-500 dark:text-amber-300 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <select
                    aria-label={copy.areaFilterLabel}
                    value={selectedArea}
                    onChange={(e) => setSelectedArea(e.target.value)}
                    className="w-full h-12 rounded-2xl border border-stone-300 dark:border-emerald-700 bg-white dark:bg-[#064E3B] ps-10 pe-4 text-sm font-medium text-stone-800 dark:text-white focus:outline-none focus:border-[#065F46] dark:focus:border-amber-400 cursor-pointer"
                  >
                    <option value="all">{copy.allAreas}</option>
                    {BAZAAR_AREAS.map((area) => (
                      <option key={area.id} value={area.name}>
                        {copy.areas[area.name] || `${area.name} (${area.pincode})`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    disabled={locating}
                    className={`w-full h-12 rounded-2xl border px-4 text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60 ${
                      userCoords
                        ? 'bg-[#065F46] border-[#065F46] text-white'
                        : 'bg-white dark:bg-[#064E3B] border-stone-300 dark:border-emerald-700 text-stone-800 dark:text-white hover:border-[#065F46] dark:hover:border-amber-400'
                    }`}
                  >
                    {locating ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Crosshair className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {locating
                        ? copy.locating
                        : userCoords
                          ? copy.sortedNearest
                          : copy.useMyLocation}
                    </span>
                  </button>
                </div>
              </div>

              {locationNotice && (
                <p className="text-xs text-amber-900 dark:text-amber-200">
                  {locationNotice}
                </p>
              )}

              {/* Category Discovery Strip (Horizontal scroll on mobile, clean wrap on desktop) */}
              <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto pb-1">
                <div className="flex sm:flex-wrap items-center gap-2 min-w-max sm:min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 min-h-[42px] transition-colors cursor-pointer ${
                      selectedCategory === 'all'
                        ? 'bg-[#065F46] border-[#065F46] text-white'
                        : 'bg-white dark:bg-[#064E3B] border-stone-200 dark:border-emerald-800 text-stone-700 dark:text-emerald-100 hover:border-[#065F46]/50'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4 shrink-0" />
                    <span>{copy.allCategories}</span>
                  </button>
                  {BAZAAR_CATEGORY_ORDER.map((catId) => {
                    const Icon = BAZAAR_CATEGORY_ICONS[catId];
                    const active = selectedCategory === catId;
                    return (
                      <button
                        key={catId}
                        type="button"
                        onClick={() => setSelectedCategory(catId)}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 min-h-[42px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#065F46] border-[#065F46] text-white'
                            : 'bg-white dark:bg-[#064E3B] border-stone-200 dark:border-emerald-800 text-stone-700 dark:text-emerald-100 hover:border-[#065F46]/50'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{copy.categories[catId]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Results Count Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-200/80 dark:border-emerald-800/80 text-xs text-stone-600 dark:text-emerald-100/80">
              <p className="font-medium tabular-nums">
                {featuredOnly
                  ? `${copy.showingFeaturedOnly} · ${copy.resultsCount(visibleListings.length)}`
                  : copy.resultsCount(visibleListings.length)}
              </p>
              <div className="flex items-center gap-3">
                {featuredOnly && (
                  <button
                    type="button"
                    onClick={() => setFeaturedOnly(false)}
                    className="font-semibold text-[#065F46] dark:text-amber-300 hover:underline cursor-pointer"
                  >
                    {copy.showAllListings}
                  </button>
                )}
                {!featuredOnly && (
                  <button
                    type="button"
                    onClick={() => setFeaturedOnly(true)}
                    className="md:hidden font-semibold text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
                  >
                    {copy.navFeatured}
                  </button>
                )}
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="font-semibold text-stone-700 dark:text-emerald-100 hover:underline cursor-pointer"
                  >
                    {copy.resetFilters}
                  </button>
                )}
              </div>
            </div>

            {/* Loading Skeletons */}
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-800 overflow-hidden"
                  >
                    <div className="aspect-[4/3] bg-stone-200/70 dark:bg-[#042F2E]" />
                    <div className="p-5 space-y-3">
                      <div className="h-3 w-28 bg-stone-200/80 dark:bg-emerald-900 rounded" />
                      <div className="h-5 w-4/5 bg-stone-200 dark:bg-emerald-900 rounded" />
                      <div className="h-3 w-3/5 bg-stone-200/70 dark:bg-emerald-900 rounded" />
                      <div className="grid grid-cols-3 gap-2 pt-3">
                        <div className="h-11 bg-stone-200/70 dark:bg-emerald-900 rounded-xl" />
                        <div className="h-11 bg-stone-200/70 dark:bg-emerald-900 rounded-xl" />
                        <div className="h-11 bg-stone-200/70 dark:bg-emerald-900 rounded-xl" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : visibleListings.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-800 px-6 py-14 text-center space-y-3">
                <Search className="w-9 h-9 text-stone-400 dark:text-emerald-200/70 mx-auto" />
                <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-white">
                  {copy.emptyTitle}
                </h2>
                <p className="text-sm text-stone-600 dark:text-emerald-100/80 max-w-md mx-auto">
                  {copy.emptySubtitle}
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-4 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-700 text-sm font-semibold text-stone-800 dark:text-white hover:bg-stone-50 dark:hover:bg-[#042F2E] min-h-[44px] cursor-pointer"
                  >
                    {copy.resetFilters}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(true)}
                    className="px-5 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-sm font-semibold min-h-[44px] cursor-pointer"
                  >
                    {copy.addShopCta}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                {visibleListings.map(({ item, distanceKm }) => {
                  const categoryLabel = copy.categories[item.category];
                  const openState = getListingOpenState(item);
                  const telHref = buildTelHref(item.phone);
                  const waHref = buildWhatsAppHref(
                    item.phone,
                    copy.whatsappMessage(item.name)
                  );
                  const mapsHref = buildGoogleMapsHref(item);

                  return (
                    <article
                      key={item.id}
                      className={`flex flex-col rounded-2xl bg-white dark:bg-[#064E3B] overflow-hidden border transition-colors ${
                        item.featured
                          ? 'border-[#D97706]/55 dark:border-amber-400/55'
                          : 'border-stone-200/90 dark:border-emerald-800 hover:border-[#065F46]/40 dark:hover:border-amber-400/40'
                      }`}
                    >
                      {item.featured && (
                        <div className="flex items-center gap-1.5 px-4 py-1.5 bg-amber-50/95 dark:bg-amber-500/15 border-b border-amber-200/80 dark:border-amber-500/25 text-xs font-semibold text-amber-900 dark:text-amber-200">
                          <Award className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-300" />
                          <span className="truncate">{copy.featuredBadge}</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setActiveListingId(item.id)}
                        className="block w-full text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#065F46] cursor-pointer"
                      >
                        <BazaarListingMedia
                          listing={item}
                          categoryLabel={categoryLabel}
                          className="aspect-[4/3]"
                        />
                      </button>

                      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
                        <div className="space-y-1.5 min-w-0">
                          {/* Quiet unboxed metadata kicker */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-600 dark:text-emerald-100/80">
                            <span className="truncate">{categoryLabel}</span>
                            {item.verified && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-semibold text-[#065F46] dark:text-emerald-300 shrink-0">
                                  <BadgeCheck className="w-3.5 h-3.5" />
                                  {copy.verifiedLabel}
                                </span>
                              </>
                            )}
                          </div>

                          <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-white leading-snug">
                            <button
                              type="button"
                              onClick={() => setActiveListingId(item.id)}
                              className="text-start hover:text-[#065F46] dark:hover:text-amber-300 transition-colors line-clamp-1 cursor-pointer"
                            >
                              {item.name}
                            </button>
                          </h2>

                          {/* Rating, Area & Distance */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-600 dark:text-emerald-100/85 tabular-nums">
                            <button
                              type="button"
                              onClick={() => setActiveListingId(item.id)}
                              className="inline-flex items-center gap-1 font-semibold text-stone-800 dark:text-amber-200 hover:underline cursor-pointer"
                            >
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
                              {item.reviewCount > 0 ? (
                                <span>
                                  {item.rating.toFixed(1)} ({item.reviewCount})
                                </span>
                              ) : (
                                <span>{copy.noReviewsYet}</span>
                              )}
                            </button>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{item.area}</span>
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0">{formatDistanceKm(distanceKm)}</span>
                          </div>

                          {/* Hours & Open State */}
                          <div className="flex items-center gap-1.5 text-xs text-stone-600 dark:text-emerald-100/80 min-w-0">
                            <Clock className="w-3.5 h-3.5 text-stone-400 dark:text-amber-300/80 shrink-0" />
                            <span className="truncate" dir="ltr">
                              {item.openingHours}
                            </span>
                            {openState !== 'unknown' && (
                              <span
                                className={`shrink-0 font-semibold ${
                                  openState === 'open'
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-stone-500 dark:text-emerald-200/60'
                                }`}
                              >
                                · {openState === 'open' ? copy.openNow : copy.closedNow}
                              </span>
                            )}
                          </div>

                          {/* Services Offered (unboxed inline list) */}
                          <p className="text-xs text-stone-600 dark:text-emerald-100/75 line-clamp-1 pt-0.5">
                            {item.services.join(' · ')}
                          </p>
                        </div>

                        {/* 3 Zero-Friction Direct Action Buttons */}
                        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-stone-100 dark:border-emerald-800/80">
                          <a
                            href={telHref}
                            className="min-h-[44px] rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-xs font-semibold px-2 flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{copy.callNow}</span>
                          </a>
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-[#042F2E] dark:hover:bg-emerald-950 text-[#065F46] dark:text-emerald-200 border border-[#065F46]/20 dark:border-emerald-700 text-xs font-semibold px-2 flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{copy.whatsappBook}</span>
                          </a>
                          <a
                            href={mapsHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] rounded-xl bg-stone-50 hover:bg-stone-100 dark:bg-[#042F2E] dark:hover:bg-emerald-950 text-stone-800 dark:text-emerald-100 border border-stone-200 dark:border-emerald-700 text-xs font-semibold px-2 flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                          >
                            <Navigation className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{copy.directions}</span>
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Quiet Sponsorship & Footer Note */}
            <footer className="pt-6 border-t border-stone-200 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-stone-600 dark:text-emerald-100/80">
              <p>{copy.sponsorshipNote}</p>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="self-start sm:self-auto font-semibold text-[#065F46] dark:text-amber-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copy.addShopCta} →
              </button>
            </footer>
          </>
        )}
      </main>

      {/* Modals */}
      {showAddModal && (
        <AddShopModal
          copy={copy}
          onClose={() => setShowAddModal(false)}
          onCreated={handleListingCreated}
        />
      )}

      {activeListing && (
        <ListingDetailModal
          listing={activeListing}
          distanceKm={calculateDistanceKm(
            refCoords.lat,
            refCoords.lng,
            activeListing.lat,
            activeListing.lng
          )}
          usingGps={Boolean(userCoords)}
          copy={copy}
          onClose={() => setActiveListingId(null)}
          onListingUpdated={handleListingUpdated}
        />
      )}

      {pinModalMode && (
        <AdminPinModal
          mode={pinModalMode}
          existingHash={adminPinHash}
          copy={copy}
          onSuccess={(newHash) => {
            if (newHash) setAdminPinHash(newHash);
            setPinModalMode(null);
            setAdminUnlocked(true);
          }}
          onResetPin={() => void handleResetPin()}
          onClose={() => setPinModalMode(null)}
        />
      )}
    </div>
  );
};
