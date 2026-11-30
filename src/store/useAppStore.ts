import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Mosque, TabType } from '../types';
import mosquesData from '../data/mosques.json';
import { getNativePosition } from '../utils/native';

export type Language = 'en' | 'ar' | 'fr';
export type RouteProfile = 'foot' | 'driving';
export type MapStyle = 'street' | 'satellite' | 'terrain';

export interface RouteInfo {
  distance: number;
  duration: number;
  alternativesCount?: number;
}

export interface ToastMessage {
  message: string;
  type: 'info' | 'success' | 'error';
}

interface AppState {
  mosques: Mosque[];
  favorites: number[];
  activeTab: TabType;
  selectedMosque: Mosque | null;
  routingToMosque: Mosque | null;
  routeInfo: RouteInfo | null;
  routeProfile: RouteProfile;
  rejectedRoutes: Record<number, string[]>;
  userLocation: { latitude: number; longitude: number } | null;
  customOrigin: { latitude: number; longitude: number } | null;
  isPickingCustomOrigin: boolean;
  language: Language;
  dynamicTranslations: Record<string, Record<Language, string>>;
  selectedCommune: string | null;
  mapStyle: MapStyle;
  isEquipmentOpen: boolean;
  darkMode: boolean;
  downloadedCommunes: string[];
  knowledgeBase: {
    commonTypes: string[];
    commonServices: string[];
    regionalPatterns: Record<string, string>;
    lastAnalysisCount: number;
  };
  aiInsights: string[];
  isTraining: boolean;
  lastTrainingDate: string | null;
  aiRecommendedIds: string[];
  isAiSearching: boolean;
  optimizedRouteIds: number[] | null;
  clusterByCommune: boolean;
  showCommuneNames: boolean;
  colorByPrayerType: boolean;
  showNearestToSelected: boolean;
  mapInstance: any | null;
  isExporting: boolean;
  toast: ToastMessage | null;
  
  toggleFavorite: (id: number) => void;
  updateMosque: (id: number, data: Partial<Mosque>) => void;
  setActiveTab: (tab: TabType) => void;
  setSelectedMosque: (mosque: Mosque | null) => void;
  setRoutingToMosque: (mosque: Mosque | null) => void;
  setRouteInfo: (info: RouteInfo | null) => void;
  setRouteProfile: (profile: RouteProfile) => void;
  rejectRoute: (mosqueId: number, geometry: string) => void;
  setUserLocation: (location: { latitude: number; longitude: number } | null) => void;
  setCustomOrigin: (location: { latitude: number; longitude: number } | null) => void;
  setIsPickingCustomOrigin: (isPicking: boolean) => void;
  importMosques: (newMosques: Mosque[]) => void;
  setLanguage: (lang: Language) => void;
  addDynamicTranslations: (translations: Record<string, Record<Language, string>>) => void;
  setSelectedCommune: (commune: string | null) => void;
  setMapStyle: (style: MapStyle) => void;
  refreshLocation: () => Promise<void>;
  resetApp: () => void;
  updateMosqueItems: (id: number, items: string[]) => void;
  setIsEquipmentOpen: (isOpen: boolean) => void;
  setDarkMode: (enabled: boolean) => void;
  downloadCommune: (commune: string) => void;
  removeDownloadedCommune: (commune: string) => void;
  setKnowledgeBase: (kb: AppState['knowledgeBase']) => void;
  setAiInsights: (insights: string[]) => void;
  setIsTraining: (isTraining: boolean) => void;
  setLastTrainingDate: (date: string) => void;
  setAiRecommendedIds: (ids: string[]) => void;
  setIsAiSearching: (isSearching: boolean) => void;
  setOptimizedRouteIds: (ids: number[] | null) => void;
  setClusterByCommune: (enabled: boolean) => void;
  setShowCommuneNames: (enabled: boolean) => void;
  setColorByPrayerType: (enabled: boolean) => void;
  setShowNearestToSelected: (enabled: boolean) => void;
  setMapInstance: (map: any | null) => void;
  setIsExporting: (isExporting: boolean) => void;
  showToast: (message: string, type?: ToastMessage['type']) => void;
  clearToast: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      mosques: mosquesData,
      favorites: [],
      activeTab: 'map',
      selectedMosque: null,
      routingToMosque: null,
      routeInfo: null,
      routeProfile: 'foot',
      userLocation: { latitude: 34.9814488, longitude: -3.3934335 },
      customOrigin: null,
      isPickingCustomOrigin: false,
      language: 'fr', // Default to French since data is in French
      dynamicTranslations: {},
      selectedCommune: null,
      mapStyle: 'street',
      isEquipmentOpen: false,
      darkMode: false,
      downloadedCommunes: [],
      knowledgeBase: {
        commonTypes: [],
        commonServices: [],
        regionalPatterns: {},
        lastAnalysisCount: 0
      },
      aiInsights: [],
      isTraining: false,
      lastTrainingDate: null,
      aiRecommendedIds: [],
      isAiSearching: false,
      optimizedRouteIds: null,
      clusterByCommune: false,
      showCommuneNames: true,
      colorByPrayerType: false,
      showNearestToSelected: false,
      rejectedRoutes: {},
      mapInstance: null,
      isExporting: false,
      toast: null,

