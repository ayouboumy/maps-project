import { useEffect, useState, useMemo, Fragment, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip, useMap, useMapEvents, Polyline, ZoomControl, Popup } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import L from 'leaflet';
import RBush from 'rbush';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { useAppStore } from '../store/useAppStore';
import { getDistance } from 'geolib';
import { getLocalizedName, t } from '../utils/translations';
import { ListOrdered, Navigation, Car, Footprints, Share2, RefreshCw, Eye, EyeOff, Tag, Heart, ThumbsDown, X, ExternalLink } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { openExternalDirections } from '../utils/native';

const getRoutingBaseUrl = (profile: string, useFallback = false) => {
  if (useFallback) {
    return `https://router.project-osrm.org/route/v1/foot`;
  }
  return `https://routing.openstreetmap.de/routed-foot/route/v1/foot`;
};

// MultiStopRoute component for optimized routes
function MultiStopRoute({ stops, routeProfile = 'foot' }: { stops: [number, number][], routeProfile?: string }) {
  const [segments, setSegments] = useState<[number, number][][]>([]);
  
  useEffect(() => {
    if (stops.length < 2) return;
    
    let isMounted = true;
    const fetchFullTour = async () => {
      const allSegments: [number, number][][] = [];
      
      for (let i = 0; i < stops.length - 1; i++) {
        const start = stops[i];
        const end = stops[i+1];
        
        try {
          const baseUrl = getRoutingBaseUrl(routeProfile);
          
          let response = await fetch(`${baseUrl}/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`);
          
          if (!response.ok) {
            // Fallback
            const fallbackUrl = getRoutingBaseUrl(routeProfile, true);
            response = await fetch(`${fallbackUrl}/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`);
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
          }
          
          const contentType = response.headers.get("content-type");
          if (!contentType || !contentType.includes("application/json")) {
            throw new Error("Received non-JSON response from routing server");
          }

          const data = await response.json();
          
          if (isMounted && data.routes && data.routes.length > 0) {
            const bestRoute = data.routes[0];
            if (bestRoute.geometry) {
              const coords = bestRoute.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]);
              allSegments.push(coords);
            }
          }
        } catch (e) {
          allSegments.push([start, end]);
        }
      }
      
      if (isMounted) setSegments(allSegments);
    };
    
    fetchFullTour();
    return () => { isMounted = false; };
  }, [stops, routeProfile]);

  const color = '#1A73E8';
  const dashArray = "1, 14";

  return (
    <>
      {segments.map((seg, i) => (
        <Fragment key={i}>
          <Polyline 
            positions={seg}
            color={'#FFFFFF'}
            weight={10}
            opacity={0.8}
            lineCap="round"
            lineJoin="round"
            dashArray={dashArray}
          />
          <Polyline 
            positions={seg}
            color={color}
            weight={6}
            opacity={1}
            lineCap="round"
            lineJoin="round"
            dashArray={dashArray}
          />
        </Fragment>
      ))}
    </>
  );
}

// Fix for default marker icons in react-leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const getMosqueIconColor = (mosque: any): 'green' | 'blue' | 'orange' | 'violet' => {
  const typeStr = (mosque.type || '').toLowerCase();
  
  // Friday / Grand Mosque
  if (typeStr.includes('جامع') || typeStr.includes('grand') || typeStr.includes('friday') || typeStr.includes('جمعة')) {
    return 'green';
  }
  // 5 Prayers Mosque (including user's 4 prayers meaning)
  if (typeStr.includes('خمس') || typeStr.includes('5') || typeStr.includes('4') || typeStr.includes('local') || typeStr.includes('اوقات')) {
    return 'violet'; 
  }
  // Zawiya / Shrine
  if (typeStr.includes('زاوية') || typeStr.includes('zaouia') || typeStr.includes('ضريح') || typeStr.includes('historic')) {
    return 'orange';
  }
  // Default Mosques
  return 'blue';
};

const createMosqueIcon = (color: string, bounce = false) => {
  const icon = new L.Icon({
    iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    tooltipAnchor: [0, -41],
    shadowSize: [41, 41],
    className: bounce ? 'animate-bounce-subtle' : undefined
  });
  return icon;
};

const mosqueIcon = createMosqueIcon('green');
const selectedMosqueIcon = createMosqueIcon('green', true);
const destinationIcon = createMosqueIcon('red');
const selectedDestinationIcon = createMosqueIcon('red', true);

const iconsCache = {
  green: createMosqueIcon('green'),
  blue: createMosqueIcon('blue'),
  orange: createMosqueIcon('orange'),
  violet: createMosqueIcon('violet'),
};

const selectedIconsCache = {
  green: createMosqueIcon('green', true),
  blue: createMosqueIcon('blue', true),
  orange: createMosqueIcon('orange', true),
  violet: createMosqueIcon('violet', true),
};

