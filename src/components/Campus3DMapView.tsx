import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

// Point MapLibre v6 explicitly to Vite's bundled worker asset (fixes /map/assets/maplibre-gl-worker.mjs 404)
maplibregl.setWorkerUrl(maplibreWorkerUrl);
import { Compass, RotateCcw, RotateCw } from 'lucide-react';
import { HALLYM_CENTER } from '../data/campusVersions';
import rawFootprints from '../data/raw/hallym-footprints.json';
import { formatFloorLabel, getLocalizedPlaceName, LangCode, UI_TEXT } from '../i18n/translations';
import { CampusPlace, CATEGORY_META, MatchedRoom, StreetViewNode } from '../types/campus';
import { MapStyleType } from './NaverMapView';

interface FootprintEntry {
  ring: number[][];
  osmId?: string;
  osmName?: string;
  realPolygon?: boolean;
  outdoor?: boolean;
}

interface FootprintsData {
  byBuildingId: Record<string, FootprintEntry>;
  contextBuildings: Array<{ ring: number[][]; levels: number }>;
}

const FOOTPRINTS = rawFootprints as FootprintsData;

// High-contrast architectural floor palettes (odd vs even floor) per category
const FLOOR_PALETTE: Record<string, [string, string]> = {
  academic: ['#2563eb', '#60a5fa'],
  library: ['#7c3aed', '#a78bfa'],
  food: ['#ea580c', '#fb923c'],
  convenience: ['#0284c7', '#38bdf8'],
  dorm: ['#059669', '#34d399'],
  sports: ['#db2777', '#f472b6'],
  landmark: ['#475569', '#94a3b8'],
};

interface Campus3DMapViewProps {
  places: CampusPlace[];
  selectedPlace: CampusPlace | null;
  selectedRoom: MatchedRoom | null;
  activeFloorKey: string;
  lang: LangCode;
  routeOrigin: { name: string; lat: number; lng: number } | null;
  userLocation: { lat: number; lng: number } | null;
  userLocateTrigger: number;
  streetNodes: StreetViewNode[];
  showStreetPins: boolean;
  mapStyle: MapStyleType;
  focusTrigger: number;
  onSelectPlaceAndFloor: (place: CampusPlace, floorKey?: string) => void;
  onSelectStreetNode: (node: StreetViewNode) => void;
}

function expandRing(ring: number[][], scale: number): number[][] {
  if (scale === 1 || ring.length < 4) return ring;
  const pts = ring.slice(0, -1);
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const out = pts.map(([x, y]) => [cx + (x - cx) * scale, cy + (y - cy) * scale]);
  out.push(out[0]);
  return out;
}