      toggleFavorite: (id) =>
        set((state) => ({
          favorites: state.favorites.includes(id)
            ? state.favorites.filter((favId) => favId !== id)
            : [...state.favorites, id],
        })),
      updateMosque: (id, data) =>
        set((state) => ({
          mosques: state.mosques.map((m) => (m.id === id ? { ...m, ...data } : m)),
          selectedMosque: state.selectedMosque?.id === id 
            ? { ...state.selectedMosque, ...data } 
            : state.selectedMosque,
        })),
      setActiveTab: (tab) => set({ activeTab: tab }),
      setSelectedMosque: (mosque) => set({ selectedMosque: mosque }),
      setRoutingToMosque: (mosque) => set({ routingToMosque: mosque }),
      setRouteInfo: (info) => set({ routeInfo: info }),
      setRouteProfile: (profile) => set({ routeProfile: profile }),
      rejectRoute: (mosqueId, geometry) => set((state) => {
        const currentRejects = state.rejectedRoutes[mosqueId] || [];
        if (currentRejects.includes(geometry)) return { rejectedRoutes: state.rejectedRoutes };
        return {
          rejectedRoutes: {
            ...state.rejectedRoutes,
            [mosqueId]: [...currentRejects, geometry]
          }
        };
      }),
      setUserLocation: (location) => set({ userLocation: location }),
      setCustomOrigin: (location) => set({ customOrigin: location }),
      setIsPickingCustomOrigin: (isPicking) => set({ isPickingCustomOrigin: isPicking }),
      importMosques: (newMosques) => set({ mosques: newMosques }),
      setLanguage: (lang) => set({ language: lang }),
      addDynamicTranslations: (translations) => set((state) => ({ 
        dynamicTranslations: { ...state.dynamicTranslations, ...translations } 
      })),
      setSelectedCommune: (commune) => set({ selectedCommune: commune }),
      setMapStyle: (style) => set({ mapStyle: style }),
      refreshLocation: async () => {
        try {
          const pos = await getNativePosition();
          set({ userLocation: pos });
          const map = get().mapInstance;
          if (map) {
            map.flyTo([pos.latitude, pos.longitude], 13);
          }
        } catch (error: any) {
          console.warn("Location access unavailable or denied:", error?.message || error);
        }
      },
      resetApp: () => {
        set({
          mosques: mosquesData,
          favorites: [],
          dynamicTranslations: {},
          selectedCommune: null,
          selectedMosque: null,
          routingToMosque: null,
          routeInfo: null,
        });
      },
      updateMosqueItems: (id, items) => {
        set((state) => {
          const newMosques = state.mosques.map((m) =>
            m.id === id ? { ...m, items } : m
          );
          const newSelectedMosque = state.selectedMosque?.id === id 
            ? { ...state.selectedMosque, items } 
            : state.selectedMosque;
          
          return {
            mosques: newMosques,
            selectedMosque: newSelectedMosque
          };
        });
      },
      setIsEquipmentOpen: (isOpen) => set({ isEquipmentOpen: isOpen }),
      setDarkMode: (enabled) => set({ darkMode: enabled }),
      downloadCommune: (commune) => set((state) => ({
        downloadedCommunes: state.downloadedCommunes.includes(commune) 
          ? state.downloadedCommunes 
          : [...state.downloadedCommunes, commune]
      })),
      removeDownloadedCommune: (commune) => set((state) => ({
        downloadedCommunes: state.downloadedCommunes.filter(c => c !== commune)
      })),
      setKnowledgeBase: (kb) => set({ knowledgeBase: kb }),
      setAiInsights: (insights) => set({ aiInsights: insights }),
      setIsTraining: (isTraining) => set({ isTraining }),
      setLastTrainingDate: (date) => set({ lastTrainingDate: date }),
      setAiRecommendedIds: (ids) => set({ aiRecommendedIds: ids }),
      setIsAiSearching: (isSearching) => set({ isAiSearching: isSearching }),
      setOptimizedRouteIds: (ids) => set({ optimizedRouteIds: ids }),
      setClusterByCommune: (enabled) => set({ clusterByCommune: enabled }),
      setShowCommuneNames: (enabled) => set({ showCommuneNames: enabled }),
      setColorByPrayerType: (enabled) => set({ colorByPrayerType: enabled }),
      setShowNearestToSelected: (enabled) => set({ showNearestToSelected: enabled }),
      setMapInstance: (map) => set({ mapInstance: map }),
      setIsExporting: (isExporting) => set({ isExporting }),
      showToast: (message, type = 'info') => {
        set({ toast: { message, type } });
        setTimeout(() => {
          if (get().toast?.message === message) {
            set({ toast: null });
          }
        }, 3500);
      },
      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'mosque-finder-storage',
      partialize: (state) => ({ 
        favorites: state.favorites, 
        mosques: state.mosques, 
        language: state.language,
        dynamicTranslations: state.dynamicTranslations,
        selectedCommune: state.selectedCommune,
        mapStyle: state.mapStyle,
        darkMode: state.darkMode,
        downloadedCommunes: state.downloadedCommunes,
        knowledgeBase: state.knowledgeBase,
        aiInsights: state.aiInsights,
        lastTrainingDate: state.lastTrainingDate,
        clusterByCommune: state.clusterByCommune,
        colorByPrayerType: state.colorByPrayerType,
        rejectedRoutes: state.rejectedRoutes
      }),
    }
  )
);
