import { Heart, MapPin, Crosshair } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { motion } from 'framer-motion';
import { t, getLocalizedName } from '../utils/translations';
import PullToRefresh from '../components/PullToRefresh';
import MosqueImage from '../components/MosqueImage';

export default function FavoritesScreen() {
  const { mosques, favorites, setSelectedMosque, setActiveTab, language, refreshLocation } = useAppStore();

  const favoriteMosques = mosques.filter(m => favorites.includes(m.id));

  const handleSelect = (mosque: any) => {
    setSelectedMosque(mosque);
    setActiveTab('map');
  };

  return (
    <div className="h-full bg-gray-50 dark:bg-gray-950 flex flex-col w-full transition-colors duration-300">
      <div className="bg-white dark:bg-gray-900 px-4 pt-safe-4 pb-4 shadow-sm z-10 border-b border-gray-200 dark:border-gray-800 transition-colors duration-300">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('Saved Mosques', language)}</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1 tabular-nums">
            {favoriteMosques.length} {t('places saved', language)}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        <PullToRefresh onRefresh={refreshLocation}>
          <div className="p-4 pb-24 max-w-3xl mx-auto">
            {favoriteMosques.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {favoriteMosques.map((mosque, i) => {
                  const displayCode = mosque.code || 
                    (mosque.extraData && Object.entries(mosque.extraData).find(([k]) => k.toLowerCase().includes('code') || k.includes('رمز'))?.[1]);
                  const localizedName = getLocalizedName(mosque, language);
                  return (
                    <motion.div
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i * 0.04, 0.3) }}
                      key={mosque.id}
                      onClick={() => handleSelect(mosque)}
                      className="bg-white dark:bg-gray-900 rounded-2xl p-3 shadow-sm border border-gray-200/70 dark:border-gray-800 flex gap-3.5 cursor-pointer hover:shadow-md transition-all relative"
                    >
                      <MosqueImage 
                        src={mosque.image} 
                        alt={localizedName} 
                        className="w-20 h-20 rounded-xl object-cover shrink-0"
                      />
                      <div className="flex-1 py-0.5 min-w-0">
                        <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mb-0.5 truncate">
                          {t(mosque.type, language)} · {mosque.commune}
                        </div>
                        <h3 className="font-bold text-gray-900 dark:text-white leading-tight flex items-center gap-1.5 mb-1">
                          <span className="truncate">{localizedName}</span>
                          <Heart size={14} className="fill-red-500 text-red-500 shrink-0" />
                        </h3>
                        <div className="flex items-center text-gray-500 dark:text-gray-400 text-xs">
                          <MapPin size={12} className="mr-1 shrink-0" />
                          <span className="truncate">{t(mosque.address, language)}</span>
                        </div>
                        <div className="flex items-center justify-between mt-1.5">
                          {displayCode ? (
                            <span className="text-[11px] font-mono font-semibold text-gray-500 dark:text-gray-400 tabular-nums">
                              #{displayCode}
                            </span>
                          ) : <span />}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelect(mosque);
                            }}
                            className="p-2 bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors"
                            title={t('View on map', language)}
                          >
                            <Crosshair size={16} />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-20">
                <div className="w-20 h-20 bg-red-50 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4 transition-colors">
                  <Heart size={32} className="text-red-400 dark:text-red-500" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2 transition-colors">{t('No favorites yet', language)}</h3>
                <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-[260px] mx-auto text-sm transition-colors">
                  {t('Save your favorite mosques to quickly access them later, even offline.', language)}
                </p>
                <button 
                  onClick={() => setActiveTab('search')}
                  className="px-6 py-3 bg-emerald-600 dark:bg-emerald-500 text-white rounded-xl font-semibold hover:bg-emerald-700 dark:hover:bg-emerald-600 transition-colors shadow-sm"
                >
                  {t('Explore Mosques', language)}
                </button>
              </div>
            )}
          </div>
        </PullToRefresh>
      </div>
    </div>
  );
}
