import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Compass, Clock, X, MapPin, Navigation } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { calculatePrayerTimes, calculateQiblaBearing, getNextPrayer } from '../utils/prayerTimes';
import { t } from '../utils/translations';
import { cn } from '../lib/utils';

interface PrayerQiblaModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function PrayerQiblaModal({ isOpen, onClose }: PrayerQiblaModalProps) {
  const { userLocation, customOrigin, language } = useAppStore();
  const effectiveLocation = customOrigin || userLocation;

  const [now, setNow] = useState(() => new Date());
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [compassActive, setCompassActive] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(interval);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as any).webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !isNaN(webkitHeading)) {
        setDeviceHeading(webkitHeading);
        setCompassActive(true);
      } else if (typeof event.alpha === 'number' && !isNaN(event.alpha)) {
        setDeviceHeading((360 - event.alpha) % 360);
        setCompassActive(true);
      }
    };

    window.addEventListener('deviceorientationabsolute' as any, handleOrientation, true);
    window.addEventListener('deviceorientation', handleOrientation, true);

    return () => {
      window.removeEventListener('deviceorientationabsolute' as any, handleOrientation, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, [isOpen]);

  const lat = effectiveLocation?.latitude ?? 33.5731;
  const lng = effectiveLocation?.longitude ?? -7.5898;

  const prayerTimes = useMemo(
    () => calculatePrayerTimes(now, lat, lng),
    [now.toDateString(), lat, lng]
  );

  const nextPrayer = useMemo(() => getNextPrayer(prayerTimes, now), [prayerTimes, now]);
  const qiblaBearing = useMemo(() => calculateQiblaBearing(lat, lng), [lat, lng]);

  const formatTime = (date: Date) =>
    date.toLocaleTimeString(language === 'ar' ? 'ar-MA' : language === 'fr' ? 'fr-FR' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

  const formatCountdown = (ms: number) => {
    const totalMinutes = Math.max(0, Math.floor(ms / 60000));
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  const relativeQiblaAngle =
    deviceHeading !== null ? (qiblaBearing - deviceHeading + 360) % 360 : qiblaBearing;

  const prayersList = [
    { key: 'Fajr' as const, time: prayerTimes.fajr },
    { key: 'Sunrise' as const, time: prayerTimes.sunrise },
    { key: 'Dhuhr' as const, time: prayerTimes.dhuhr },
    { key: 'Asr' as const, time: prayerTimes.asr },
    { key: 'Maghrib' as const, time: prayerTimes.maghrib },
    { key: 'Isha' as const, time: prayerTimes.isha },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[2500] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 260 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-gray-100 dark:border-gray-800 overflow-hidden pb-safe max-h-[88vh] flex flex-col"
            dir={language === 'ar' ? 'rtl' : 'ltr'}
          >
            {/* Drag Handle on mobile */}
            <div className="w-full flex justify-center pt-3 pb-1 sm:hidden">
              <div className="w-10 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full" />
            </div>

            {/* Header */}
            <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Compass size={22} />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">
                    {t('Prayer Times & Qibla', language)}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 tabular-nums">
                    <MapPin size={11} />
                    {lat.toFixed(3)}, {lng.toFixed(3)}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                aria-label={t('Close', language)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* Next Prayer Summary */}
              <div className="rounded-2xl bg-emerald-600 dark:bg-emerald-700 text-white p-5 flex items-center justify-between shadow-lg shadow-emerald-600/20">
                <div>
                  <span className="text-xs font-medium text-emerald-100 flex items-center gap-1.5">
                    <Clock size={14} />
                    {t('Next Prayer', language)}
                  </span>
                  <div className="text-2xl font-extrabold mt-1">
                    {t(nextPrayer.name, language)}
                  </div>
                  <div className="text-sm text-emerald-100 mt-0.5 tabular-nums">
                    {formatTime(nextPrayer.time)}
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-xs text-emerald-100">{t('In', language)}</div>
                  <div className="text-2xl font-mono font-bold tabular-nums">
                    {formatCountdown(nextPrayer.remainingMs)}
                  </div>
                </div>
              </div>

              {/* Qibla Compass Card */}
              <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40 p-5 flex items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                    {t('Qibla Direction', language)}
                  </h3>
                  <div className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {Math.round(qiblaBearing)}°
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed max-w-[180px]">
                    {compassActive
                      ? t('Live compass active. Align the arrow toward Kaaba.', language)
                      : t('Bearing clockwise from true North toward Makkah.', language)}
                  </p>
                </div>

                {/* Compass Dial */}
                <div className="relative w-28 h-28 shrink-0 rounded-full border-2 border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 flex items-center justify-center shadow-inner">
                  <span className="absolute top-1.5 text-[10px] font-bold text-gray-400">N</span>
                  <span className="absolute bottom-1.5 text-[10px] font-bold text-gray-400">S</span>
                  <span className="absolute right-2 text-[10px] font-bold text-gray-400">E</span>
                  <span className="absolute left-2 text-[10px] font-bold text-gray-400">W</span>

                  <div
                    className="transition-transform duration-200 ease-out flex items-center justify-center"
                    style={{ transform: `rotate(${relativeQiblaAngle}deg)` }}
                  >
                    <Navigation
                      size={34}
                      className="text-emerald-600 dark:text-emerald-400 fill-emerald-500/20"
                    />
                  </div>
                </div>
              </div>

              {/* Today's Schedule */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider px-1">
                  {t("Today's Schedule", language)}
                </h3>
                <div className="rounded-2xl border border-gray-200 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800 overflow-hidden bg-white dark:bg-gray-900">
                  {prayersList.map((item) => {
                    const isNext = nextPrayer.name === item.key;
                    return (
                      <div
                        key={item.key}
                        className={cn(
                          'flex items-center justify-between px-4 py-3.5 transition-colors',
                          isNext && 'bg-emerald-50/70 dark:bg-emerald-900/20'
                        )}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              'text-sm font-semibold',
                              isNext
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-gray-800 dark:text-gray-200'
                            )}
                          >
                            {t(item.key, language)}
                          </span>
                          {isNext && (
                            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              · {t('Next', language)}
                            </span>
                          )}
                        </div>
                        <span
                          className={cn(
                            'text-sm font-mono font-bold tabular-nums',
                            isNext
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-gray-700 dark:text-gray-300'
                          )}
                        >
                          {formatTime(item.time)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