const userIcon = L.divIcon({
  className: 'custom-user-icon',
  html: `<div style="width: 18px; height: 18px; background-color: #4285F4; border: 3px solid white; border-radius: 50%; box-shadow: 0 0 8px rgba(0,0,0,0.3);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9]
});

function MapEffect() {
  const map = useMap();
  const { setMapInstance } = useAppStore();

  useEffect(() => {
    setMapInstance(map);
    return () => setMapInstance(null);
  }, [map, setMapInstance]);

  return null;
}

function MapController({ showNearest, nearestMosques, routingToMosque, selectedMosque, selectedCommune, filteredByCommune }: { showNearest?: boolean, nearestMosques: any[], routingToMosque: any, selectedMosque: any, selectedCommune: string | null, filteredByCommune: any[] }) {
  const { userLocation, customOrigin } = useAppStore();
  const effectiveLocation = customOrigin || userLocation;
  const map = useMap();
  const hasCenteredInitially = useRef(false);

  const isEffectiveValid = effectiveLocation && 
    typeof effectiveLocation.latitude === 'number' && !isNaN(effectiveLocation.latitude) &&
    typeof effectiveLocation.longitude === 'number' && !isNaN(effectiveLocation.longitude);

  // Invalidate size on mount and when location changes to ensure correct rendering on mobile
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);
    return () => clearTimeout(timer);
  }, [map]);

  // Initial centering
  useEffect(() => {
    if (!hasCenteredInitially.current && isEffectiveValid) {
      hasCenteredInitially.current = true;
      map.flyTo([effectiveLocation!.latitude, effectiveLocation!.longitude], 13);
    }
  }, [isEffectiveValid, map, effectiveLocation]);

  // 1. Center on routing to a mosque
  useEffect(() => {
    if (routingToMosque && isEffectiveValid) {
      if (typeof routingToMosque.latitude === 'number' && typeof routingToMosque.longitude === 'number') {
        const bounds = L.latLngBounds([
          [effectiveLocation!.latitude, effectiveLocation!.longitude],
          [routingToMosque.latitude, routingToMosque.longitude]
        ]);
        
        const isMobile = window.innerWidth < 768;
        if (isMobile) {
          map.fitBounds(bounds, { 
            paddingTopLeft: [40, 160], 
            paddingBottomRight: [40, 220] 
          });
        } else {
          map.fitBounds(bounds, { padding: [50, 50] });
        }
      }
    }
  }, [routingToMosque, isEffectiveValid, map, effectiveLocation]);

  // 2. Center on selected mosque
  useEffect(() => {
    if (selectedMosque && !routingToMosque) {
      if (typeof selectedMosque.latitude === 'number' && typeof selectedMosque.longitude === 'number') {
        const isMobile = window.innerWidth < 768;
        if (isMobile) {
          const bounds = L.latLngBounds([
            [selectedMosque.latitude, selectedMosque.longitude],
            [selectedMosque.latitude, selectedMosque.longitude]
          ]);
          map.fitBounds(bounds, { 
            paddingBottomRight: [0, window.innerHeight * 0.45],
            maxZoom: 15,
            animate: true,
            duration: 1.5
          });
        } else {
          map.flyTo([selectedMosque.latitude, selectedMosque.longitude], 15, { duration: 1.5 });
        }
      }
    }
  }, [selectedMosque, routingToMosque, map]);

  // 3. Center on selected commune (only when commune actually changes)
  useEffect(() => {
    if (selectedCommune && filteredByCommune.length > 0 && !selectedMosque && !routingToMosque) {
      const validCommuneMosques = filteredByCommune.filter(m => 
        typeof m.latitude === 'number' && !isNaN(m.latitude) && m.latitude !== 0 &&
        typeof m.longitude === 'number' && !isNaN(m.longitude) && m.longitude !== 0
      );
      if (validCommuneMosques.length > 0) {
        const bounds = L.latLngBounds(validCommuneMosques.map(m => [m.latitude, m.longitude] as [number, number]));
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    }
  }, [selectedCommune, filteredByCommune, map]);

  // 4. Center on nearest mosques (only when showNearest is toggled)
  useEffect(() => {
    if (showNearest && isEffectiveValid && nearestMosques.length > 0 && !selectedMosque && !routingToMosque) {
      const validNearest = nearestMosques.filter(m => 
        typeof m.latitude === 'number' && !isNaN(m.latitude) && m.latitude !== 0 &&
        typeof m.longitude === 'number' && !isNaN(m.longitude) && m.longitude !== 0
      );
      if (validNearest.length > 0) {
        const bounds = L.latLngBounds([
          [effectiveLocation!.latitude, effectiveLocation!.longitude],
          ...validNearest.map(m => [m.latitude, m.longitude] as [number, number])
        ]);
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    }
  }, [showNearest, nearestMosques, isEffectiveValid, map, effectiveLocation]);

  return null;
}

function ZoomListener({ onZoomChange }: { onZoomChange: (zoom: number) => void }) {
  const map = useMapEvents({
    zoomend: () => {
      onZoomChange(map.getZoom());
    },
  });
  
  // Set initial zoom
  useEffect(() => {
    onZoomChange(map.getZoom());
  }, [map, onZoomChange]);
  
  return null;
}

function MapClickHandler() {
  const { isPickingCustomOrigin, setIsPickingCustomOrigin, setCustomOrigin } = useAppStore();
  
  useMapEvents({
    click: (e) => {
      if (isPickingCustomOrigin) {
        setCustomOrigin({ latitude: e.latlng.lat, longitude: e.latlng.lng });
        setIsPickingCustomOrigin(false);
      }
    }
  });

  return null;
}

function RouteLine({ start, end, straightDistance, isMainRoute, routeProfile = 'foot', mosqueId, showTooltip }: { start: [number, number], end: [number, number], straightDistance: number, isMainRoute?: boolean, routeProfile?: string, mosqueId?: number, showTooltip?: boolean }) {
  const [positions, setPositions] = useState<[number, number][]>([start, end]);
  const [routeDistance, setRouteDistance] = useState<number>(straightDistance);
  const [currentGeometryString, setCurrentGeometryString] = useState<string>('');
  const { setRouteInfo, language, routeInfo, rejectedRoutes } = useAppStore();
  const map = useMap();
  
  const altIndex = mosqueId !== undefined ? (rejectedRoutes[mosqueId]?.length || 0) : 0;

  const formatDurationInner = (seconds: number) => {
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours} h ${remainingMinutes} min`;
  };

  useEffect(() => {
    if (isNaN(start[0]) || isNaN(start[1]) || isNaN(end[0]) || isNaN(end[1])) {
      return;
    }
    let isMounted = true;
    const fetchRoute = async () => {
      try {
        const baseUrl = getRoutingBaseUrl(routeProfile);
        let basePath = `${baseUrl}/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson&alternatives=3`;
        
        const fetchAndFind = async (url: string) => {
          let res = await fetch(url);
          if (!res.ok) {
             const fallbackUrl = getRoutingBaseUrl(routeProfile, true);
             res = await fetch(`${fallbackUrl}/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson&alternatives=3`);
          }
          if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
          const data = await res.json();
          let routeFound = null;
          const rejectedStrings = mosqueId !== undefined ? (useAppStore.getState().rejectedRoutes[mosqueId] || []) : [];
          if (data.routes && data.routes.length > 0) {
            // Sort by duration for fastest route, not shortest distance
            const sortedRoutes = [...data.routes].sort((a: any, b: any) => a.duration - b.duration);
            for (const route of sortedRoutes) {
              if (route.geometry) {
                const geomStr = JSON.stringify(route.geometry.coordinates);
                if (!rejectedStrings.includes(geomStr)) {
                  routeFound = route;
                  break;
                }
              }
            }
            if (!routeFound) {
               // If all alternatives rejected, just return the fastest one
               routeFound = sortedRoutes[0];
            }
          }
          return routeFound;
        };

        const routeFound = await fetchAndFind(basePath);

        if (isMounted && routeFound && routeFound.geometry) {
          setCurrentGeometryString(JSON.stringify(routeFound.geometry.coordinates));
          const coords = routeFound.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]);
          setPositions(coords);
          if (routeFound.distance) {
            setRouteDistance(routeFound.distance);
            if (isMainRoute) {
              setRouteInfo({
                distance: routeFound.distance,
                duration: routeFound.duration,
                alternativesCount: 1
              });
            }
          }
        }
      } catch (error) {
        console.warn("Could not fetch route, relying on straight-line fallback.");
      }
    };
    fetchRoute();
    return () => { isMounted = false; };
  }, [start[0], start[1], end[0], end[1], isMainRoute, setRouteInfo, routeProfile, altIndex]);

  // Clean up route info when unmounting if it's the main route
  useEffect(() => {
    return () => {
      if (isMainRoute) {
        setRouteInfo(null);
      }
    };
  }, [isMainRoute, setRouteInfo]);

  // Google Maps Colors
  const mainInnerColor = '#1A73E8'; // Google Blue
  const mainOuterColor = '#FFFFFF'; // White halo for walking
  
  const altInnerColor = '#80868B'; // Gray
  const altOuterColor = '#5F6368'; // Dark Gray

  const innerColor = isMainRoute ? mainInnerColor : altInnerColor;
  const outerColor = isMainRoute ? mainOuterColor : altOuterColor;

  const innerWeight = 6;
  const outerWeight = 10;

  const dashArray = isMainRoute ? "1, 14" : "5, 12";

  const validPositions = positions.filter(p => p && typeof p[0] === 'number' && !isNaN(p[0]) && typeof p[1] === 'number' && !isNaN(p[1]));
  if (validPositions.length < 2) return null;

  return (
    <>
      {/* Invisible click catcher polyline */}
      <Polyline 
        positions={validPositions}
        color="transparent"
        weight={25}
        opacity={0}
      >
        <Popup>
          <div className="flex flex-col gap-2 relative min-w-[120px]">
            <span className="text-xs font-bold text-gray-700 text-center">
              {t('Rate this route:', language)}
            </span>
            <div className="flex items-center gap-2">
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  map.closePopup();
                }}
                className="flex-1 flex justify-center items-center gap-1.5 px-2 py-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100 hover:bg-emerald-100 transition-colors pointer-events-auto"
                title="Good Route"
              >
                <Heart size={16} />
              </button>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  if (mosqueId !== undefined && currentGeometryString) {
                    useAppStore.getState().rejectRoute(mosqueId, currentGeometryString);
                    map.closePopup();
                  }
                }}
                className="flex-1 flex justify-center items-center gap-1.5 px-2 py-2 bg-red-50 text-red-600 rounded-xl border border-red-100 hover:bg-red-100 transition-colors pointer-events-auto"
                title={t('Search more accurate road', language)}
              >
                <ThumbsDown size={16} />
              </button>
            </div>
          </div>
        </Popup>
      </Polyline>

      {/* Outer stroke (Casing/Halo) */}
      <Polyline 
        positions={validPositions}
        color={outerColor}
        weight={outerWeight}
        opacity={isMainRoute ? 1 : 0.8}
        lineCap="round"
        lineJoin="round"
        dashArray={dashArray}
        interactive={false}
      />
      {/* Inner colored stroke */}
      <Polyline 
        positions={validPositions}
        color={innerColor}
        weight={innerWeight}
        opacity={1}
        lineCap="round"
        lineJoin="round"
        dashArray={dashArray}
        interactive={false}
      >
        {(isMainRoute || showTooltip) && routeDistance > 0 && (
          <Tooltip 
            permanent 
            direction="top"
            className={cn(
              "border-none shadow-lg rounded-xl px-3 py-1.5 font-bold text-sm z-[1000] scale-110",
              "bg-emerald-600 text-white"
            )}
          >
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span>{formatDurationInner(routeInfo?.duration || Math.round(routeDistance / 1.4))}</span>
              <span className="opacity-75 text-xs">•</span>
              <span className="text-xs">{(routeDistance / 1000).toFixed(1)} km</span>
            </div>
          </Tooltip>
        )}
      </Polyline>
    </>
  );
}

