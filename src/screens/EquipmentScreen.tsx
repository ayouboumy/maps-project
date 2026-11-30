import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowLeft, Plus, Trash2, Package, 
  Search, LayoutGrid, List as ListIcon
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { t, getLocalizedName } from '../utils/translations';
import { useState, useMemo } from 'react';
import { cn } from '../lib/utils';
import MosqueImage from '../components/MosqueImage';

export default function EquipmentScreen() {
  const { selectedMosque, language, updateMosqueItems, setIsEquipmentOpen } = useAppStore();
  const [newItemName, setNewItemName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const filteredItems = useMemo(() => {
    const items = selectedMosque?.items || [];
    if (!searchQuery.trim()) return items;
    return items.filter(item => 
      item.toLowerCase().includes(searchQuery.toLowerCase().trim())
    );
  }, [selectedMosque?.items, searchQuery]);

  if (!selectedMosque) return null;

  const handleAddItem = () => {
    if (newItemName.trim()) {
      const updatedItems = [...(selectedMosque.items || []), newItemName.trim()];
      updateMosqueItems(selectedMosque.id, updatedItems);
      setNewItemName('');
    }
  };

  const handleDeleteItem = (index: number) => {
    const itemToDelete = filteredItems[index];
    const items = selectedMosque.items || [];
    const originalIndex = items.indexOf(itemToDelete);
    if (originalIndex !== -1) {
      const updatedItems = items.filter((_, i) => i !== originalIndex);
      updateMosqueItems(selectedMosque.id, updatedItems);
    }
  };

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-0 z-[3000] bg-gray-50 dark:bg-gray-950 flex flex-col transition-colors duration-300"
    >
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 px-4 sm:px-6 pt-safe-4 pb-5 shadow-sm border-b border-gray-100 dark:border-gray-800 transition-colors">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-5">
            <button 
              onClick={() => setIsEquipmentOpen(false)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center -ml-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
            >
              <ArrowLeft size={24} className={cn(language === 'ar' ? 'rotate-180' : '', "text-gray-900 dark:text-white")} />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center">
                <Package size={18} />
              </div>
              <h1 className="text-lg font-bold text-gray-900 dark:text-white">
                {t('Equipment', language)}
              </h1>
            </div>
            <div className="w-10" />
          </div>

          <div className="flex flex-col gap-3">
            <div className="relative">
              <div className={`absolute inset-y-0 ${language === 'ar' ? 'right-0 pr-3' : 'left-0 pl-3'} flex items-center pointer-events-none`}>
                <Search size={18} className="text-gray-400 dark:text-gray-500" />
              </div>
              <input 
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('Search equipment...', language)}
                className={`w-full ${language === 'ar' ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-sm font-medium text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500`}
              />
            </div>

            <div className="flex gap-2">
              <div className="flex-1 relative">
                <input 
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
                  placeholder={t('Add new equipment...', language)}
                  className="w-full px-4 py-3 bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-sm font-semibold text-emerald-900 dark:text-emerald-100 placeholder:text-emerald-400 dark:placeholder:text-emerald-700"
                />
              </div>
              <button 
                onClick={handleAddItem}
                disabled={!newItemName.trim()}
                className="min-h-[46px] px-5 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-all disabled:opacity-50 shadow-sm flex items-center gap-2"
              >
                <Plus size={20} />
                <span className="hidden sm:inline">{t('Add', language)}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-5">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 tabular-nums">
              {filteredItems.length} {t('Items', language)}
            </span>
            <div className="flex bg-white dark:bg-gray-900 p-1 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm transition-colors">
              <button 
                onClick={() => setViewMode('grid')}
                className={cn(
                  "p-2 rounded-lg transition-all",
                  viewMode === 'grid' ? "bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 shadow-sm" : "text-gray-400 dark:text-gray-500 hover:text-gray-600"
                )}
              >
                <LayoutGrid size={18} />
              </button>
              <button 
                onClick={() => setViewMode('list')}
                className={cn(
                  "p-2 rounded-lg transition-all",
                  viewMode === 'list' ? "bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 shadow-sm" : "text-gray-400 dark:text-gray-500 hover:text-gray-600"
                )}
              >
                <ListIcon size={18} />
              </button>
            </div>
          </div>

          <div className={cn(
            "grid gap-3.5",
            viewMode === 'grid' ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1"
          )}>
            <AnimatePresence mode="popLayout">
              {filteredItems.map((item, idx) => (
                <motion.div
                  layout
                  key={`${item}-${idx}`}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  className={cn(
                    "bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-4 flex items-center justify-between group hover:border-emerald-200 dark:hover:border-emerald-800 transition-colors",
                    viewMode === 'list' ? "py-4" : "flex-col text-center gap-3 relative"
                  )}
                >
                  <div className={cn(
                    "w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0",
                    viewMode === 'grid' ? "w-12 h-12" : ""
                  )}>
                    <Package size={viewMode === 'grid' ? 22 : 18} />
                  </div>
                  
                  <div className="flex-1 px-2 min-w-0">
                    <span className="text-sm font-bold text-gray-900 dark:text-gray-100 line-clamp-2 leading-snug">
                      {t(item, language)}
                    </span>
                  </div>

                  <button 
                    onClick={() => handleDeleteItem(idx)}
                    aria-label={t('Delete Item', language)}
                    className={cn(
                      "min-w-[36px] min-h-[36px] flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-colors",
                      viewMode === 'grid' && "absolute top-2 right-2"
                    )}
                  >
                    <Trash2 size={16} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {filteredItems.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-20 h-20 bg-gray-100 dark:bg-gray-900 rounded-3xl flex items-center justify-center mb-5">
                <Package size={36} className="text-gray-300 dark:text-gray-700" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{t('No equipment found', language)}</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 max-w-[220px]">
                {searchQuery ? t('Try a different search term', language) : t('Start by adding your first item above', language)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Footer Info */}
      <div className="p-4 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 pb-safe transition-colors">
        <div className="max-w-3xl mx-auto flex items-center gap-3.5 p-3 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl">
          <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0">
            <MosqueImage src={selectedMosque.image} className="w-full h-full object-cover" alt={getLocalizedName(selectedMosque, language)} />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-gray-900 dark:text-white truncate">{getLocalizedName(selectedMosque, language)}</h4>
            <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 truncate">{selectedMosque.commune}</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
