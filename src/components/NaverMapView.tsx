import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { HALLYM_CENTER } from '../data/campusVersions';
import { CampusPlace, CATEGORY_META, MatchedRoom } from '../types/campus';

declare global {
  interface Window {
    naver?: {
      maps: any;
    };
    navermap_authFailure?: () => void;
  }
}

export type MapStyleType = 'normal' | 'satellite' | 'hybrid';

interface NaverMapViewProps {
  naverClientId: string;
  places: CampusPlace[];
  selectedPlace: CampusPlace | null;
  selectedRoom: MatchedRoom | null;
  routeOrigin: { name: string; lat: number; lng: number } | null;
  userLocation: { lat: number; lng: number } | null;
  mapStyle: MapStyleType;
  is3DMode: boolean;
  focusTrigger: number;
  onSelectPlace: (place: CampusPlace) => void;
  onEngineChange: (engine: 'naver' | 'fallback', error?: string) => void;
}

function buildMarkerHtml(
  place: CampusPlace,
  isSelected: boolean,
  is3DMode: boolean,
  classroomLabel?: string,
): string {
  const meta = CATEGORY_META[place.category];
  const badgeText = place.buildingNo || meta.emoji;
  const label = classroomLabel ? `${place.name} · ${classroomLabel}` : place.name;

  if (is3DMode) {
    const colH = Math.min(68, Math.max(18, place.floorCount * 10));
    return `
      <div class="hv-pin-3d ${isSelected ? 'is-selected' : ''}">
        <div class="hv-3d-pillar" style="height:${colH}px;background:linear-gradient(180deg, ${meta.color}, #0f172a)">
          <div class="hv-3d-roof" style="background:${meta.color}">${badgeText}</div>
        </div>
        <div class="hv-pin-label ${isSelected ? 'is-selected' : ''}">${label}</div>
      </div>
    `;
  }

  return `
    <div class="hv-pin-wrap ${isSelected ? 'is-selected' : ''}">
      ${isSelected ? '<span class="hv-pin-pulse" style="border-color:' + meta.color + '"></span>' : ''}
      <div class="hv-pin-circle" style="background:${meta.color}">
        <span>${badgeText}</span>
      </div>
      <div class="hv-pin-label ${isSelected ? 'is-selected' : ''}">${label}</div>
    </div>
  `;
}

