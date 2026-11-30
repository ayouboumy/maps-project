import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Navigation, Heart, Info, MapPin, Clipboard, Check,
  Share2, Compass, Footprints, ExternalLink, Square
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { cn } from '../lib/utils';
import { useState, useMemo, useEffect } from 'react';
import ProfileScreen from '../screens/ProfileScreen';
import MosqueImage from './MosqueImage';
import { t, getLocalizedName } from '../utils/translations';
import { getDistance } from 'geolib';
import {
  copyText,
  hapticImpact,
  openExternalDirections,
  shareLocation,
} from '../utils/native';

export default function BottomSheet() {
  const {
    mosques, selectedMosque, setSelectedMosque, favorites, toggleFavorite,
    language, setRoutingToMosque, userLocation, customOrigin, routeInfo,
    routingToMosque, showToast
  } = useAppStore();

  const [showProfile, setShowProfile] = useState(false);
  const [roadDistance, setRoadDistance] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const effectiveLocation = customOrigin || userLocation;
  const isRoutingToThis = routingToMosque?.id === selectedMosque?.id;

  // Fetch walking road distance when a mosque is selected
  useEffect(() => {
    if (!selectedMosque || !effectiveLocation) {
      setRoadDistance(null);
      return;
    }

    let isMounted = true;
    const fetchDistance = async () => {
      try {
        const baseUrl = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot';
        let response = await fetch(
          `${baseUrl}/${effectiveLocation.longitude},${effectiveLocation.latitude};${selectedMosque.longitude},${selectedMosque.latitude}?overview=false&alternatives=true`
        );

        if (!response.ok) {
          response = await fetch(
            `https://router.project-osrm.org/route/v1/foot/${effectiveLocation.longitude},${effectiveLocation.latitude};${selectedMosque.longitude},${selectedMosque.latitude}?overview=false&alternatives=true`
          );
        }

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const contentType = response.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Received non-JSON response');
        }

        const data = await response.json();
        if (isMounted && data.code === 'Ok' && data.routes && data.routes.length > 0) {
          const bestRoute = data.routes.reduce((prev: any, current: any) =>
            prev.duration < current.duration ? prev : current
          );
          setRoadDistance(bestRoute.distance);
        }
      } catch {
        // Straight-line distance fallback used automatically
      }
    };

    fetchDistance();
    return () => {
      isMounted = false;
    };
  }, [selectedMosque, effectiveLocation?.latitude, effectiveLocation?.longitude]);

  const distance = useMemo(() => {
    if (!effectiveLocation || !selectedMosque) return null;

    if (isRoutingToThis && routeInfo) {
      return (routeInfo.distance / 1000).toFixed(1);
    }

    if (roadDistance !== null) {
      return (roadDistance / 1000).toFixed(1);
    }

    try {
      return (
        getDistance(
          { latitude: effectiveLocation.latitude, longitude: effectiveLocation.longitude },
          { latitude: selectedMosque.latitude, longitude: selectedMosque.longitude }
        ) / 1000
      ).toFixed(1);
    } catch {
      return null;
    }
  }, [effectiveLocation, selectedMosque, isRoutingToThis, routeInfo, roadDistance]);

  const nearbyMosques = useMemo(() => {
    if (!selectedMosque) return [];

    return mosques
      .filter((m) => m.id !== selectedMosque.id)
      .map((m) => {
        let distanceToSelected = Infinity;
        try {
          distanceToSelected = getDistance(
            { latitude: selectedMosque.latitude, longitude: selectedMosque.longitude },
            { latitude: m.latitude, longitude: m.longitude }
          );
        } catch {}
        return {
          ...m,
          distanceToSelected,
        };
      })
      .sort((a, b) => a.distanceToSelected - b.distanceToSelected)
      .slice(0, 3);
  }, [mosques, selectedMosque]);

  if (!selectedMosque) return null;

  const isFavorite = favorites.includes(selectedMosque.id);
  const localizedName = getLocalizedName(selectedMosque, language);

  const displayCode =
    selectedMosque.code ||
    (selectedMosque.extraData &&
      Object.entries(selectedMosque.extraData).find(
        ([k]) => k.toLowerCase().includes('code') || k.includes('رمز')
      )?.[1]);

  const handleCopyPosition = async () => {
    hapticImpact('light');
    const coords = `${selectedMosque.latitude}, ${selectedMosque.longitude}`;
    await copyText(coords);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStartInAppRoute = () => {
    hapticImpact('medium');
    if (isRoutingToThis) {
      setRoutingToMosque(null);
    } else {
      setRoutingToMosque(selectedMosque);
    }
  };

  const handleOpenGoogleMapsRoute = () => {
    hapticImpact('light');
    openExternalDirections(
      selectedMosque.latitude,
      selectedMosque.longitude,
      localizedName,
      effectiveLocation,
      'walking'
    );
  };

  const handleShare = async () => {
    hapticImpact('light');
    try {
      const result = await shareLocation({
        title: localizedName,
        text: `${localizedName} - ${selectedMosque.address}`,
        url: `https://www.google.com/maps/search/?api=1&query=${selectedMosque.latitude},${selectedMosque.longitude}`,
      });
      if (result === 'copied') {
        showToast(t('Copied', language), 'success');
      }
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  return (
    <>
      <AnimatePresence>
        {selectedMosque && !showProfile && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            className="fixed bottom-0 left-0 right-0 z-[1001] bg-white dark:bg-gray-900 rounded-t-3xl shadow-[0_-10px_40px_rgba(0,0,0,0.15)] dark:shadow-[0_-10px_40px_rgba(0,0,0,0.45)] max-w-lg mx-auto pb-safe transition-colors duration-300 border-t border-gray-100 dark:border-gray-800"
          >
            {/* Drag Handle */}
            <div className="w-full flex justify-center pt-3 pb-1">
              <div className="w-12 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full" />
            </div>

            <div className="px-5 pb-6 pt-2 max-h-[78vh] overflow-y-auto scrollbar-hide">
              {/* Header */}
              <div className="flex justify-between items-start mb-3">
                <div className="pr-3 flex flex-col min-w-0">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white leading-tight truncate">
                    {localizedName}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-sm">
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      {t(selectedMosque.type, language)}
                    </span>
                    {displayCode && (
                      <>
                        <span className="text-gray-300 dark:text-gray-700">·</span>
                        <span className="text-xs font-mono font-bold text-gray-600 dark:text-gray-300 tabular-nums">
                          #{displayCode}
                        </span>
                      </>
                    )}
                    {distance && (
                      <>
                        <span className="text-gray-300 dark:text-gray-700">·</span>
                        <span className="text-gray-600 dark:text-gray-400 tabular-nums">
                          {distance} km{' '}
                          {roadDistance !== null || (isRoutingToThis && routeInfo)
                            ? `(${t('Road', language)})`
                            : ''}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedMosque(null)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-gray-100 dark:bg-gray-800 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors shrink-0"
                  aria-label={t('Close', language)}
                >
                  <X size={20} className="text-gray-600 dark:text-gray-400" />
                </button>
              </div>

              {/* Primary Navigation CTAs */}
              <div className="grid grid-cols-2 gap-2.5 mb-3">
                <button
                  onClick={handleStartInAppRoute}
                  className={cn(
                    'flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl font-bold text-sm transition-all active:scale-[0.98] shadow-sm',
                    isRoutingToThis
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  )}
                >
                  {isRoutingToThis ? <Square size={16} /> : <Navigation size={18} />}
                  <span className="truncate">
                    {isRoutingToThis ? t('Exit Route', language) : t('Directions', language)}
                  </span>
                </button>

                <button
                  onClick={handleOpenGoogleMapsRoute}
                  className="flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl font-bold text-sm bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all active:scale-[0.98]"
                >
                  <ExternalLink size={16} />
                  <span className="truncate">{t('Open in Maps', language)}</span>
                </button>
              </div>

              {/* Secondary Quick Actions */}
              <div className="flex items-center gap-2.5 overflow-x-auto pb-3 scrollbar-hide -mx-5 px-5">
                <button
                  onClick={handleCopyPosition}
                  className="flex items-center gap-2 min-h-[40px] px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-semibold hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors shrink-0"
                >
                  {copied ? (
                    <Check size={16} className="text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Clipboard size={16} />
                  )}
                  {t(copied ? 'Copied' : 'Position', language)}
                </button>

                <button
                  onClick={() => {
                    hapticImpact('light');
                    toggleFavorite(selectedMosque.id);
                  }}
                  className={cn(
                    'flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold transition-colors shrink-0 border',
                    isFavorite
                      ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-200 dark:border-red-900'
                      : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800'
                  )}
                >
                  <Heart size={16} className={cn(isFavorite && 'fill-current')} />
                  {t('Save', language)}
                </button>

                <button
                  onClick={handleShare}
                  className="flex items-center gap-2 min-h-[40px] px-4 py-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors shrink-0"
                >
                  <Share2 size={16} />
                  {t('Share', language)}
                </button>
              </div>

              {/* Active Walking Route Summary */}
              {isRoutingToThis && routeInfo && (
                <div className="mb-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-2xl p-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Footprints size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-blue-900 dark:text-blue-100 text-xs">
                        {t('Walking Route', language)}
                      </h4>
                      <p className="text-blue-700 dark:text-blue-300 text-sm font-semibold tabular-nums">
                        {(routeInfo.distance / 1000).toFixed(1)} km ·{' '}
                        {Math.round(routeInfo.duration / 60)} min
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Image & Info Grid */}
              <div className="mt-2 flex gap-4">
                <MosqueImage
                  src={selectedMosque.image}
                  alt={localizedName}
                  className="w-24 h-24 rounded-2xl object-cover shadow-sm shrink-0"
                />
                <div className="flex-1 flex flex-col justify-center gap-2 text-gray-900 dark:text-white min-w-0">
                  <div className="flex items-start gap-2 text-gray-600 dark:text-gray-400 text-sm">
                    <MapPin size={16} className="shrink-0 mt-0.5 text-gray-400 dark:text-gray-500" />
                    <div className="flex flex-col min-w-0">
                      <span className="line-clamp-2 leading-snug font-medium">
                        {t(selectedMosque.address, language)}
                      </span>
                      {selectedMosque.commune && (
                        <span className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          {selectedMosque.commune}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick Highlights */}
                  {(selectedMosque.extraData?.['مساحة القطعة الأرضية'] ||
                    selectedMosque.extraData?.['تاريخ البناء']) && (
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      {selectedMosque.extraData?.['مساحة القطعة الأرضية'] && (
                        <div className="flex flex-col">
                          <span className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">
                            {t('Surface', language)}
                          </span>
                          <span className="text-xs font-bold text-gray-800 dark:text-gray-200 tabular-nums">
                            {selectedMosque.extraData['مساحة القطعة الأرضية']} m²
                          </span>
                        </div>
                      )}
                      {selectedMosque.extraData?.['تاريخ البناء'] && (
                        <div className="flex flex-col">
                          <span className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">
                            {t('Built In', language)}
                          </span>
                          <span className="text-xs font-bold text-gray-800 dark:text-gray-200 tabular-nums">
                            {selectedMosque.extraData['تاريخ البناء']}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Services Preview (clean text separators) */}
                  {selectedMosque.services.length > 0 && (
                    <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium truncate">
                      {selectedMosque.services
                        .slice(0, 3)
                        .map((s) => t(s, language))
                        .join(' · ')}
                      {selectedMosque.services.length > 3 &&
                        ` +${selectedMosque.services.length - 3}`}
                    </div>
                  )}
                </div>
              </div>

              {/* Full Details Button */}
              <button
                onClick={() => setShowProfile(true)}
                className="w-full mt-5 min-h-[46px] flex items-center justify-center gap-2 py-3 bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-200 rounded-xl font-semibold hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors border border-gray-200/70 dark:border-gray-700"
              >
                <Info size={18} />
                {t('View Full Details', language)}
              </button>

              {/* Nearby Mosques */}
              {nearbyMosques.length > 0 && (
                <>
                  <div className="mt-6 flex items-center gap-2 px-1">
                    <Compass size={14} className="text-emerald-600 dark:text-emerald-400" />
                    <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                      {t('Nearby Mosques', language)}
                    </h4>
                  </div>

                  <div className="mt-3 flex gap-3 overflow-x-auto pb-2 scrollbar-hide -mx-5 px-5">
                    {nearbyMosques.map((mosque) => {
                      const mosqueDisplayCode =
                        mosque.code ||
                        (mosque.extraData &&
                          Object.entries(mosque.extraData).find(
                            ([k]) => k.toLowerCase().includes('code') || k.includes('رمز')
                          )?.[1]);
                      const nearbyName = getLocalizedName(mosque, language);

                      return (
                        <button
                          key={mosque.id}
                          onClick={() => setSelectedMosque(mosque)}
                          className="flex flex-col gap-2 p-2.5 rounded-2xl min-w-[144px] max-w-[144px] text-start transition-all border shrink-0 group active:scale-95 bg-gray-50 dark:bg-gray-800 border-gray-200/60 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          <MosqueImage
                            src={mosque.image}
                            alt={nearbyName}
                            className="w-full h-20 rounded-xl object-cover"
                          />
                          <div className="w-full min-w-0">
                            <h5 className="font-semibold text-gray-900 dark:text-white text-xs truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                              {nearbyName}
                            </h5>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate mt-0.5">
                              {mosque.commune}
                              {mosqueDisplayCode ? ` · #${mosqueDisplayCode}` : ''}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showProfile && (
          <ProfileScreen mosque={selectedMosque} onClose={() => setShowProfile(false)} />
        )}
      </AnimatePresence>
    </>
  );
}