export default function MapView({ showNearest }: { showNearest?: boolean }) {
  const { 
    mosques, userLocation, customOrigin, selectedMosque, setSelectedMosque, 
    language, routingToMosque, setRoutingToMosque, routeProfile, 
    selectedCommune, mapStyle, setMapStyle, optimizedRouteIds, 
    setOptimizedRouteIds, darkMode, routeInfo, clusterByCommune, setSelectedCommune, setClusterByCommune, colorByPrayerType,
    showCommuneNames, setShowCommuneNames, showNearestToSelected
  } = useAppStore();
  const [zoom, setZoom] = useState(12);
  const [neighborSourceMosque, setNeighborSourceMosque] = useState<any>(null);

  useEffect(() => {
    if (selectedMosque) {
      setNeighborSourceMosque(selectedMosque);
    }
  }, [selectedMosque]);

  const effectiveLocation = customOrigin || userLocation;

  const formatDuration = (seconds: number) => {
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours} h ${remainingMinutes} min`;
  };

  // Simple Nearest Neighbor TSP Solver
  const handleOptimizeRoute = () => {
    if (!isEffectiveLocationValid || nearestMosques.length === 0) return;
    
    const unvisited = [...nearestMosques];
    const tour: any[] = [];
    let currentPos = { latitude: effectiveLocation!.latitude, longitude: effectiveLocation!.longitude };
    
    while (unvisited.length > 0) {
      let nearestIdx = 0;
      let minDist = Infinity;
      
      for (let i = 0; i < unvisited.length; i++) {
        const d = getDistance(currentPos, { latitude: unvisited[i].latitude, longitude: unvisited[i].longitude });
        if (d < minDist) {
          minDist = d;
          nearestIdx = i;
        }
      }
      
      const next = unvisited.splice(nearestIdx, 1)[0];
      tour.push(next.id);
      currentPos = { latitude: next.latitude, longitude: next.longitude };
    }
    
    setOptimizedRouteIds(tour);
    setRoutingToMosque(null);
  };

  const isEffectiveLocationValid = effectiveLocation && 
    typeof effectiveLocation.latitude === 'number' && !isNaN(effectiveLocation.latitude) &&
    typeof effectiveLocation.longitude === 'number' && !isNaN(effectiveLocation.longitude);

  // Default center (Casablanca)
  const center = isEffectiveLocationValid 
    ? [effectiveLocation.latitude, effectiveLocation.longitude] as [number, number]
    : [33.5731, -7.5898] as [number, number];

  const filteredByCommune = useMemo(() => {
    const validMosques = mosques.filter(m => 
      typeof m.latitude === 'number' && !isNaN(m.latitude) && m.latitude !== 0 &&
      typeof m.longitude === 'number' && !isNaN(m.longitude) && m.longitude !== 0
    );
    if (!selectedCommune) return validMosques;
    return validMosques.filter(m => m.commune === selectedCommune);
  }, [mosques, selectedCommune]);

  const [roadDistances, setRoadDistances] = useState<Record<number, number>>({});
  const [roadDurations, setRoadDurations] = useState<Record<number, number>>({});

  const nearestMosques = useMemo(() => {
    if (!isEffectiveLocationValid || filteredByCommune.length === 0) return [];
    
    // First, get top 15 by straight line to limit API calls
    const withStraightDistance = filteredByCommune.map(mosque => {
      try {
        return {
          ...mosque,
          straightDistance: getDistance(
            { latitude: effectiveLocation!.latitude, longitude: effectiveLocation!.longitude },
            { latitude: mosque.latitude, longitude: mosque.longitude }
          )
        };
      } catch (e) {
        return { ...mosque, straightDistance: Infinity };
      }
    });

    const topCandidates = withStraightDistance
      .sort((a, b) => a.straightDistance - b.straightDistance)
      .slice(0, 15);

    // If we have road distances, use them for sorting. Otherwise, if we have durations, use them.
    const withRoadMetrics = topCandidates.map(m => ({
      ...m,
      distance: roadDistances[m.id] !== undefined ? roadDistances[m.id] : m.straightDistance,
      duration: roadDurations[m.id] !== undefined ? roadDurations[m.id] : Infinity
    }));

    return withRoadMetrics
      .sort((a, b) => {
        // If we have durations for both, sort by duration (fastest route)
        if (a.duration !== Infinity && b.duration !== Infinity) {
          return a.duration - b.duration;
        }
        // Otherwise sort by distance (road distance if available, else straight line)
        return a.distance - b.distance;
      })
      .slice(0, 3);
  }, [filteredByCommune, effectiveLocation, roadDistances, roadDurations]);

  // Fetch road distances for top candidates
  useEffect(() => {
    if (!isEffectiveLocationValid || filteredByCommune.length === 0) return;

    let isSubscribed = true;

    const fetchRoadDistances = async () => {
      try {
        // Wait 800ms before starting to allow location to settle (debounce)
        await new Promise(resolve => setTimeout(resolve, 800));
        if (!isSubscribed) return;

        // Get top 15 by straight line
        const top15 = [...filteredByCommune]
          .map(m => {
            let d = Infinity;
            try {
              d = getDistance(
                { latitude: effectiveLocation!.latitude, longitude: effectiveLocation!.longitude },
                { latitude: m.latitude, longitude: m.longitude }
              );
            } catch (e) {}
            return {
              id: m.id,
              lat: m.latitude,
              lng: m.longitude,
              d
            };
          })
          .sort((a, b) => a.d - b.d)
          .slice(0, 15);

        if (top15.length === 0) return;

        // We only need to check the top 5 to find the true top 3 nearest
        const top5 = top15.slice(0, 5);
        // Fetch sequentially and yield slightly to avoid rate limit (429)
        const distances: Record<number, number> = {};
        const durations: Record<number, number> = {};

        for (const m of top5) {
          if (!isSubscribed) break;
          try {
            const baseUrl = getRoutingBaseUrl(routeProfile || 'foot');
            
            let response = await fetch(`${baseUrl}/${effectiveLocation!.longitude},${effectiveLocation!.latitude};${m.lng},${m.lat}?overview=false&alternatives=true`);
            
            if (response.status === 429 || !response.ok) {
               const fallbackUrl = getRoutingBaseUrl(routeProfile || 'foot', true);
               response = await fetch(`${fallbackUrl}/${effectiveLocation!.longitude},${effectiveLocation!.latitude};${m.lng},${m.lat}?overview=false&alternatives=true`);
            }
            
            if (response.status === 429) {
              console.warn("OSRM API rate limit reached, falling back to straight-line distance.");
              break; // Stop fetching further if rate limited
            }
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const contentType = response.headers.get("content-type");
            if (!contentType || !contentType.includes("application/json")) {
              throw new Error("Received non-JSON response from routing server");
            }
            
            const data = await response.json();
            if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
              // Find the route with the shortest duration (fastest) among all alternatives
              const bestRoute = data.routes.reduce((prev: any, current: any) => 
                (prev.duration < current.duration) ? prev : current
              );
              distances[m.id] = bestRoute.distance;
              durations[m.id] = bestRoute.duration;
            }
            
            // Add a larger delay between requests to be gentle on the public API (600ms)
            await new Promise(resolve => setTimeout(resolve, 600));
          } catch (e) {
            console.warn(`Could not fetch route for mosque ${m.id}, relying on straight-line distance.`);
          }
        }

        if (isSubscribed) {
          setRoadDistances(distances);
          setRoadDurations(durations);
        }
      } catch (error) {
        console.warn("Could not fetch road distances, relying on straight distances.");
      }
    };

    fetchRoadDistances();
    
    return () => {
      isSubscribed = false;
    };
  }, [effectiveLocation?.latitude, effectiveLocation?.longitude, filteredByCommune.length, routeProfile]);

  const displayedMosques = useMemo(() => {
    const mosquesToList = showNearest && isEffectiveLocationValid ? nearestMosques : filteredByCommune;
    return mosquesToList.filter(m => !isNaN(m.latitude) && !isNaN(m.longitude) && m.latitude !== 0 && m.longitude !== 0);
  }, [showNearest, isEffectiveLocationValid, nearestMosques, filteredByCommune]);

  const selectedMosqueNeighbors = useMemo(() => {
    if (!showNearestToSelected || !neighborSourceMosque) return [];
    
    const validMosques = mosques.filter(m => 
      m.id !== neighborSourceMosque.id && 
      !isNaN(m.latitude) && !isNaN(m.longitude) && 
      m.latitude !== 0 && m.longitude !== 0
    );
    
    const withDistances = validMosques.map(m => ({
      mosque: m,
      distance: getDistance(
        { latitude: neighborSourceMosque.latitude, longitude: neighborSourceMosque.longitude },
        { latitude: m.latitude, longitude: m.longitude }
      )
    }));
    
    return withDistances.sort((a, b) => a.distance - b.distance).slice(0, 3);
  }, [showNearestToSelected, neighborSourceMosque, mosques]);

  const communeClusters = useMemo(() => {
    if (!clusterByCommune) return { clusters: [], minCount: 0, maxCount: 0 };
    const map = new Map<string, { latSum: number, lngSum: number, validCount: number, count: number, mosques: any[] }>();
    
    mosques.forEach(m => {
       const lat = Number(m.latitude);
       const lng = Number(m.longitude);
       if (!m.commune) return;
       const cName = m.commune.trim();
       if (!map.has(cName)) {
         map.set(cName, { latSum: 0, lngSum: 0, validCount: 0, count: 0, mosques: [] });
       }
       const stat = map.get(cName)!;
       
       if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
         stat.latSum += lat;
         stat.lngSum += lng;
         stat.validCount++;
       }
       
       stat.count++;
       stat.mosques.push(m);
    });

    const result: any[] = [];
    map.forEach((stat, commune) => {
       if (stat.count > 0 && stat.validCount > 0) {
         result.push({
            commune,
            latitude: stat.latSum / stat.validCount,
            longitude: stat.lngSum / stat.validCount,
            count: stat.count,
            mosques: stat.mosques
         });
       }
    });

    // Sort by count descending to prioritize larger clusters in collision detection
    const sorted = result.sort((a, b) => b.count - a.count);
    
    // Calculate min/max for gradient
    const counts = sorted.map(c => c.count);
    const minCount = counts.length > 0 ? Math.min(...counts) : 0;
    const maxCount = counts.length > 0 ? Math.max(...counts) : 1;

    return { clusters: sorted, minCount, maxCount };
  }, [clusterByCommune, mosques]);

  const { mapInstance } = useAppStore();
  
  // Collision Detection and Dynamic Placement Logic
  const labelPlacements = useMemo(() => {
    if (!showCommuneNames || zoom < 10 || communeClusters.clusters.length === 0) {
      return new Map<string, { position: string, scale: number }>();
    }

    // If mapInstance is not ready, we can't do collision detection accurately yet
    // Fallback to simple bottom placement
    if (!mapInstance) {
      const fallback = new Map<string, { position: string, scale: number }>();
      communeClusters.clusters.forEach(c => fallback.set(c.commune, { position: 'bottom', scale: 1 }));
      return fallback;
    }

    const tree = new RBush<{ minX: number, minY: number, maxX: number, maxY: number }>();
    const placements = new Map<string, { position: string, scale: number }>();
    
    const circleRadius = 18; 
    const padding = 2;

    // First pass: block out clusters
    communeClusters.clusters.forEach(cluster => {
      try {
        const point = mapInstance.latLngToLayerPoint([cluster.latitude, cluster.longitude]);
        tree.insert({
          minX: point.x - circleRadius - padding,
          minY: point.y - circleRadius - padding,
          maxX: point.x + circleRadius + padding,
          maxY: point.y + circleRadius + padding
        });
      } catch (e) {}
    });

    // Expanded positions: bottom, top, right, left, and diagonals
    const positions = [
      { name: 'bottom', dx: 0, dy: circleRadius + 2 },
      { name: 'top', dx: 0, dy: -(circleRadius + 18) }, // Corrected for height
      { name: 'right', dx: circleRadius + 4, dy: -8 },
      { name: 'left', dx: -(circleRadius + 4), dy: -8 },
      { name: 'bottom-right', dx: circleRadius, dy: circleRadius },
      { name: 'bottom-left', dx: -circleRadius, dy: circleRadius },
      { name: 'top-right', dx: circleRadius, dy: -circleRadius - 10 },
      { name: 'top-left', dx: -circleRadius, dy: -circleRadius - 10 }
    ];

    communeClusters.clusters.forEach(cluster => {
      try {
        const point = mapInstance.latLngToLayerPoint([cluster.latitude, cluster.longitude]);
        const labelWidthBase = cluster.commune.length * 6 + 10;
        const labelHeightBase = 14;

        let bestPos: { position: string, scale: number } | null = null;
        let found = false;

        // Try multiple scales
        for (const scale of [1, 0.85, 0.7]) {
          if (found) break;

          const labelWidth = labelWidthBase * scale;
          const labelHeight = labelHeightBase * scale;

          for (const pos of positions) {
            let lx = point.x + pos.dx;
            let ly = point.y + pos.dy;

            // Anchor adjustments
            if (pos.name.includes('bottom') || pos.name.includes('top')) {
              lx -= labelWidth / 2;
            } else if (pos.name === 'left') {
              lx -= labelWidth;
            }

            const labelBox = {
              minX: lx - padding,
              minY: ly - padding,
              maxX: lx + labelWidth + padding,
              maxY: ly + labelHeight + padding
            };

            if (tree.search(labelBox).length === 0) {
              bestPos = { position: pos.name, scale };
              tree.insert(labelBox);
              found = true;
              break;
            }
          }
        }

        // If no non-colliding spot found, just use bottom but small scale
        if (!found) {
          bestPos = { position: 'bottom', scale: 0.7 };
        }

        if (bestPos) {
          placements.set(cluster.commune, bestPos);
        }
      } catch (e) {
        // Fallback for individual points failing
        placements.set(cluster.commune, { position: 'bottom', scale: 0.85 });
      }
    });

    return placements;
  }, [mapInstance, showCommuneNames, zoom, communeClusters]);

  const communeClusterIcon = (count: number, commune: string, placement: { position: string, scale: number } | undefined, isDark: boolean, minCount: number, maxCount: number) => {
    const isVisible = !!placement;
    let posClass = 'top-full mt-1';
    
    if (placement) {
      switch(placement.position) {
        case 'top': posClass = 'bottom-full mb-1'; break;
        case 'right': posClass = 'left-full ml-1'; break;
        case 'left': posClass = 'right-full mr-1'; break;
        case 'bottom-right': posClass = 'top-full left-full -ml-3'; break;
        case 'bottom-left': posClass = 'top-full right-full -mr-3'; break;
        case 'top-right': posClass = 'bottom-full left-full -ml-3 mb-1'; break;
        case 'top-left': posClass = 'bottom-full right-full -mr-3 mb-1'; break;
        default: posClass = 'top-full mt-1';
      }
    }
    
    const scaleStyle = placement ? `transform: scale(${placement.scale}); transform-origin: center;` : '';

    // Heatmap-style gradient based on count (Green -> Yellow -> Orange -> Red)
    const ratio = (maxCount === minCount) ? 0.5 : (count - minCount) / (maxCount - minCount);
    
    // Gradient logic: 
    // 0% (Min): HSL(130, 70%, 45%) - Deep Green
    // 50%     : HSL(50, 90%, 50%)  - Gold/Yellow
    // 100% (Max): HSL(0, 90%, 45%)  - Vibrant Red
    
    let hue, lightness, saturation;
    if (ratio < 0.5) {
      // Interpolate Green to Yellow (130 to 50)
      const subRatio = ratio * 2;
      hue = 130 - (subRatio * 80);
      lightness = 45 + (subRatio * 5);
      saturation = 70 + (subRatio * 20);
    } else {
      // Interpolate Yellow to Red (50 to 0)
      const subRatio = (ratio - 0.5) * 2;
      hue = 50 - (subRatio * 50);
      lightness = 50 - (subRatio * 5);
      saturation = 90;
    }
    
    const bgColor = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    const shadowColor = `hsla(${hue}, ${saturation}%, ${lightness}%, 0.6)`;

    return L.divIcon({
      html: `
        <div class="relative flex items-center justify-center !overflow-visible">
          <div class="text-white rounded-full w-9 h-9 flex items-center justify-center font-bold border-2 border-white text-sm transition-transform active:scale-95 z-10" 
               style="background-color: ${bgColor}; box-shadow: 0 4px 12px ${shadowColor};">
            ${count}
          </div>
          ${isVisible ? `
            <div class="absolute ${posClass} px-1.5 py-0.5 rounded border shadow-md ${isDark ? 'bg-gray-900 border-gray-800 text-gray-200' : 'bg-white border-gray-100 text-gray-900'} whitespace-nowrap animate-in fade-in zoom-in-95 duration-300" style="${scaleStyle} z-20">
              <span class="tracking-wide font-black uppercase text-[8px] sm:text-[9px]">
                ${commune}
              </span>
            </div>
          ` : ''}
        </div>
      `,
      className: 'custom-commune-cluster',
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });
  };

  return (
    <div className="w-full h-full" id="map-export-container">
      <MapContainer 
        center={center} 
        zoom={12} 
        preferCanvas={true}
        zoomControl={false}
        scrollWheelZoom={true}
        doubleClickZoom={true}
        touchZoom={true}
        className="w-full h-full"
      >
        <MapEffect />
        <ZoomListener onZoomChange={setZoom} />
        
        <MapClickHandler />
        
        {mapStyle === 'street' && (
          <TileLayer
            crossOrigin="anonymous"
            attribution={darkMode 
              ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
              : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            }
            url={darkMode 
              ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
              : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
            }
          />
        )}
        {mapStyle === 'satellite' && (
          <TileLayer
            crossOrigin="anonymous"
            attribution='Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EBP, and the GIS User Community'
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          />
        )}
        {mapStyle === 'terrain' && (
          <TileLayer
            crossOrigin="anonymous"
            attribution='Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, <a href="http://viewfinderpanoramas.org">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)'
            url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
            maxZoom={17}
          />
        )}
        
        {isEffectiveLocationValid && (
          <Marker 
            position={[effectiveLocation!.latitude, effectiveLocation!.longitude]} 
            icon={userIcon}
          />
        )}

        {routingToMosque && isEffectiveLocationValid && (
          <RouteLine 
            key={`route-single-${routingToMosque.id}-${routeProfile}`}
            mosqueId={routingToMosque.id}
            start={[effectiveLocation!.latitude, effectiveLocation!.longitude]}
            end={[routingToMosque.latitude, routingToMosque.longitude]}
            straightDistance={getDistance(
              { latitude: effectiveLocation!.latitude, longitude: effectiveLocation!.longitude },
              { latitude: routingToMosque.latitude, longitude: routingToMosque.longitude }
            )}
            isMainRoute={true}
            routeProfile={routeProfile}
          />
        )}

        {optimizedRouteIds && isEffectiveLocationValid && (
          <MultiStopRoute 
            stops={[
              [effectiveLocation!.latitude, effectiveLocation!.longitude],
              ...optimizedRouteIds.map(id => {
                const m = mosques.find(msq => msq.id === id);
                return [m!.latitude, m!.longitude] as [number, number];
              })
            ]}
            routeProfile={routeProfile}
          />
        )}

        {showNearest && isEffectiveLocationValid && !routingToMosque && !optimizedRouteIds && nearestMosques.map((mosque) => {
          if (typeof mosque.latitude !== 'number' || typeof mosque.longitude !== 'number') return null;
          return (
            <RouteLine 
              key={`route-${mosque.id}-${routeProfile}`}
              mosqueId={mosque.id}
              start={[effectiveLocation!.latitude, effectiveLocation!.longitude]}
              end={[mosque.latitude, mosque.longitude]}
              straightDistance={(mosque as any).distance || 0}
              routeProfile={routeProfile}
              isMainRoute={selectedMosque?.id === mosque.id}
            />
          );
        })}

        {showNearestToSelected && neighborSourceMosque && selectedMosqueNeighbors.map((neighbor) => (
          <RouteLine 
            key={`neighbor-${neighborSourceMosque.id}-${neighbor.mosque.id}-${routeProfile}`}
            mosqueId={neighbor.mosque.id}
            start={[neighborSourceMosque.latitude, neighborSourceMosque.longitude]}
            end={[neighbor.mosque.latitude, neighbor.mosque.longitude]}
            straightDistance={neighbor.distance}
            routeProfile={routeProfile}
            isMainRoute={false}
            showTooltip={true}
          />
        ))}

        {clusterByCommune && !routingToMosque ? (
          communeClusters.clusters.map((cluster) => {
            // Get the placement info for this cluster's label
            const placement = labelPlacements.get(cluster.commune);
            
            return (
              <Marker
                key={cluster.commune}
                position={[cluster.latitude, cluster.longitude]}
                icon={communeClusterIcon(cluster.count, cluster.commune, placement, darkMode, communeClusters.minCount, communeClusters.maxCount)}
                eventHandlers={{
                  click: () => {
                     setSelectedCommune(cluster.commune);
                     setClusterByCommune(false);
                  }
                }}
              />
            );
          })
        ) : (
          <MarkerClusterGroup
            chunkedLoading
            maxClusterRadius={50}
            spiderfyOnMaxZoom={true}
            showCoverageOnHover={false}
          >
            {displayedMosques
              .filter(m => !routingToMosque || m.id !== routingToMosque.id)
              .map((mosque) => {
                const isSelected = (!routingToMosque && selectedMosque?.id === mosque.id);
                let currentIcon = isSelected ? selectedMosqueIcon : mosqueIcon;
                
                if (colorByPrayerType) {
                  const color = getMosqueIconColor(mosque);
                  currentIcon = isSelected ? selectedIconsCache[color] : iconsCache[color];
                }

                const isLabelPermanent = (zoom >= 14 && showCommuneNames) || showNearest;
                
                return (
                <Marker
                  key={mosque.id}
                  position={[mosque.latitude, mosque.longitude]}
                  icon={currentIcon}
                  eventHandlers={{
                    click: () => {
                      setSelectedMosque(mosque);
                      setRoutingToMosque(null);
                    },
                  }}
                >
                  {(zoom >= 13 || showNearest) && (
                    <Tooltip 
                      direction="top" 
                      offset={[0, -4]} 
                      opacity={1} 
                      permanent={isLabelPermanent}
                      className={cn(
                        "custom-label-tooltip transition-all duration-300",
                        !isLabelPermanent && "opacity-0 group-hover:opacity-100"
                      )}
                    >
                      <div className={cn(
                        "flex flex-col items-center px-1.5 py-0.5 rounded-md border shadow-sm transition-all duration-300",
                        darkMode 
                          ? "bg-gray-950 border-gray-800" 
                          : "bg-white border-gray-100"
                      )}>
                        <div 
                          className={cn(
                            "max-w-[100px] sm:max-w-[150px] truncate font-bold text-center tracking-tight",
                            zoom > 15 ? "text-xs" : "text-[9px]",
                            darkMode ? "text-gray-100" : "text-gray-900"
                          )}
                        >
                          {getLocalizedName(mosque, language)}
                        </div>
                        {showNearest && roadDistances[mosque.id] !== undefined && (
                          <div className={cn(
                            "text-[8px] font-black mt-0.5 px-1.5 py-0 rounded-full border shadow-sm",
                            darkMode ? "bg-blue-900 text-blue-300" : "bg-blue-50 text-blue-800"
                          )}>
                            {(roadDistances[mosque.id] / 1000).toFixed(1)} km
                          </div>
                        )}
                      </div>
                    </Tooltip>
                  )}
                </Marker>
               );
              })}
          </MarkerClusterGroup>
        )}

        {routingToMosque && (
          <Marker
            position={[routingToMosque.latitude, routingToMosque.longitude]}
            icon={(selectedMosque?.id === routingToMosque.id) ? selectedDestinationIcon : destinationIcon}
            eventHandlers={{
              click: () => {
                setSelectedMosque(routingToMosque);
              },
            }}
          >
            <Tooltip 
              direction="top" 
              offset={[0, -4]} 
              opacity={0.9} 
              permanent 
              className="custom-label-tooltip transition-all duration-300"
            >
              <div className={cn(
                "flex flex-col items-center px-1.5 py-0.5 rounded-md border ring-2 ring-red-500 shadow-sm transition-all duration-300",
                darkMode ? "bg-gray-800 border-gray-700" : "bg-white/90 border-gray-100"
              )}>
                <div 
                  className="max-w-[100px] sm:max-w-[150px] truncate text-xs font-bold text-center text-red-600"
                  title={getLocalizedName(routingToMosque, language)}
                >
                  {getLocalizedName(routingToMosque, language)}
                </div>
                {(routeInfo || roadDistances[routingToMosque.id] !== undefined) && (
                  <div className={cn(
                    "text-[10px] font-semibold mt-0.5 px-1.5 rounded flex items-center gap-1",
                    darkMode ? "bg-red-900/40 text-red-400" : "bg-red-50 text-red-600"
                  )}>
                    {routeInfo ? (
                      <>
                        <span>{formatDuration(routeInfo.duration)} • </span>
                        <span>{(routeInfo.distance / 1000).toFixed(1)} km</span>
                      </>
                    ) : (
                      <>
                        {roadDurations[routingToMosque.id] !== undefined && (
                          <span>{formatDuration(roadDurations[routingToMosque.id])} • </span>
                        )}
                        <span>{(roadDistances[routingToMosque.id] / 1000).toFixed(1)} km</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </Tooltip>
          </Marker>
        )}
        
        <MapController 
          showNearest={showNearest} 
          nearestMosques={nearestMosques} 
          routingToMosque={routingToMosque} 
          selectedMosque={selectedMosque} 
          selectedCommune={selectedCommune}
          filteredByCommune={filteredByCommune}
        />
      </MapContainer>

      {/* Map Overlays for Routing & Multi-stop Tour */}
      <AnimatePresence>
        {routingToMosque && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-safe-4 left-4 right-4 max-w-md mx-auto z-[1100] bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border border-gray-200 dark:border-gray-800 rounded-2xl shadow-xl p-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Footprints size={20} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-gray-900 dark:text-white truncate">
                  {getLocalizedName(routingToMosque, language)}
                </div>
                <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {routeInfo
                    ? `${formatDuration(routeInfo.duration)} · ${(routeInfo.distance / 1000).toFixed(1)} km`
                    : t('Walking Route', language)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() =>
                  openExternalDirections(
                    routingToMosque.latitude,
                    routingToMosque.longitude,
                    getLocalizedName(routingToMosque, language),
                    effectiveLocation,
                    'walking'
                  )
                }
                className="min-w-[40px] min-h-[40px] p-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors flex items-center justify-center"
                title={t('Open in Maps', language)}
              >
                <ExternalLink size={18} />
              </button>
              <button
                onClick={() => setRoutingToMosque(null)}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors flex items-center gap-1 text-xs font-bold"
              >
                <X size={16} />
                <span>{t('Stop', language)}</span>
              </button>
            </div>
          </motion.div>
        )}

        {clusterByCommune && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: -20 }}
            className="absolute top-safe-4 left-1/2 -translate-x-1/2 z-[1100]"
          >
            <button
              onClick={() => setShowCommuneNames(!showCommuneNames)}
              className={cn(
                "px-3 py-2 rounded-full shadow-md flex items-center gap-1.5 transition-all duration-300 backdrop-blur-md border",
                showCommuneNames 
                  ? "bg-purple-600 text-white border-purple-400" 
                  : "bg-white/90 dark:bg-gray-800/90 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800"
              )}
              title={showCommuneNames ? t('Hide Names', language) : t('Show Names', language)}
            >
              <div className="relative">
                {showCommuneNames ? <Eye size={14} /> : <EyeOff size={14} />}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider">
                {showCommuneNames ? t('Labels On', language) : t('Labels Off', language)}
              </span>
            </button>
          </motion.div>
        )}

        {(showNearest && !routingToMosque && nearestMosques.length > 1 && !optimizedRouteIds) && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[1000] w-max max-w-[90vw]"
          >
            <button
              onClick={handleOptimizeRoute}
              className="bg-blue-600 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 font-bold hover:bg-blue-700 transition-colors border-2 border-white/20 backdrop-blur-sm"
            >
              <ListOrdered size={20} />
              <span>{t('Optimize Route', language)}</span>
            </button>
          </motion.div>
        )}

        {optimizedRouteIds && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[1000] w-max max-w-[90vw] flex flex-col gap-2 items-center"
          >
            <div className="bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border border-blue-100 dark:border-gray-800 px-4 py-2 rounded-2xl shadow-xl flex items-center gap-3">
              <div className="flex -space-x-2">
                {optimizedRouteIds.slice(0, 3).map((id, i) => (
                  <div key={id} className="w-8 h-8 rounded-full bg-blue-600 border-2 border-white dark:border-gray-900 flex items-center justify-center text-[10px] font-bold text-white tabular-nums">
                    {i + 1}
                  </div>
                ))}
                {optimizedRouteIds.length > 3 && (
                  <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 border-2 border-white dark:border-gray-900 flex items-center justify-center text-[10px] font-bold text-gray-600 dark:text-gray-300">
                    +{optimizedRouteIds.length - 3}
                  </div>
                )}
              </div>
              <div className="text-sm font-bold text-gray-800 dark:text-gray-100 tabular-nums">
                {optimizedRouteIds.length} {t('Mosques', language)}
              </div>
              <button
                onClick={() => setOptimizedRouteIds(null)}
                className="ml-2 p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400 transition-colors"
                title={t('Clear Optimized Route', language)}
              >
                <RefreshCw size={16} />
              </button>
            </div>
            
            <button
              onClick={() => {
                const waypoints = optimizedRouteIds
                  .map(id => {
                    const m = mosques.find(msq => msq.id === id);
                    return m ? `${m.latitude},${m.longitude}` : null;
                  })
                  .filter(Boolean)
                  .join('/');
                const originStr = isEffectiveLocationValid
                  ? `${effectiveLocation!.latitude},${effectiveLocation!.longitude}/`
                  : '';
                const a = document.createElement('a');
                a.href = `https://www.google.com/maps/dir/${originStr}${waypoints}`;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
              }}
              className="bg-emerald-600 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 font-bold hover:bg-emerald-700 transition-colors border-2 border-white/20"
            >
              <Navigation size={20} />
              <span>{t('Start Tour', language)}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