export const NaverMapView: React.FC<NaverMapViewProps> = ({
  naverClientId,
  places,
  selectedPlace,
  selectedRoom,
  routeOrigin,
  userLocation,
  mapStyle,
  is3DMode,
  focusTrigger,
  onSelectPlace,
  onEngineChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<'loading' | 'naver' | 'fallback'>('loading');

  // Naver Maps instances
  const naverMapRef = useRef<any>(null);
  const naverMarkersRef = useRef<any[]>([]);
  const naverPolylineRef = useRef<any>(null);
  const naverUserMarkerRef = useRef<any>(null);

  // Leaflet fallback instances
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletTileRef = useRef<L.TileLayer | null>(null);
  const leafletMarkersRef = useRef<L.Marker[]>([]);
  const leafletPolylineRef = useRef<L.Polyline | null>(null);
  const leafletUserMarkerRef = useRef<L.Marker | null>(null);

  // 1. Load Naver Maps v3 script if Client ID is provided; otherwise use fallback immediately
  useEffect(() => {
    const trimmedId = naverClientId.trim();
    if (!trimmedId) {
      setEngine('fallback');
      onEngineChange('fallback');
      return;
    }

    let cancelled = false;
    setEngine('loading');

    window.navermap_authFailure = () => {
      if (cancelled) return;
      setEngine('fallback');
      onEngineChange('fallback', '네이버 지도 인증 실패 (Client ID 또는 허용 도메인을 확인해 주세요)');
    };

    const existingScript = document.getElementById('naver-maps-sdk') as HTMLScriptElement | null;
    if (window.naver?.maps && existingScript?.dataset.clientId === trimmedId) {
      setEngine('naver');
      onEngineChange('naver');
      return;
    }

    if (existingScript) existingScript.remove();

    const script = document.createElement('script');
    script.id = 'naver-maps-sdk';
    script.dataset.clientId = trimmedId;
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(trimmedId)}`;
    script.async = true;
    script.onload = () => {
      if (cancelled) return;
      if (window.naver?.maps) {
        setEngine('naver');
        onEngineChange('naver');
      } else {
        setEngine('fallback');
        onEngineChange('fallback', '네이버 지도 SDK 초기화 실패');
      }
    };
    script.onerror = () => {
      if (cancelled) return;
      setEngine('fallback');
      onEngineChange('fallback', '네이버 지도 스크립트를 불러오지 못했습니다.');
    };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [naverClientId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Initialize selected map engine
  useEffect(() => {
    const el = containerRef.current;
    if (!el || engine === 'loading') return;

    // Clean up previous instances
    if (leafletMapRef.current) {
      leafletMapRef.current.remove();
      leafletMapRef.current = null;
    }
    if (naverMapRef.current) {
      naverMapRef.current.destroy?.();
      naverMapRef.current = null;
    }
    el.innerHTML = '';

    if (engine === 'naver' && window.naver?.maps) {
      const nmaps = window.naver.maps;
      const map = new nmaps.Map(el, {
        center: new nmaps.LatLng(HALLYM_CENTER.lat, HALLYM_CENTER.lng),
        zoom: 17,
        minZoom: 15,
        maxZoom: 20,
        zoomControl: false,
        mapDataControl: false,
        scaleControl: true,
      });
      naverMapRef.current = map;
    } else if (engine === 'fallback') {
      const map = L.map(el, {
        center: [HALLYM_CENTER.lat, HALLYM_CENTER.lng],
        zoom: 17,
        minZoom: 15,
        maxZoom: 19,
        zoomControl: false,
      });
      const tile = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
      leafletTileRef.current = tile;
      leafletMapRef.current = map;
    }

    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
      if (naverMapRef.current) {
        naverMapRef.current.destroy?.();
        naverMapRef.current = null;
      }
    };
  }, [engine]);

  // 3. Switch Normal / Satellite / Hybrid map type
  useEffect(() => {
    if (engine === 'naver' && naverMapRef.current && window.naver?.maps) {
      const nmaps = window.naver.maps;
      const typeMap: Record<MapStyleType, any> = {
        normal: nmaps.MapTypeId.NORMAL,
        satellite: nmaps.MapTypeId.SATELLITE,
        hybrid: nmaps.MapTypeId.HYBRID,
      };
      naverMapRef.current.setMapTypeId(typeMap[mapStyle]);
    } else if (engine === 'fallback' && leafletMapRef.current) {
      if (leafletTileRef.current) {
        leafletMapRef.current.removeLayer(leafletTileRef.current);
      }
      const url =
        mapStyle === 'normal'
          ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
          : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      leafletTileRef.current = L.tileLayer(url, { maxZoom: 19 }).addTo(leafletMapRef.current);
    }
  }, [engine, mapStyle]);

  // 4. Render building markers
  useEffect(() => {
    if (engine === 'naver' && naverMapRef.current && window.naver?.maps) {
      const nmaps = window.naver.maps;
      naverMarkersRef.current.forEach((m) => m.setMap(null));
      naverMarkersRef.current = [];

      for (const place of places) {
        const isSelected = selectedPlace?.id === place.id;
        const roomLabel = isSelected && selectedRoom?.building.id === place.id ? selectedRoom.num : undefined;
        const marker = new nmaps.Marker({
          position: new nmaps.LatLng(place.lat, place.lng),
          map: naverMapRef.current,
          zIndex: isSelected ? 200 : 50,
          icon: {
            content: buildMarkerHtml(place, isSelected, is3DMode, roomLabel),
            anchor: new nmaps.Point(18, is3DMode ? 36 : 18),
          },
        });
        nmaps.Event.addListener(marker, 'click', () => onSelectPlace(place));
        naverMarkersRef.current.push(marker);
      }
    } else if (engine === 'fallback' && leafletMapRef.current) {
      leafletMarkersRef.current.forEach((m) => m.remove());
      leafletMarkersRef.current = [];

      for (const place of places) {
        const isSelected = selectedPlace?.id === place.id;
        const roomLabel = isSelected && selectedRoom?.building.id === place.id ? selectedRoom.num : undefined;
        const icon = L.divIcon({
          className: 'hv-leaflet-icon',
          html: buildMarkerHtml(place, isSelected, is3DMode, roomLabel),
          iconSize: [36, is3DMode ? 60 : 36],
          iconAnchor: [18, is3DMode ? 48 : 18],
        });
        const marker = L.marker([place.lat, place.lng], {
          icon,
          zIndexOffset: isSelected ? 600 : 100,
        })
          .addTo(leafletMapRef.current)
          .on('click', () => onSelectPlace(place));
        leafletMarkersRef.current.push(marker);
      }
    }
  }, [engine, places, selectedPlace, selectedRoom, is3DMode, onSelectPlace]);

  // 5. Render walking route polyline (origin -> selectedPlace)
  useEffect(() => {
    if (engine === 'naver' && naverMapRef.current && window.naver?.maps) {
      const nmaps = window.naver.maps;
      if (naverPolylineRef.current) {
        naverPolylineRef.current.setMap(null);
        naverPolylineRef.current = null;
      }
      if (routeOrigin && selectedPlace) {
        const path = [
          new nmaps.LatLng(routeOrigin.lat, routeOrigin.lng),
          new nmaps.LatLng(selectedPlace.lat, selectedPlace.lng),
        ];
        naverPolylineRef.current = new nmaps.Polyline({
          map: naverMapRef.current,
          path,
          strokeColor: '#03c75a',
          strokeWeight: 5,
          strokeStyle: 'shortdash',
          strokeOpacity: 0.92,
        });
        const bounds = new nmaps.LatLngBounds(path[0], path[1]);
        naverMapRef.current.fitBounds(bounds, { top: 90, right: 60, bottom: 260, left: 60 });
      }
    } else if (engine === 'fallback' && leafletMapRef.current) {
      if (leafletPolylineRef.current) {
        leafletPolylineRef.current.remove();
        leafletPolylineRef.current = null;
      }
      if (routeOrigin && selectedPlace) {
        leafletPolylineRef.current = L.polyline(
          [
            [routeOrigin.lat, routeOrigin.lng],
            [selectedPlace.lat, selectedPlace.lng],
          ],
          { color: '#03c75a', weight: 5, dashArray: '8 8', opacity: 0.92 },
        ).addTo(leafletMapRef.current);
        leafletMapRef.current.fitBounds(leafletPolylineRef.current.getBounds(), {
          paddingTopLeft: [60, 90],
          paddingBottomRight: [60, 260],
        });
      }
    }
  }, [engine, routeOrigin, selectedPlace]);

  // 6. Render GPS user location dot
  useEffect(() => {
    if (engine === 'naver' && naverMapRef.current && window.naver?.maps) {
      const nmaps = window.naver.maps;
      if (naverUserMarkerRef.current) {
        naverUserMarkerRef.current.setMap(null);
        naverUserMarkerRef.current = null;
      }
      if (userLocation) {
        naverUserMarkerRef.current = new nmaps.Marker({
          position: new nmaps.LatLng(userLocation.lat, userLocation.lng),
          map: naverMapRef.current,
          zIndex: 300,
          icon: {
            content: '<div class="hv-gps-dot"><span class="hv-gps-ring"></span></div>',
            anchor: new nmaps.Point(10, 10),
          },
        });
      }
    } else if (engine === 'fallback' && leafletMapRef.current) {
      if (leafletUserMarkerRef.current) {
        leafletUserMarkerRef.current.remove();
        leafletUserMarkerRef.current = null;
      }
      if (userLocation) {
        const icon = L.divIcon({
          className: 'hv-leaflet-icon',
          html: '<div class="hv-gps-dot"><span class="hv-gps-ring"></span></div>',
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });
        leafletUserMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], {
          icon,
          zIndexOffset: 900,
        }).addTo(leafletMapRef.current);
      }
    }
  }, [engine, userLocation]);

  // 7. Smooth camera focus when a place is selected
  useEffect(() => {
    if (!selectedPlace || routeOrigin) return;
    if (engine === 'naver' && naverMapRef.current && window.naver?.maps) {
      const nmaps = window.naver.maps;
      naverMapRef.current.morph(new nmaps.LatLng(selectedPlace.lat, selectedPlace.lng), 18);
    } else if (engine === 'fallback' && leafletMapRef.current) {
      leafletMapRef.current.flyTo([selectedPlace.lat, selectedPlace.lng], 18, { duration: 0.45 });
    }
  }, [engine, selectedPlace, routeOrigin, focusTrigger]);

  return (
    <div className={`hv-map-stage ${is3DMode ? 'is-3d-stage' : ''}`}>
      <div ref={containerRef} className="hv-map-canvas" />
    </div>
  );
};
