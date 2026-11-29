import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Building2,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { addSafePlace, deleteSafePlace } from '../lib/familyService';
import { formatReadableError, parseApiJson } from '../lib/imageUtils';
import type { FamilyDoc, SafePlace, SafePlaceCategory } from '../lib/types';
import type { ParentCopy } from '../lib/i18n';

interface ParentLocationMapProps {
  family: FamilyDoc;
  actorUid: string;
  safePlaces: SafePlace[];
  mapsApiKey: string;
  copy: ParentCopy;
}

const CATEGORY_COLORS: Record<
  SafePlaceCategory,
  { bg: string; border: string; label: string }
> = {
  school: { bg: '#2563EB', border: '#1E3A8A', label: 'School' },
  tuition: { bg: '#D97706', border: '#78350F', label: 'Tuition' },
  masjid: { bg: '#059669', border: '#064E3B', label: 'Masjid' },
};

const StudentMarkerWithInfo: React.FC<{
  lat: number;
  lng: number;
  studentName: string;
  isSos: boolean;
  updatedAt: string;
}> = ({ lat, lng, studentName, isSos, updatedAt }) => {
  const [open, setOpen] = useState(true);
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat, lng }}
        onClick={() => setOpen(true)}
        title={`${studentName} — ${isSos ? 'SOS Alert Location' : 'Last Check-In'}`}
      >
        <Pin
          background={isSos ? '#DC2626' : '#065F46'}
          borderColor={isSos ? '#7F1D1D' : '#022C22'}
          glyphColor="#FFFFFF"
          scale={1.35}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={240}
          onCloseClick={() => setOpen(false)}
        >
          <div className="p-1 text-slate-900">
            <p className="text-xs font-semibold">
              {studentName || 'Student'} ·{' '}
              {isSos ? 'SOS RED ALERT' : 'Safe Check-In'}
            </p>
            <p className="font-mono text-[11px] text-slate-600 mt-1 tabular-nums">
              {lat.toFixed(5)}, {lng.toFixed(5)}
            </p>
            {updatedAt && (
              <p className="text-[11px] text-slate-500 mt-0.5">
                {new Date(updatedAt).toLocaleString()}
              </p>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const SafePlaceMarker: React.FC<{ place: SafePlace }> = ({ place }) => {
  const [open, setOpen] = useState(false);
  const [markerRef, marker] = useAdvancedMarkerRef();
  const style = CATEGORY_COLORS[place.category] || CATEGORY_COLORS.school;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.lat, lng: place.lng }}
        onClick={() => setOpen(true)}
        title={`${place.name} (${style.label})`}
      >
        <Pin
          background={style.bg}
          borderColor={style.border}
          glyphColor="#FFFFFF"
          scale={1.05}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={220}
          onCloseClick={() => setOpen(false)}
        >
          <div className="p-1 text-slate-900">
            <p className="text-xs font-semibold">{place.name}</p>
            <p className="text-[11px] text-slate-600">
              {style.label} Safe Zone ({place.radiusMeters}m radius)
            </p>
            {place.address && (
              <p className="text-[11px] text-slate-500 mt-0.5">{place.address}</p>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const MapCameraUpdater: React.FC<{
  lat: number;
  lng: number;
  hasCoords: boolean;
  updatedAt: string;
}> = ({ lat, lng, hasCoords, updatedAt }) => {
  const map = useMap();
  const prevKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!map || !hasCoords) return;
    const key = `${lat.toFixed(5)},${lng.toFixed(5)},${updatedAt}`;
    if (prevKeyRef.current !== null && prevKeyRef.current !== key) {
      map.panTo({ lat, lng });
    }
    prevKeyRef.current = key;
  }, [map, lat, lng, hasCoords, updatedAt]);

  return null;
};

