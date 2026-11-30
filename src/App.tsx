import { useEffect, useState } from 'react';
import { useAppStore } from './store/useAppStore';
import BottomNav from './components/BottomNav';
import BottomSheet from './components/BottomSheet';
import SearchScreen from './screens/SearchScreen';
import FavoritesScreen from './screens/FavoritesScreen';
import SettingsScreen from './screens/SettingsScreen';
import EquipmentScreen from './screens/EquipmentScreen';
import AnalysisScreen from './screens/AnalysisScreen';
import PrayerQiblaModal from './components/PrayerQiblaModal';
import {
  LocateFixed, MapPin, Layers, HelpCircle, X, Network,
  Settings2, Palette, Camera, Loader2, Compass, RotateCcw
} from 'lucide-react';
import MapView from './components/MapView';
import { t } from './utils/translations';
import PullToRefresh from './components/PullToRefresh';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from './lib/utils';
import * as htmlToImage from 'html-to-image';
import mosquesData from './data/mosques.json';
import {
  getNativePosition,
  hapticImpact,
  registerAndroidBackHandler,
  saveOrShareMapImage,
  syncNativeStatusBar,
} from './utils/native';

export default function App() {
  const {
    activeTab, setActiveTab, setUserLocation, language, routingToMosque,
    setRoutingToMosque, selectedMosque, setSelectedMosque,
    refreshLocation, mosques, mapStyle, setMapStyle,
    isEquipmentOpen, setIsEquipmentOpen, darkMode, clusterByCommune, setClusterByCommune,
    colorByPrayerType, setColorByPrayerType, mapInstance, isExporting, setIsExporting,
    importMosques, isPickingCustomOrigin, setIsPickingCustomOrigin,
    customOrigin, setCustomOrigin, showNearestToSelected, setShowNearestToSelected,
    toast, showToast, clearToast
  } = useAppStore();

  useEffect(() => {
    if (mosques.length === 0 && mosquesData.length > 0) {
      importMosques(mosquesData);
    }
  }, [mosques.length, importMosques]);

  const [locationError, setLocationError] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [showNearest, setShowNearest] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [isMapToolsOpen, setIsMapToolsOpen] = useState(false);
  const [isPrayerModalOpen, setIsPrayerModalOpen] = useState(false);

  const handleExportMap = async () => {
    if (isExporting) return;
    setIsExporting(true);

    try {
      const element = document.getElementById('map-export-container');
      if (!element) throw new Error('Map container not found');

      if (mapInstance) {
        mapInstance.invalidateSize();
      }

      await new Promise((resolve) => setTimeout(resolve, 1500));

      const dataUrl = await htmlToImage.toPng(element, {
        backgroundColor: darkMode ? '#030712' : '#ffffff',
        pixelRatio: 3,
        skipAutoScale: true,
        cacheBust: true,
        filter: (node: any) => {
          if (node.tagName === 'BUTTON') return false;
          if (
            node.classList &&
            (node.classList.contains('z-[1000]') ||
              node.classList.contains('top-safe-4') ||
              node.classList.contains('leaflet-control-container') ||
              node.classList.contains('z-[5000]'))
          ) {
            return false;
          }
          return true;
        },
        style: {
          borderRadius: '0px',
        },
      });

      const filename = `mosque-analysis-${new Date().toISOString().slice(0, 10)}.png`;
      await saveOrShareMapImage(dataUrl, filename);
      showToast(t('Export Map Image', language), 'success');
    } catch (error) {
      console.error('Error exporting map:', error);
      showToast(
        t('Failed to export map image. Please try again.', language),
        'error'
      );
    } finally {
      setIsExporting(false);
      setIsMapToolsOpen(false);
    }
  };

  const requestLocation = async () => {
    setIsLocating(true);
    setLocationError(null);
    try {
      const pos = await getNativePosition();
      setUserLocation(pos);
      const map = useAppStore.getState().mapInstance;
      if (map) {
        map.flyTo([pos.latitude, pos.longitude], 13);
      }
    } catch (error: any) {
      console.warn('Location access unavailable or denied:', error?.message || error);
      setLocationError(
        error?.message || t('Location access denied or unavailable.', language)
      );
      setTimeout(() => setLocationError(null), 4000);
    } finally {
      setIsLocating(false);
    }
  };

  useEffect(() => {
    requestLocation();
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
    syncNativeStatusBar(darkMode);
  }, [darkMode]);

  // Android Hardware Back Button support
  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (isPrayerModalOpen) {
        setIsPrayerModalOpen(false);
        return true;
      }
      if (isEquipmentOpen) {
        setIsEquipmentOpen(false);
        return true;
      }
      if (selectedMosque) {
        setSelectedMosque(null);
        return true;
      }
      if (routingToMosque) {
        setRoutingToMosque(null);
        return true;
      }
      if (isMapToolsOpen) {
        setIsMapToolsOpen(false);
        return true;
      }
      if (showLegend) {
        setShowLegend(false);
        return true;
      }
      if (activeTab !== 'map') {
        setActiveTab('map');
        return true;
      }
      return false;
    });
  }, [
    isPrayerModalOpen,
    isEquipmentOpen,
    selectedMosque,
    routingToMosque,
    isMapToolsOpen,
    showLegend,
    activeTab,
    setIsEquipmentOpen,
    setSelectedMosque,
    setRoutingToMosque,
    setActiveTab,
  ]);

  return (
    <div
      className={cn(
        'fixed inset-0 font-sans flex justify-center overflow-hidden h-[100dvh] transition-colors duration-300',
        darkMode ? 'bg-gray-950 text-gray-100 dark' : 'bg-gray-100 text-gray-900'
      )}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Full-bleed responsive container */}
      <div
        className={cn(
          'w-full h-full relative overflow-hidden flex flex-col transition-colors duration-300',
          darkMode ? 'bg-gray-900 dark' : 'bg-white'
        )}
      >
        {/* Non-blocking Toast Banner */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -24 }}
              onClick={clearToast}
              className={cn(
                'fixed top-safe-4 left-1/2 -translate-x-1/2 z-[6000] px-4 py-2.5 rounded-2xl shadow-xl text-sm font-semibold flex items-center gap-2 max-w-[90vw] cursor-pointer border',
                toast.type === 'error'
                  ? 'bg-red-600 text-white border-red-500'
                  : toast.type === 'success'
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-gray-900 text-white border-gray-700'
              )}
            >
              <span className="truncate">{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content Area */}
        <div className="flex-1 relative overflow-hidden">
          {/* Exporting Indicator Overlay */}
          <AnimatePresence>
            {isExporting && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-[5000] bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center"
              >
                <div className="relative">
                  <div className="w-16 h-16 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin mb-4" />
                  <Camera className="absolute inset-0 m-auto text-emerald-600" size={24} />
                </div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                  {t('Capturing Map', language)}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 max-w-[220px]">
                  {t('Rendering high-resolution analysis. Please wait...', language)}
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {activeTab === 'map' && (
            <PullToRefresh onRefresh={refreshLocation}>
              <MapView showNearest={showNearest} />

              {/* Custom Origin Picker Banner */}
              <AnimatePresence>
                {isPickingCustomOrigin && (
                  <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="absolute top-safe-4 left-1/2 -translate-x-1/2 z-[1000] bg-blue-600 text-white px-4 py-2 rounded-2xl shadow-lg font-bold flex items-center gap-2 whitespace-nowrap max-w-[90vw]"
                  >
                    <MapPin size={18} />
                    <span className="text-sm truncate">{t('Tap on the map to set location', language)}</span>
                    <button
                      onClick={() => setIsPickingCustomOrigin(false)}
                      className="min-w-[32px] min-h-[32px] flex items-center justify-center hover:bg-white/20 rounded-full transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Active Custom Origin Indicator */}
              <AnimatePresence>
                {customOrigin && !isPickingCustomOrigin && !routingToMosque && (
                  <motion.div
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    className={cn(
                      'absolute top-safe-4 z-[1000] flex items-center gap-2 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border border-blue-200 dark:border-blue-800 px-3 py-2 rounded-2xl shadow-lg',
                      language === 'ar' ? 'right-4' : 'left-4'
                    )}
                  >
                    <MapPin size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
                    <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                      {t('Custom Origin', language)}
                    </span>
                    <button
                      onClick={() => {
                        hapticImpact('light');
                        setCustomOrigin(null);
                      }}
                      className="flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline px-1.5 py-0.5"
                    >
                      <RotateCcw size={12} />
                      <span>{t('Reset GPS', language)}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Floating Location & Tools Buttons */}
              {!routingToMosque && (
                <div
                  className={cn(
                    'absolute top-safe-4 z-[1000] flex flex-col gap-2.5 items-end transition-all',
                    language === 'ar' ? 'left-4' : 'right-4'
                  )}
                >
                  {/* Primary Tools Toggle */}
                  <button
                    onClick={() => {
                      hapticImpact('light');
                      setIsMapToolsOpen(!isMapToolsOpen);
                    }}
                    className={cn(
                      'min-w-[46px] min-h-[46px] p-3 rounded-full shadow-lg border backdrop-blur-md transition-all duration-200 flex items-center justify-center',
                      isMapToolsOpen
                        ? 'bg-emerald-600 text-white border-emerald-500 rotate-90'
                        : 'bg-white/95 dark:bg-gray-900/95 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:text-emerald-600 dark:hover:text-emerald-400'
                    )}
                    title={t('Map Tools', language)}
                    aria-label={t('Map Tools', language)}
                  >
                    {isMapToolsOpen ? <X size={22} /> : <Settings2 size={22} />}
                  </button>

                  {/* Quick Prayer Times & Qibla Button */}
                  {!isMapToolsOpen && (
                    <button
                      onClick={() => {
                        hapticImpact('light');
                        setIsPrayerModalOpen(true);
                      }}
                      className="min-w-[46px] min-h-[46px] p-3 rounded-full shadow-lg border border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-gray-900/95 text-emerald-600 dark:text-emerald-400 backdrop-blur-md transition-transform active:scale-95 flex items-center justify-center"
                      title={t('Prayer Times & Qibla', language)}
                      aria-label={t('Prayer Times & Qibla', language)}
                    >
                      <Compass size={22} />
                    </button>
                  )}

                  {/* Expanded Tools Menu Popover */}
                  <AnimatePresence>
                    {isMapToolsOpen && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: -10 }}
                        style={{ transformOrigin: language === 'ar' ? 'top left' : 'top right' }}
                        className="bg-white/95 dark:bg-gray-900/95 backdrop-blur-lg rounded-2xl shadow-xl border border-gray-100 dark:border-gray-800 p-2 w-60 flex flex-col gap-1 overflow-hidden max-h-[70vh] overflow-y-auto"
                      >
                        <button
                          onClick={() => {
                            requestLocation();
                            setIsMapToolsOpen(false);
                          }}
                          className="flex items-center gap-3 w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 transition-colors text-sm font-semibold active:scale-[0.98]"
                        >
                          <LocateFixed
                            size={18}
                            className={
                              isLocating
                                ? 'animate-spin text-emerald-500'
                                : 'text-gray-400 dark:text-gray-500'
                            }
                          />
                          <span>{t('My Location', language)}</span>
                        </button>

                        <button
                          onClick={() => {
                            setIsPrayerModalOpen(true);
                            setIsMapToolsOpen(false);
                          }}
                          className="flex items-center gap-3 w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 transition-colors text-sm font-semibold active:scale-[0.98]"
                        >
                          <Compass size={18} className="text-emerald-600 dark:text-emerald-400" />
                          <span>{t('Prayer & Qibla', language)}</span>
                        </button>

                        <button
                          onClick={() => {
                            setIsPickingCustomOrigin(true);
                            setIsMapToolsOpen(false);
                          }}
                          className="flex items-center gap-3 w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 transition-colors text-sm font-semibold active:scale-[0.98]"
                        >
                          <MapPin size={18} className="text-gray-400 dark:text-gray-500" />
                          <span>{t('Pick Map Location', language)}</span>
                        </button>

                        <button
                          onClick={() => {
                            setShowNearest(!showNearest);
                            setIsMapToolsOpen(false);
                          }}
                          className={cn(
                            'flex items-center gap-3 w-full min-h-[44px] px-3 py-2 rounded-xl transition-colors text-sm font-semibold active:scale-[0.98]',
                            showNearest
                              ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                              : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200'
                          )}
                        >
                          <MapPin
                            size={18}
                            className={
                              showNearest
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-gray-400 dark:text-gray-500'
                            }
                          />
                          <span>{t('Nearest Mosques', language)}</span>
                        </button>

                        <button
                          onClick={() => {
                            setShowNearestToSelected(!showNearestToSelected);
                            setIsMapToolsOpen(false);
                          }}
                          className={cn(
                            'flex items-center gap-3 w-full min-h-[44px] px-3 py-2 rounded-xl transition-colors text-sm font-semibold active:scale-[0.98]',
                            showNearestToSelected
                              ? 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400'
                              : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200'
                          )}
                        >
                          <Network
                            size={18}
                            className={
                              showNearestToSelected
                                ? 'text-purple-600 dark:text-purple-400'
                                : 'text-gray-400 dark:text-gray-500'
                            }
                          />
                          <span>{t('Show Neighbor Connections', language)}</span>
                        </button>

                        <div className="h-px w-full bg-gray-100 dark:bg-gray-800 my-1" />

                        <button
                          onClick={() => {
                            const nextStyle: Record<string, 'street' | 'satellite' | 'terrain'> = {
                              street: 'satellite',
                              satellite: 'terrain',
                              terrain: 'street',
                            };
                            setMapStyle(nextStyle[mapStyle]);
                          }}
                          className="flex items-center gap-3 w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 transition-colors text-sm font-semibold active:scale-[0.98]"
                        >
                          <Layers size={18} className="text-gray-400 dark:text-gray-500" />
                          <span>
                            {t(
                              mapStyle === 'street'
                                ? 'Switch to Satellite'
                                : mapStyle === 'satellite'
                                ? 'Switch to Terrain'
                                : 'Switch to Street',
                              language
                            )}
                          </span>
                        </button>

                        <button
                          onClick={() => setClusterByCommune(!clusterByCommune)}
                          className={cn(
                            'flex items-center gap-3 w-full min-h-[44px] px-3 py-2 rounded-xl transition-colors text-sm font-semibold active:scale-[0.98]',
                            clusterByCommune
                              ? 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400'
                              : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200'
                          )}
                        >
                          <Network
                            size={18}
                            className={
                              clusterByCommune
                                ? 'text-purple-600 dark:text-purple-400'
                                : 'text-gray-400 dark:text-gray-500'
                            }
                          />
                          <span>{t('Cluster by Commune', language)}</span>
                        </button>

                        <button
                          onClick={() => setColorByPrayerType(!colorByPrayerType)}
                          className={cn(
                            'flex items-center gap-3 w-full min-h-[44px] px-3 py-2 rounded-xl transition-colors text-sm font-semibold active:scale-[0.98]',
                            colorByPrayerType
                              ? 'bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400'
                              : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200'
                          )}
                        >
                          <Palette
                            size={18}
                            className={
                              colorByPrayerType
                                ? 'text-orange-600 dark:text-orange-400'
                                : 'text-gray-400 dark:text-gray-500'
                            }
                          />
                          <span>{t('Color by Prayer Type', language)}</span>
                        </button>

                        <div className="h-px w-full bg-gray-100 dark:bg-gray-800 my-1" />

                        <button
                          onClick={() => {
                            setShowLegend(!showLegend);
                            setIsMapToolsOpen(false);
                          }}
                          className={cn(
                            'flex items-center gap-3 w-full min-h-[44px] px-3 py-2 rounded-xl transition-colors text-sm font-semibold active:scale-[0.98]',
                            showLegend
                              ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                              : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200'
                          )}
                        >
                          <HelpCircle
                            size={18}
                            className={
                              showLegend
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-gray-400 dark:text-gray-500'
                            }
                          />
                          <span>{t('Map Legend', language)}</span>
                        </button>

                        <button
                          onClick={handleExportMap}
                          disabled={isExporting}
                          className="flex items-center gap-3 w-full min-h-[44px] px-3 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-gray-700 dark:text-gray-200 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors text-sm font-semibold disabled:opacity-50 active:scale-[0.98]"
                        >
                          {isExporting ? (
                            <Loader2 size={18} className="animate-spin text-emerald-500" />
                          ) : (
                            <Camera size={18} className="text-gray-400 dark:text-gray-500" />
                          )}
                          <span>{t('Export Map Image', language)}</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Map Legend Overlay */}
              <AnimatePresence>
                {showLegend && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 10 }}
                    className={cn(
                      'absolute bottom-24 z-[1000] bg-white/95 dark:bg-gray-900/95 backdrop-blur-md p-4 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-800 w-64 transition-colors duration-300',
                      language === 'ar' ? 'left-4' : 'right-4'
                    )}
                  >
                    <div className="flex justify-between items-center mb-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                        {t('Map Legend', language)}
                      </h4>
                      <button
                        onClick={() => setShowLegend(false)}
                        className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-4 h-4 bg-blue-500 border-2 border-white dark:border-gray-800 rounded-full shadow-sm" />
                        <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                          {t('User Location', language)}
                        </span>
                      </div>

                      {!colorByPrayerType ? (
                        <div className="flex items-center gap-3">
                          <img
                            src="https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png"
                            className="w-4 h-6 object-contain"
                            alt=""
                          />
                          <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                            {t('Mosque', language)}
                          </span>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-3">
                            <img
                              src="https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png"
                              className="w-4 h-6 object-contain"
                              alt=""
                            />
                            <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                              {t('Friday Mosque', language)}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <img
                              src="https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-violet.png"
                              className="w-4 h-6 object-contain"
                              alt=""
                            />
                            <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                              {t('5 Prayers', language)}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <img
                              src="https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-orange.png"
                              className="w-4 h-6 object-contain"
                              alt=""
                            />
                            <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                              {t('Zawiya / Shrine', language)}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <img
                              src="https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png"
                              className="w-4 h-6 object-contain"
                              alt=""
                            />
                            <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                              {t('Default Mosque', language)}
                            </span>
                          </div>
                        </>
                      )}

                      <div className="flex items-center gap-3">
                        <img
                          src="https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png"
                          className="w-4 h-6 object-contain"
                          alt=""
                        />
                        <span className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                          {t('Destination', language)}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-2">
                        <div className="flex items-center gap-3">
                          <div className="w-8 border-b-4 border-dotted border-blue-600 dark:border-blue-400" />
                          <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">
                            {t('Walking Route', language)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {locationError && (
                <div className="absolute top-safe-20 left-4 right-4 max-w-md mx-auto z-[1000] p-3 bg-red-50 dark:bg-red-950/90 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 text-sm rounded-xl shadow-md transition-colors">
                  {locationError}
                </div>
              )}

              <BottomSheet />
            </PullToRefresh>
          )}

          {activeTab === 'search' && <SearchScreen />}

          {activeTab === 'favorites' && <FavoritesScreen />}

          {activeTab === 'analysis' && <AnalysisScreen />}

          {activeTab === 'settings' && <SettingsScreen />}

          <AnimatePresence>{isEquipmentOpen && <EquipmentScreen />}</AnimatePresence>

          <PrayerQiblaModal
            isOpen={isPrayerModalOpen}
            onClose={() => setIsPrayerModalOpen(false)}
          />
        </div>

        {!routingToMosque && <BottomNav />}
      </div>
    </div>
  );
}