export const Campus3DMapView: React.FC<Campus3DMapViewProps> = ({
  places,
  selectedPlace,
  selectedRoom,
  activeFloorKey,
  lang,
  routeOrigin,
  userLocation,
  userLocateTrigger,
  streetNodes,
  showStreetPins,
  mapStyle,
  focusTrigger,
  onSelectPlaceAndFloor,
  onSelectStreetNode,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const labelMarkersRef = useRef<maplibregl.Marker[]>([]);
  const streetMarkersRef = useRef<maplibregl.Marker[]>([]);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const hoveredIdRef = useRef<string | null>(null);

  const [hoverTip, setHoverTip] = useState<{
    x: number;
    y: number;
    buildingName: string;
    floorLabel: string;
    roomCount: number;
    sampleRoom: string;
  } | null>(null);

  const placesByIdRef = useRef<Map<string, CampusPlace>>(new Map());
  placesByIdRef.current = new Map(places.map((p) => [p.id, p]));
  const onSelectRef = useRef(onSelectPlaceAndFloor);
  onSelectRef.current = onSelectPlaceAndFloor;

  // Context surrounding 3D buildings GeoJSON (static)
  const contextGeoJson = useMemo(() => {
    return {
      type: 'FeatureCollection' as const,
      features: FOOTPRINTS.contextBuildings.map((cb, idx) => ({
        type: 'Feature' as const,
        id: `ctx-${idx}`,
        properties: {
          height: Math.max(5, Math.min(26, (cb.levels || 2) * 3.4)),
        },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [cb.ring],
        },
      })),
    };
  }, []);

  // Build BOTH:
  // 1) floorsGeoJson: each floor of each real building footprint stacked vertically
  // 2) slabsGeoJson: crisp bright architectural floor-divider ledges between every floor so stacking is 100% visible!
  const { floorsGeoJson, slabsGeoJson } = useMemo(() => {
    const floorFeatures: any[] = [];
    const slabFeatures: any[] = [];

    const FLOOR_STEP = 5.6; // meters per floor (clearly readable & clickable at campus zoom)
    const FLOOR_WALL = 4.65; // colored floor facade height
    const SLAB_THICK = 0.95; // crisp white concrete floor-slab divider between floors

    for (const place of places) {
      if (!place.buildingId) continue;
      const fp = FOOTPRINTS.byBuildingId[String(place.buildingId)];
      if (!fp || !fp.ring) continue;

      const palette = FLOOR_PALETTE[place.category] || FLOOR_PALETTE.academic;
      const localizedName = getLocalizedPlaceName(place, lang);
      const isSelectedBuilding = selectedPlace?.id === place.id;
      const matchedFloorKey =
        selectedRoom && selectedRoom.building.id === place.id ? selectedRoom.floorKey : '';

      if (fp.outdoor) {
        floorFeatures.push({
          type: 'Feature',
          id: `${place.id}-ground`,
          properties: {
            featureId: `${place.id}-ground`,
            placeId: place.id,
            buildingName: localizedName,
            floorKey: '1f',
            floorLabel: formatFloorLabel('1f', lang),
            roomCount: 0,
            sampleRoom: '',
            base: 0,
            height: 1.4,
            color: isSelectedBuilding ? '#10b981' : '#34d399',
          },
          geometry: { type: 'Polygon', coordinates: [fp.ring] },
        });
        continue;
      }

      const groups =
        place.floorGroups.length > 0
          ? place.floorGroups
          : Array.from({ length: Math.max(1, place.floorCount) }, (_, i) => ({
              floorKey: `${i + 1}f`,
              label: `${i + 1}층`,
              rooms: [],
            }));

      const slabRing = expandRing(fp.ring, 1.03);

      groups.forEach((fg, idx) => {
        const isBasement = fg.floorKey.startsWith('b');
        const isMatched = Boolean(matchedFloorKey && fg.floorKey === matchedFloorKey);
        const isActive = Boolean(isSelectedBuilding && activeFloorKey && fg.floorKey === activeFloorKey);

        const base = Number((idx * FLOOR_STEP).toFixed(2));
        const wallTop = Number((base + FLOOR_WALL).toFixed(2));
        const slabTop = Number((base + FLOOR_WALL + SLAB_THICK).toFixed(2));

        let color = isBasement ? '#475569' : idx % 2 === 0 ? palette[0] : palette[1];
        if (isActive) color = '#4f46e5';
        if (isMatched) color = '#f59e0b';

        // Physically pop out searched / selected floor wider than the rest of the building!
        const ring = isMatched
          ? expandRing(fp.ring, 1.15)
          : isActive
            ? expandRing(fp.ring, 1.09)
            : fp.ring;

        const firstRoom = fg.rooms[0];
        const sampleRoom = firstRoom
          ? `${firstRoom.num ? firstRoom.num + ' ' : ''}${firstRoom.name}`.trim()
          : '';

        floorFeatures.push({
          type: 'Feature',
          id: `${place.id}__${fg.floorKey}`,
          properties: {
            featureId: `${place.id}__${fg.floorKey}`,
            placeId: place.id,
            buildingName: localizedName,
            floorKey: fg.floorKey,
            floorLabel: formatFloorLabel(fg.floorKey, lang),
            roomCount: fg.rooms.length,
            sampleRoom,
            base,
            height: wallTop,
            color,
          },
          geometry: { type: 'Polygon', coordinates: [ring] },
        });

        // White concrete architectural floor slab separating each floor (and roof cap)
        slabFeatures.push({
          type: 'Feature',
          id: `slab__${place.id}__${fg.floorKey}`,
          properties: {
            base: wallTop,
            height: slabTop,
            color: isMatched ? '#fef08a' : isActive ? '#c7d2fe' : '#f1f5f9',
          },
          geometry: {
            type: 'Polygon',
            coordinates: [isMatched ? expandRing(fp.ring, 1.17) : isActive ? expandRing(fp.ring, 1.11) : slabRing],
          },
        });
      });
    }

    return {
      floorsGeoJson: { type: 'FeatureCollection' as const, features: floorFeatures },
      slabsGeoJson: { type: 'FeatureCollection' as const, features: slabFeatures },
    };
  }, [places, selectedPlace, selectedRoom, activeFloorKey, lang]);

  // 1. Initialize MapLibre GL 3D WebGL Map with ALL 3D sources & layers baked directly into initial style!
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el,
        center: [HALLYM_CENTER.lng, HALLYM_CENTER.lat],
        zoom: 17.25,
        pitch: 60,
        bearing: -24,
        minZoom: 12,
        maxZoom: 20,
        style: {
          version: 8,
          light: {
            anchor: 'viewport',
            color: '#ffffff',
            intensity: 0.45,
            position: [1.5, 210, 35],
          },
          sources: {
            osm: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '&copy; OpenStreetMap contributors',
            },
            sat: {
              type: 'raster',
              tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
              ],
              tileSize: 256,
              attribution: 'Esri World Imagery',
            },
            'context-buildings': {
              type: 'geojson',
              data: contextGeoJson,
            },
            'walk-route': {
              type: 'geojson',
              data: { type: 'FeatureCollection', features: [] },
            },
            'sv-links': {
              type: 'geojson',
              data: { type: 'FeatureCollection', features: [] },
            },
            'hallym-slabs': {
              type: 'geojson',
              data: slabsGeoJson,
            },
            'hallym-floors': {
              type: 'geojson',
              data: floorsGeoJson,
              promoteId: 'featureId',
            },
          },
          layers: [
            { id: 'bg', type: 'background', paint: { 'background-color': '#e2e8f0' } },
            { id: 'osm-layer', type: 'raster', source: 'osm', paint: { 'raster-opacity': 0.9 } },
            {
              id: 'sat-layer',
              type: 'raster',
              source: 'sat',
              layout: { visibility: 'none' },
              paint: { 'raster-opacity': 0.96 },
            },
            {
              id: 'context-buildings-3d',
              type: 'fill-extrusion',
              source: 'context-buildings',
              paint: {
                'fill-extrusion-color': '#cbd5e1',
                'fill-extrusion-height': ['get', 'height'],
                'fill-extrusion-base': 0,
                'fill-extrusion-opacity': 0.6,
              },
            },
            {
              id: 'walk-route-line',
              type: 'line',
              source: 'walk-route',
              paint: {
                'line-color': '#03c75a',
                'line-width': 5,
                'line-dasharray': [2, 1.5],
              },
            },
            {
              id: 'sv-links-line',
              type: 'line',
              source: 'sv-links',
              paint: {
                'line-color': '#0284c7',
                'line-width': 3.5,
                'line-dasharray': [1.8, 1.5],
                'line-opacity': 0.78,
              },
            },
            // Crisp white architectural floor-divider ledges between every floor (opaque hardware Z-buffer!)
            {
              id: 'hallym-floor-slabs-3d',
              type: 'fill-extrusion',
              source: 'hallym-slabs',
              paint: {
                'fill-extrusion-base': ['get', 'base'],
                'fill-extrusion-height': ['get', 'height'],
                'fill-extrusion-color': ['get', 'color'],
                'fill-extrusion-opacity': 1,
                'fill-extrusion-vertical-gradient': false,
              },
            },
            // Per-floor interactive 3D building facades (opaque hardware Z-buffer — zero stencil clipping!)
            {
              id: 'hallym-floors-3d',
              type: 'fill-extrusion',
              source: 'hallym-floors',
              paint: {
                'fill-extrusion-base': ['get', 'base'],
                'fill-extrusion-height': ['get', 'height'],
                'fill-extrusion-color': [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  '#06b6d4',
                  ['get', 'color'],
                ],
                'fill-extrusion-opacity': 1,
                'fill-extrusion-vertical-gradient': true,
              },
            },
          ],
        },
      });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'WebGL 3D 초기화에 실패했습니다.');
      return;
    }

    map.on('error', (ev) => {
      console.warn('[HallymView 3D]', ev?.error || ev);
    });

    const bindInteractions = () => {
      // Hover ANY floor on ANY 3D building!
      map.on('mousemove', 'hallym-floors-3d', (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat || !feat.properties) return;

        const fid = String(feat.properties.featureId || '');
        if (hoveredIdRef.current && hoveredIdRef.current !== fid) {
          map.setFeatureState({ source: 'hallym-floors', id: hoveredIdRef.current }, { hover: false });
        }
        hoveredIdRef.current = fid;
        map.setFeatureState({ source: 'hallym-floors', id: fid }, { hover: true });
        map.getCanvas().style.cursor = 'pointer';

        setHoverTip({
          x: e.point.x,
          y: e.point.y,
          buildingName: String(feat.properties.buildingName || ''),
          floorLabel: String(feat.properties.floorLabel || ''),
          roomCount: Number(feat.properties.roomCount || 0),
          sampleRoom: String(feat.properties.sampleRoom || ''),
        });
      });

      map.on('mouseleave', 'hallym-floors-3d', () => {
        if (hoveredIdRef.current) {
          map.setFeatureState({ source: 'hallym-floors', id: hoveredIdRef.current }, { hover: false });
          hoveredIdRef.current = null;
        }
        map.getCanvas().style.cursor = '';
        setHoverTip(null);
      });

      // Clicking any floor opens that building & switches straight to that floor!
      map.on('click', 'hallym-floors-3d', (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat || !feat.properties) return;
        const placeId = String(feat.properties.placeId || '');
        const floorKey = String(feat.properties.floorKey || '');
        const place = placesByIdRef.current.get(placeId);
        if (place) {
          onSelectRef.current(place, floorKey || undefined);
        }
      });

      setMapReady(true);
    };

    if (map.isStyleLoaded()) {
      bindInteractions();
    } else {
      map.once('style.load', bindInteractions);
    }

    mapRef.current = map;

    return () => {
      labelMarkersRef.current.forEach((m) => m.remove());
      labelMarkersRef.current = [];
      streetMarkersRef.current.forEach((m) => m.remove());
      streetMarkersRef.current = [];
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Sync map style (Normal OSM / Satellite)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const isSat = mapStyle !== 'normal';
    map.setLayoutProperty('osm-layer', 'visibility', isSat ? 'none' : 'visible');
    map.setLayoutProperty('sat-layer', 'visibility', isSat ? 'visible' : 'none');
  }, [mapReady, mapStyle]);

  // 3. Sync per-floor 3D GeoJSON & floor divider slabs whenever selection/search/language changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const floorSrc = map.getSource('hallym-floors') as maplibregl.GeoJSONSource | undefined;
    const slabSrc = map.getSource('hallym-slabs') as maplibregl.GeoJSONSource | undefined;
    if (floorSrc) floorSrc.setData(floorsGeoJson as any);
    if (slabSrc) slabSrc.setData(slabsGeoJson as any);
  }, [mapReady, floorsGeoJson, slabsGeoJson]);

  // 4. Render floating roof labels (and searched classroom golden callout!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    labelMarkersRef.current.forEach((m) => m.remove());
    labelMarkersRef.current = [];

    for (const place of places) {
      const isSelected = selectedPlace?.id === place.id;
      const meta = CATEGORY_META[place.category];
      const localizedName = getLocalizedPlaceName(place, lang);
      const isRoomMatch = Boolean(selectedRoom && selectedRoom.building.id === place.id);
      const activeLabel =
        isSelected && activeFloorKey ? formatFloorLabel(activeFloorKey, lang) : '';

      const el = document.createElement('div');
      el.className = `hv-gl-label ${isSelected ? 'is-selected' : ''} ${!place.buildingId ? 'is-poi' : ''}`;

      if (isRoomMatch && selectedRoom) {
        el.innerHTML = `
          <div class="hv-gl-callout">🎯 ${formatFloorLabel(selectedRoom.floorKey, lang)} · ${selectedRoom.num}</div>
          <div class="hv-gl-pill is-selected">
            <span class="hv-gl-dot" style="background:${meta.color}">${place.buildingNo || meta.emoji}</span>
            <span>${localizedName}</span>
          </div>
        `;
      } else if (isSelected && activeLabel) {
        el.innerHTML = `
          <div class="hv-gl-callout is-blue">${activeLabel}</div>
          <div class="hv-gl-pill is-selected">
            <span class="hv-gl-dot" style="background:${meta.color}">${place.buildingNo || meta.emoji}</span>
            <span>${localizedName}</span>
          </div>
        `;
      } else {
        el.innerHTML = `
          <div class="hv-gl-pill">
            <span class="hv-gl-dot" style="background:${meta.color}">${place.buildingNo || meta.emoji}</span>
            <span>${localizedName}</span>
          </div>
        `;
      }

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelectRef.current(place);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([place.lng, place.lat])
        .addTo(map);
      labelMarkersRef.current.push(marker);
    }
  }, [mapReady, places, selectedPlace, selectedRoom, activeFloorKey, lang]);

  // 5. Render walking route polyline
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('walk-route') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    if (routeOrigin && selectedPlace) {
      src.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: [
                [routeOrigin.lng, routeOrigin.lat],
                [selectedPlace.lng, selectedPlace.lat],
              ],
            },
          },
        ],
      });
      const bounds = new maplibregl.LngLatBounds(
        [routeOrigin.lng, routeOrigin.lat],
        [routeOrigin.lng, routeOrigin.lat],
      );
      bounds.extend([selectedPlace.lng, selectedPlace.lat]);
      map.fitBounds(bounds, { padding: { top: 100, right: 70, bottom: 260, left: 70 }, pitch: 54 });
    } else {
      src.setData({ type: 'FeatureCollection', features: [] });
    }
  }, [mapReady, routeOrigin, selectedPlace]);

  // 6. Render GPS user location dot & flyTo on Locate-Me click
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
    if (userLocation) {
      const el = document.createElement('div');
      el.innerHTML = '<div class="hv-gps-dot"><span class="hv-gps-ring"></span></div>';
      userMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([userLocation.lng, userLocation.lat])
        .addTo(map);
    }
  }, [mapReady, userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !userLocation || userLocateTrigger === 0) return;
    map.flyTo({ center: [userLocation.lng, userLocation.lat], zoom: 18, pitch: 56, duration: 750 });
  }, [mapReady, userLocation, userLocateTrigger]);

  // 7. Smooth 3D flyTo when a building or classroom is selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedPlace || routeOrigin) return;
    map.flyTo({
      center: [selectedPlace.lng, selectedPlace.lat],
      zoom: 18.2,
      pitch: 62,
      duration: 700,
    });
  }, [mapReady, selectedPlace, routeOrigin, focusTrigger]);

  // 8. Render Street View camera pins & connected walking path
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    streetMarkersRef.current.forEach((m) => m.remove());
    streetMarkersRef.current = [];
    const linkSrc = map.getSource('sv-links') as maplibregl.GeoJSONSource | undefined;

    if (!showStreetPins || streetNodes.length === 0) {
      if (linkSrc) linkSrc.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const byId = new Map(streetNodes.map((n) => [n.id, n]));
    const lineFeatures: any[] = [];
    const drawn = new Set<string>();
    for (const node of streetNodes) {
      for (const lnk of node.links) {
        const target = byId.get(lnk.targetId);
        if (!target) continue;
        const pair = [node.id, target.id].sort().join(':');
        if (drawn.has(pair)) continue;
        drawn.add(pair);
        lineFeatures.push({
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [
              [node.lng, node.lat],
              [target.lng, target.lat],
            ],
          },
        });
      }
    }
    if (linkSrc) linkSrc.setData({ type: 'FeatureCollection', features: lineFeatures });

    for (const node of streetNodes) {
      const el = document.createElement('div');
      el.className = 'hv-map-cam-pin';
      el.title = node.title;
      el.textContent = '📷';
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelectStreetNode(node);
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([node.lng, node.lat])
        .addTo(map);
      streetMarkersRef.current.push(marker);
    }
  }, [mapReady, streetNodes, showStreetPins, onSelectStreetNode]);

  const t = UI_TEXT[lang];

  return (
    <div className="hv-map-stage">
      <div ref={containerRef} className="hv-map-canvas" />

      {webglError && (
        <div className="hv-route-banner" style={{ background: '#b91c1c' }}>
          <span>3D 지도 오류: {webglError}</span>
        </div>
      )}

      {/* Live 3D Floor Hover Tooltip */}
      {hoverTip && (
        <div
          className="hv-gl-tooltip"
          style={{
            left: Math.min(window.innerWidth - 230, hoverTip.x + 14),
            top: Math.max(70, hoverTip.y - 16),
          }}
        >
          <div className="hv-gl-tip-head">
            <strong>{hoverTip.buildingName}</strong>
            <span className="hv-gl-tip-floor">{hoverTip.floorLabel}</span>
          </div>
          <div className="hv-gl-tip-sub">
            {hoverTip.roomCount > 0
              ? `${t.view3DRoomCount(hoverTip.roomCount)}${hoverTip.sampleRoom ? ` · ${hoverTip.sampleRoom}` : ''}`
              : t.view3DHint}
          </div>
        </div>
      )}

      {/* 3D Camera Rotation Controls */}
      <div className="hv-gl-rotate-bar">
        <button
          type="button"
          title="왼쪽 회전"
          onClick={() =>
            mapRef.current?.easeTo({ bearing: (mapRef.current.getBearing() || 0) - 45, duration: 350 })
          }
        >
          <RotateCcw size={15} />
        </button>
        <button
          type="button"
          title="3D 기본 시점"
          onClick={() => mapRef.current?.easeTo({ bearing: -24, pitch: 60, duration: 400 })}
        >
          <Compass size={15} /> 3D
        </button>
        <button
          type="button"
          title="오른쪽 회전"
          onClick={() =>
            mapRef.current?.easeTo({ bearing: (mapRef.current.getBearing() || 0) + 45, duration: 350 })
          }
        >
          <RotateCw size={15} />
        </button>
      </div>
    </div>
  );
};