export const ParentLocationMap: React.FC<ParentLocationMapProps> = ({
  family,
  actorUid,
  safePlaces,
  mapsApiKey,
  copy,
}) => {
  const hasCoords =
    family.lastLocationLat !== 0 || family.lastLocationLng !== 0;
  const isSos =
    family.safetyStatus === 'RED_ALERT' || family.lastLocationSource === 'sos';

  const center = hasCoords
    ? { lat: family.lastLocationLat, lng: family.lastLocationLng }
    : { lat: 17.385, lng: 78.4867 };

  const directionsHref = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
        `${family.lastLocationLat},${family.lastLocationLng}`
      )}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        family.studentCity || 'Hyderabad'
      )}`;

  const cleanPhone = (family.studentPhone || '').replace(/[^\d+]/g, '');

  // Safe-Arrival Place Creator State
  const [placeName, setPlaceName] = useState('');
  const [placeCategory, setPlaceCategory] = useState<SafePlaceCategory>('school');
  const [placeAddress, setPlaceAddress] = useState('');
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [savingPlace, setSavingPlace] = useState(false);

  // Google Maps Grounding (gemini-4-hydrogen + googleMaps tool) Nearby Places Finder
  const [groundingCategory, setGroundingCategory] =
    useState<SafePlaceCategory>('masjid');
  const [groundingQuery, setGroundingQuery] = useState('');
  const [searchingMaps, setSearchingMaps] = useState(false);
  const [groundingResult, setGroundingResult] = useState<{
    summaryMarkdown: string;
    places: Array<{
      title: string;
      uri: string;
      reviewLinks: Array<{ title: string; uri: string }>;
    }>;
  } | null>(null);
  const [groundingError, setGroundingError] = useState('');

  const handleSaveSafePlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!placeName.trim()) return;
    const coords = pickedCoords || center;
    setSavingPlace(true);
    try {
      await addSafePlace(family, actorUid, {
        name: placeName.trim(),
        category: placeCategory,
        address: placeAddress.trim() || family.studentCity || 'Saved Pin',
        lat: coords.lat,
        lng: coords.lng,
        radiusMeters: 250,
      });
      setPlaceName('');
      setPlaceAddress('');
      setPickedCoords(null);
    } catch (err) {
      setGroundingError(
        formatReadableError(err, 'Could not save Safe-Arrival zone.')
      );
    } finally {
      setSavingPlace(false);
    }
  };

  const handleSearchNearbyGrounded = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSearchingMaps(true);
    setGroundingError('');
    try {
      const res = await fetch('/api/maps/nearby-places', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: groundingQuery.trim(),
          category: groundingCategory,
          city: family.studentCity || 'Hyderabad',
          lat: hasCoords ? family.lastLocationLat : undefined,
          lng: hasCoords ? family.lastLocationLng : undefined,
        }),
      });
      const data = await parseApiJson<{
        summaryMarkdown?: string;
        places?: Array<{
          title: string;
          uri: string;
          reviewLinks: Array<{ title: string; uri: string }>;
        }>;
      }>(res, 'Could not search nearby places.');
      setGroundingResult({
        summaryMarkdown: data.summaryMarkdown || '',
        places: data.places || [],
      });
    } catch (err) {
      setGroundingError(
        formatReadableError(err, 'Unable to fetch Google Maps data.')
      );
    } finally {
      setSearchingMaps(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 overflow-hidden shadow-sm transition-colors">
        {/* Header Metadata */}
        <div className="p-6 border-b border-stone-100 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              {isSos ? (
                <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400">
                  <AlertTriangle className="w-4 h-4" />
                  LIVE SOS COORDINATES
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#065F46] dark:text-[#F59E0B]">
                  <MapPin className="w-4 h-4" />
                  {hasCoords ? 'LATEST GPS CHECK-IN' : 'AWAITING FIRST CHECK-IN'}
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-1">
              {family.studentName || 'Student'}’s Live Location &amp; Safe-Arrival Zones
            </h2>
            <p className="text-xs text-slate-500 dark:text-emerald-200/80 mt-1 font-mono tabular-nums">
              {hasCoords
                ? `${family.lastLocationLat.toFixed(5)}, ${family.lastLocationLng.toFixed(5)} · Updated ${
                    family.lastLocationUpdatedAt
                      ? new Date(family.lastLocationUpdatedAt).toLocaleTimeString()
                      : 'just now'
                  }`
                : `City on profile: ${family.studentCity || 'Not set yet'} — Tap anywhere on the map to pin School, Tuition, or Masjid`}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={directionsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-sm font-semibold transition-colors min-h-[46px] whitespace-nowrap"
            >
              <Navigation className="w-4 h-4" />
              {copy.getDirections}
            </a>

            {cleanPhone ? (
              <a
                href={`tel:${cleanPhone}`}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-sm font-semibold transition-colors min-h-[46px] whitespace-nowrap"
              >
                <Phone className="w-4 h-4" />
                {copy.callStudent}
              </a>
            ) : (
              <span className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-stone-100 dark:bg-[#042F2E] border border-transparent dark:border-[#F59E0B]/20 text-slate-500 dark:text-emerald-200/80 text-xs font-medium min-h-[46px]">
                <Phone className="w-4 h-4" />
                Add Student Phone to Call
              </span>
            )}
          </div>
        </div>

        {/* Interactive Google Map Container (explicit height per CF2) */}
        <div className="w-full h-[380px] sm:h-[440px] bg-stone-100 dark:bg-[#042F2E] relative">
          {mapsApiKey ? (
            <APIProvider apiKey={mapsApiKey} libraries={['marker']}>
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultZoom={hasCoords ? 15 : 12}
                defaultCenter={center}
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                onClick={(ev) => {
                  const ll = ev.detail.latLng;
                  if (ll) {
                    setPickedCoords({ lat: ll.lat, lng: ll.lng });
                  }
                }}
                className="w-full h-full"
              >
                <MapCameraUpdater
                  lat={family.lastLocationLat}
                  lng={family.lastLocationLng}
                  hasCoords={hasCoords}
                  updatedAt={family.lastLocationUpdatedAt}
                />

                {hasCoords && (
                  <StudentMarkerWithInfo
                    lat={family.lastLocationLat}
                    lng={family.lastLocationLng}
                    studentName={family.studentName || 'Student'}
                    isSos={isSos}
                    updatedAt={family.lastLocationUpdatedAt}
                  />
                )}

                {safePlaces.map((place) => (
                  <SafePlaceMarker key={place.id} place={place} />
                ))}

                {pickedCoords && (
                  <AdvancedMarker
                    position={pickedCoords}
                    title="New Safe-Arrival Pin"
                  >
                    <Pin
                      background="#D97706"
                      borderColor="#78350F"
                      glyphColor="#FFFFFF"
                      scale={1.15}
                    />
                  </AdvancedMarker>
                )}
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-slate-600 dark:text-emerald-100">
              <MapPin className="w-10 h-10 text-[#065F46] dark:text-[#F59E0B] mb-3" />
              <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Google Maps API Key Pending
              </p>
              <p className="text-xs text-slate-500 dark:text-emerald-200/80 mt-1 max-w-sm">
                You can still open turn-by-turn navigation using the Get
                Directions button above once GPS coordinates are shared.
              </p>
            </div>
          )}
        </div>

        <div className="px-6 py-3 bg-stone-50 dark:bg-[#042F2E] border-t border-stone-100 dark:border-emerald-800 text-[11px] text-slate-500 dark:text-emerald-200/80 flex flex-wrap items-center justify-between gap-2">
          <span>
            Tap anywhere on the map to drop a School, Tuition, or Masjid Safe-Arrival pin.
          </span>
          <span>
            Google Maps features subject to{' '}
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-slate-800 dark:hover:text-white"
            >
              Google Maps Terms
            </a>
            .
          </span>
        </div>
      </div>

      {/* Bottom 2-Column Panel: Save Safe-Arrival Zones + Google Maps Grounding Nearby Finder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Saved Safe-Arrival Zones (School, Tuition, Masjid) */}
        <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-4 transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#065F46] dark:text-[#F59E0B]">
                Safe-Arrival Geofence Coordinates
              </p>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Saved School, Tuition &amp; Masjid Zones
              </h3>
            </div>
            <Building2 className="w-5 h-5 text-[#065F46] dark:text-[#F59E0B] shrink-0" />
          </div>

          <form onSubmit={handleSaveSafePlace} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                maxLength={100}
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                placeholder="Place name (e.g. Masjid-e-Noor)"
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
              />
              <select
                value={placeCategory}
                onChange={(e) =>
                  setPlaceCategory(e.target.value as SafePlaceCategory)
                }
                className="px-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 text-xs bg-white dark:bg-[#042F2E] text-slate-900 dark:text-[#F8FAFC]"
              >
                <option value="school">School</option>
                <option value="tuition">Tuition</option>
                <option value="masjid">Masjid</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-slate-500 dark:text-emerald-200/80 tabular-nums">
                Pin:{' '}
                {(pickedCoords || center).lat.toFixed(4)},{' '}
                {(pickedCoords || center).lng.toFixed(4)}
                {pickedCoords ? ' (Selected on map)' : ' (Current map center)'}
              </span>
              <button
                type="submit"
                disabled={savingPlace || !placeName.trim()}
                className="px-4 py-2 rounded-xl bg-[#065F46] dark:bg-[#042F2E] hover:bg-emerald-900 text-white border border-transparent dark:border-[#F59E0B]/30 text-xs font-semibold inline-flex items-center gap-1.5 min-h-[38px] disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {savingPlace ? 'Saving...' : 'Save Safe Zone'}
              </button>
            </div>
          </form>

          <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-emerald-800">
            {safePlaces.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-emerald-200/80">
                No saved zones yet. Tap a spot on the map and save your child’s School, Tuition, or Masjid for automatic arrival pings.
              </p>
            ) : (
              safePlaces.map((p) => {
                const badge = CATEGORY_COLORS[p.category];
                return (
                  <div
                    key={p.id}
                    className="p-3 rounded-2xl bg-stone-50 dark:bg-[#042F2E]/75 border border-stone-200 dark:border-emerald-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: badge.bg }}
                        />
                        <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                          {p.name}
                        </p>
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-emerald-200/80 uppercase">
                          {badge.label}
                        </span>
                      </div>
                      <p className="font-mono text-[10px] text-slate-500 dark:text-emerald-200/70 mt-0.5 tabular-nums">
                        {p.lat.toFixed(4)}, {p.lng.toFixed(4)} · {p.radiusMeters}m arrival radius
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${p.name}`}
                      onClick={() => void deleteSafePlace(family.familyCode, p.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Nearby Masjids, Schools & Tuition Centers via Google Maps Grounding */}
        <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-4 transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                Google Maps Grounding · Live Place Verification
              </p>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Find Nearby Masjids, Schools &amp; Tuition
              </h3>
            </div>
            <Search className="w-5 h-5 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
          </div>

          <form onSubmit={handleSearchNearbyGrounded} className="space-y-2.5">
            <div className="flex gap-1.5">
              {(['masjid', 'school', 'tuition'] as SafePlaceCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGroundingCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors ${
                    groundingCategory === cat
                      ? 'bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950'
                      : 'bg-stone-100 dark:bg-[#042F2E] text-slate-700 dark:text-emerald-100 hover:bg-stone-200 dark:hover:bg-[#042F2E]/80'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={groundingQuery}
                onChange={(e) => setGroundingQuery(e.target.value)}
                placeholder={`Optional area or name in ${family.studentCity || 'Hyderabad'}...`}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
              />
              <button
                type="submit"
                disabled={searchingMaps}
                className="px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold whitespace-nowrap min-h-[40px] disabled:opacity-60"
              >
                {searchingMaps ? 'Searching...' : 'Find on Maps'}
              </button>
            </div>
          </form>

          {groundingError && (
            <p className="text-xs text-red-700 bg-red-50 rounded-xl px-3 py-2">
              {groundingError}
            </p>
          )}

          {groundingResult && (
            <div className="space-y-3 pt-2 border-t border-stone-100 dark:border-emerald-800">
              {groundingResult.summaryMarkdown && (
                <div className="prose prose-xs dark:prose-invert max-w-none text-xs text-slate-700 dark:text-emerald-100 max-h-40 overflow-y-auto pr-1">
                  <ReactMarkdown>{groundingResult.summaryMarkdown}</ReactMarkdown>
                </div>
              )}

              {groundingResult.places.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#065F46] dark:text-[#F59E0B]">
                    Verified Google Maps Links:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {groundingResult.places.map((pl, idx) => (
                      <div key={idx} className="inline-flex items-center gap-1.5">
                        <a
                          href={pl.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-[#042F2E] hover:bg-emerald-100 dark:hover:bg-[#065F46] border border-emerald-200 dark:border-[#F59E0B]/30 text-xs font-semibold text-[#065F46] dark:text-[#F8FAFC]"
                        >
                          <MapPin className="w-3.5 h-3.5 dark:text-[#F59E0B]" />
                          {pl.title}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {pl.reviewLinks.slice(0, 1).map((rev, rIdx) => (
                          <a
                            key={rIdx}
                            href={rev.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] text-slate-500 dark:text-emerald-200/80 hover:underline"
                          >
                            Reviews
                          </a>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
