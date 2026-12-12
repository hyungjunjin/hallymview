import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Box,
  Building2,
  Camera,
  Check,
  Compass,
  ExternalLink,
  Globe,
  HelpCircle,
  KeyRound,
  Layers,
  LocateFixed,
  MapPin,
  MessageSquarePlus,
  Navigation,
  Search,
  Share2,
  Shield,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { checkAdminSession, fetchRoomPatches } from './api/inquiries';
import { fetchStreetViewNodes } from './api/streetview';
import { AdminPage } from './components/AdminPage';
import { ApiKeyModal } from './components/ApiKeyModal';
import { Campus3DMapView } from './components/Campus3DMapView';
import { ClassroomGuideModal } from './components/ClassroomGuideModal';
import { InquiryModal } from './components/InquiryModal';
import { MapStyleType, NaverMapView } from './components/NaverMapView';
import { StreetViewModal } from './components/StreetViewModal';
import { buildPlacesForVersion, MAP_VERSIONS } from './data/campusVersions';
import {
  formatFloorLabel,
  getLocalizedPlaceName,
  LANG_OPTIONS,
  LangCode,
  UI_TEXT,
} from './i18n/translations';
import {
  CampusPlace,
  CATEGORY_META,
  MapVersionId,
  MatchedRoom,
  PlaceCategory,
  RoomPatchRecord,
  StreetViewNode,
} from './types/campus';
import { buildNaverDirectionsUrl, calcWalkInfo, searchCampus } from './utils/campusSearch';

const STORAGE_FAV_KEY = 'hv_favorites';
const STORAGE_RECENT_KEY = 'hv_recent_queries';
const STORAGE_NCP_KEY = 'hv_naver_client_id';
const STORAGE_VERSION_KEY = 'hv_map_version';
const STORAGE_LANG_KEY = 'hv_lang';

const MAIN_GATE_COORD = { name: '한림대 정문', lat: 37.88351, lng: 127.739195 };

const CATEGORY_IDS: Array<{ id: PlaceCategory | 'all'; emoji: string }> = [
  { id: 'all', emoji: '🗺️' },
  { id: 'academic', emoji: '🏫' },
  { id: 'food', emoji: '☕' },
  { id: 'convenience', emoji: '🏪' },
  { id: 'library', emoji: '📚' },
  { id: 'dorm', emoji: '🏠' },
  { id: 'sports', emoji: '⚽' },
];

export const App: React.FC = () => {
  const [lang, setLang] = useState<LangCode>(() => {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    if (saved === 'ko' || saved === 'en' || saved === 'ja') return saved;
    return 'ko';
  });
  const [showLangMenu, setShowLangMenu] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const t = UI_TEXT[lang];
  const currentLangOption = LANG_OPTIONS.find((o) => o.code === lang) || LANG_OPTIONS[0];

  useEffect(() => {
    if (!showLangMenu) return;
    const onOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setShowLangMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowLangMenu(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [showLangMenu]);
  const envClientId = (import.meta.env.VITE_NAVER_MAP_CLIENT_ID as string | undefined) || '';
  const [naverClientId, setNaverClientId] = useState<string>(
    () => localStorage.getItem(STORAGE_NCP_KEY) || envClientId,
  );
  const [mapEngine, setMapEngine] = useState<'naver' | 'fallback'>('fallback');
  const [mapAuthError, setMapAuthError] = useState<string | undefined>();
  const [mapStyle, setMapStyle] = useState<MapStyleType>('normal');

  // Map Version selector (v1 classic / v2 2026 latest / v3 3D preview)
  const [mapVersion, setMapVersion] = useState<MapVersionId>(() => {
    const saved = localStorage.getItem(STORAGE_VERSION_KEY);
    if (saved === 'v1' || saved === 'v2' || saved === 'v3') return saved;
    return 'v2';
  });
  const [roomPatches, setRoomPatches] = useState<RoomPatchRecord[]>([]);

  const places = useMemo(
    () => buildPlacesForVersion(mapVersion, roomPatches),
    [mapVersion, roomPatches],
  );
  const currentVersionMeta = useMemo(
    () => MAP_VERSIONS.find((v) => v.id === mapVersion) || MAP_VERSIONS[0],
    [mapVersion],
  );

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');

  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<MatchedRoom | null>(null);
  const [activeFloorKey, setActiveFloorKey] = useState<string>('');
  const [roomFilter, setRoomFilter] = useState('');
  const [focusTrigger, setFocusTrigger] = useState(0);

  const [routeOrigin, setRouteOrigin] = useState<{ name: string; lat: number; lng: number } | null>(
    null,
  );
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [userLocateTrigger, setUserLocateTrigger] = useState(0);
  const [locating, setLocating] = useState(false);

  // Dedicated /map/admin route detection
  const checkIsAdminPath = () => window.location.pathname.replace(/\/+$/, '').endsWith('/admin');
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(checkIsAdminPath);

  // Street View state
  const [streetNodes, setStreetNodes] = useState<StreetViewNode[]>([]);
  const [showStreetPins, setShowStreetPins] = useState(true);
  const [activeStreetNodeId, setActiveStreetNodeId] = useState<string | null>(null);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_FAV_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [recentQueries, setRecentQueries] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_RECENT_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Modals & Admin session
  const [showGuide, setShowGuide] = useState(false);
  const [showApiModal, setShowApiModal] = useState(false);
  const [inquiryTarget, setInquiryTarget] = useState<{
    open: boolean;
    place: CampusPlace | null;
    roomNum?: string;
  }>({ open: false, place: null });
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminName, setAdminName] = useState<string | null>(null);
  const [openInquiryCount, setOpenInquiryCount] = useState(0);

  const openAdminPage = useCallback(() => {
    const adminUrl = `${import.meta.env.BASE_URL}admin`;
    window.history.pushState({}, '', adminUrl);
    setIsAdminRoute(true);
  }, []);

  const closeAdminPage = useCallback(() => {
    window.history.pushState({}, '', import.meta.env.BASE_URL);
    setIsAdminRoute(false);
  }, []);

  useEffect(() => {
    const onPop = () => setIsAdminRoute(checkIsAdminPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const [toast, setToast] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pendingFloorKeyRef = useRef<string | null>(null);

  const selectedPlace = useMemo(
    () => (selectedPlaceId ? places.find((p) => p.id === selectedPlaceId) || null : null),
    [places, selectedPlaceId],
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2500);
  }, []);

  const refreshPatches = useCallback(async () => {
    const list = await fetchRoomPatches();
    setRoomPatches(list);
  }, []);

  const refreshStreetNodes = useCallback(async () => {
    const list = await fetchStreetViewNodes();
    setStreetNodes(list);
  }, []);

  // Load live v2 room patches + street-view points + check admin session on mount
  useEffect(() => {
    refreshPatches();
    refreshStreetNodes();
    checkAdminSession().then((res) => {
      if (res.authenticated) {
        setIsAdmin(true);
        setAdminName(res.username || null);
        setOpenInquiryCount(res.openCount || 0);
      }
    });
  }, [refreshPatches, refreshStreetNodes]);

  // Sync URL query (?place=b-1&room=1210&v=v2) on initial load
  const initialSyncedRef = useRef(false);
  useEffect(() => {
    if (initialSyncedRef.current || places.length === 0) return;
    initialSyncedRef.current = true;

    const params = new URLSearchParams(window.location.search);
    const vParam = params.get('v');
    if (vParam === 'v1' || vParam === 'v2' || vParam === 'v3') {
      setMapVersion(vParam);
    }
    const placeId = params.get('place');
    const room = params.get('room');
    if (room) {
      const results = searchCampus(places, room, 'all');
      if (results[0]) {
        setSelectedPlaceId(results[0].place.id);
        setSelectedRoom(results[0].room || null);
        setQuery(room);
        return;
      }
    }
    if (placeId) {
      const found = places.find((p) => p.id === placeId);
      if (found) setSelectedPlaceId(found.id);
    }
  }, [places]);

  // Keep activeFloorKey synced with selectedPlace / selectedRoom (respect explicit 3D floor clicks)
  useEffect(() => {
    if (!selectedPlace || selectedPlace.floorGroups.length === 0) {
      setActiveFloorKey('');
      setRoomFilter('');
      pendingFloorKeyRef.current = null;
      return;
    }
    if (pendingFloorKeyRef.current) {
      const requested = pendingFloorKeyRef.current;
      pendingFloorKeyRef.current = null;
      if (selectedPlace.floorGroups.some((g) => g.floorKey === requested)) {
        setActiveFloorKey(requested);
        setRoomFilter('');
        return;
      }
    }
    if (selectedRoom && selectedRoom.building.id === selectedPlace.id) {
      const hasFloor = selectedPlace.floorGroups.some((g) => g.floorKey === selectedRoom.floorKey);
      if (hasFloor) {
        setActiveFloorKey(selectedRoom.floorKey);
        setRoomFilter('');
        return;
      }
    }
    const has1f = selectedPlace.floorGroups.find((g) => g.floorKey === '1f');
    setActiveFloorKey(has1f ? has1f.floorKey : selectedPlace.floorGroups[0].floorKey);
    setRoomFilter('');
  }, [selectedPlace, selectedRoom]);

  const searchResults = useMemo(
    () => searchCampus(places, query, category),
    [places, query, category],
  );

  const visiblePlaces = useMemo(() => {
    if (query.trim()) {
      const seen = new Set<string>();
      const uniq: CampusPlace[] = [];
      for (const r of searchResults) {
        if (!seen.has(r.place.id)) {
          seen.add(r.place.id);
          uniq.push(r.place);
        }
      }
      return uniq;
    }
    if (category === 'all') return places;
    return places.filter((p) => p.category === category);
  }, [places, query, category, searchResults]);

  const totalRoomCount = useMemo(
    () =>
      places.reduce(
        (acc, p) => acc + p.floorGroups.reduce((fAcc, g) => fAcc + g.rooms.length, 0),
        0,
      ),
    [places],
  );

  const recordRecent = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setRecentQueries((prev) => {
      const next = [clean, ...prev.filter((x) => x !== clean)].slice(0, 6);
      localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const handleSelectResult = useCallback(
    (place: CampusPlace, room?: MatchedRoom | null, queryToSave?: string) => {
      setSelectedPlaceId(place.id);
      setSelectedRoom(room || null);
      setSearchFocused(false);
      setFocusTrigger((n) => n + 1);
      if (queryToSave) recordRecent(queryToSave);
    },
    [recordRecent],
  );

  const handleSwitchVersion = (nextVersion: MapVersionId) => {
    setMapVersion(nextVersion);
    localStorage.setItem(STORAGE_VERSION_KEY, nextVersion);
    showToast(t.toasts.switchedVersion(t.versions[nextVersion].label));
  };

  const handleSelectLang = (nextLang: LangCode) => {
    setLang(nextLang);
    localStorage.setItem(STORAGE_LANG_KEY, nextLang);
    setShowLangMenu(false);
    const opt = LANG_OPTIONS.find((o) => o.code === nextLang);
    if (opt) {
      showToast(UI_TEXT[nextLang].toasts.switchedLang(opt.label));
    }
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      localStorage.setItem(STORAGE_FAV_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      showToast(t.toasts.geoUnsupported);
      return;
    }
    if (userLocation) {
      setUserLocateTrigger((n) => n + 1);
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
        setUserLocateTrigger((n) => n + 1);
        setLocating(false);
        showToast(t.toasts.locatedMe);
      },
      () => {
        setLocating(false);
        showToast(t.toasts.geoDenied);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleShare = async () => {
    if (!selectedPlace) return;
    const url = new URL(window.location.href);
    url.searchParams.set('v', mapVersion);
    url.searchParams.set('place', selectedPlace.id);
    if (selectedRoom) {
      url.searchParams.set('room', selectedRoom.num);
    } else {
      url.searchParams.delete('room');
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      showToast(t.toasts.linkCopied);
    } catch {
      showToast(url.toString());
    }
  };

  const walkInfo = useMemo(() => {
    if (!selectedPlace) return null;
    const origin = routeOrigin || userLocation || MAIN_GATE_COORD;
    const originLabel = routeOrigin
      ? routeOrigin.name
      : userLocation
        ? t.myLocation
        : t.mainGate;
    return {
      originLabel,
      ...calcWalkInfo(origin, selectedPlace, selectedPlace.elevationNote),
    };
  }, [selectedPlace, routeOrigin, userLocation, t.myLocation, t.mainGate]);

  const activeFloorGroup = useMemo(() => {
    if (!selectedPlace) return null;
    return (
      selectedPlace.floorGroups.find((g) => g.floorKey === activeFloorKey) ||
      selectedPlace.floorGroups[0] ||
      null
    );
  }, [selectedPlace, activeFloorKey]);

  const filteredFloorRooms = useMemo(() => {
    if (!activeFloorGroup) return [];
    const q = roomFilter.trim().toLowerCase();
    if (!q) return activeFloorGroup.rooms;
    return activeFloorGroup.rooms.filter(
      (r) => r.num.toLowerCase().includes(q) || r.name.toLowerCase().includes(q),
    );
  }, [activeFloorGroup, roomFilter]);

  const cycleMapStyle = () => {
    setMapStyle((cur) => (cur === 'normal' ? 'hybrid' : cur === 'hybrid' ? 'satellite' : 'normal'));
  };

  const selectedPlaceStreetNodes = useMemo(() => {
    if (!selectedPlace?.buildingId) return [];
    return streetNodes.filter((n) => n.buildingId === selectedPlace.buildingId);
  }, [selectedPlace, streetNodes]);

  // Dedicated full-screen Admin Console (/map/admin)
  if (isAdminRoute) {
    return (
      <>
        <AdminPage
          places={places}
          streetNodes={streetNodes}
          isAdmin={isAdmin}
          adminName={adminName}
          onAuthChange={(auth, user, count) => {
            setIsAdmin(auth);
            setAdminName(user);
            setOpenInquiryCount(count);
          }}
          onPatchesChanged={() => {
            refreshPatches();
          }}
          onStreetNodesChanged={refreshStreetNodes}
          onPreviewStreetNode={(id) => setActiveStreetNodeId(id)}
          onBackToMap={closeAdminPage}
        />
        {activeStreetNodeId && (
          <StreetViewModal
            nodes={streetNodes}
            initialNodeId={activeStreetNodeId}
            onClose={() => setActiveStreetNodeId(null)}
          />
        )}
      </>
    );
  }

  const handleSelectPlaceAndFloor = useCallback(
    (place: CampusPlace, floorKey?: string) => {
      if (floorKey) {
        pendingFloorKeyRef.current = floorKey;
        if (selectedPlaceId === place.id) {
          setActiveFloorKey(floorKey);
          setSelectedRoom(null);
          pendingFloorKeyRef.current = null;
          return;
        }
      }
      setSelectedPlaceId(place.id);
      setSelectedRoom(null);
      setSearchFocused(false);
      setFocusTrigger((n) => n + 1);
    },
    [selectedPlaceId],
  );

  return (
    <div className="hv-app">
      {/* v3: Real WebGL 3D Multi-Floor Footprint Map (MapLibre GL + OSM) | v1/v2: Naver / OSM 2D Map */}
      {mapVersion === 'v3' ? (
        <Campus3DMapView
          places={visiblePlaces}
          selectedPlace={selectedPlace}
          selectedRoom={selectedRoom}
          activeFloorKey={activeFloorKey}
          lang={lang}
          routeOrigin={routeOrigin}
          userLocation={userLocation}
          userLocateTrigger={userLocateTrigger}
          streetNodes={streetNodes}
          showStreetPins={showStreetPins}
          mapStyle={mapStyle}
          focusTrigger={focusTrigger}
          onSelectPlaceAndFloor={handleSelectPlaceAndFloor}
          onSelectStreetNode={(node) => setActiveStreetNodeId(node.id)}
        />
      ) : (
        <NaverMapView
          naverClientId={naverClientId}
          places={visiblePlaces}
          selectedPlace={selectedPlace}
          selectedRoom={selectedRoom}
          activeFloorKey={activeFloorKey}
          lang={lang}
          routeOrigin={routeOrigin}
          userLocation={userLocation}
          userLocateTrigger={userLocateTrigger}
          streetNodes={streetNodes}
          showStreetPins={showStreetPins}
          mapStyle={mapStyle}
          is3DMode={false}
          focusTrigger={focusTrigger}
          onSelectPlace={(p) => handleSelectResult(p, null)}
          onSelectStreetNode={(node) => setActiveStreetNodeId(node.id)}
          onEngineChange={(eng, err) => {
            setMapEngine(eng);
            setMapAuthError(err);
          }}
        />
      )}

      {/* Top Floating Search, Map Version Selector & Category Header */}
      <header className="hv-top-overlay">
        <div className="hv-search-shell">
          <div
            className="hv-brand-pill"
            onClick={() => {
              setSelectedPlaceId(null);
              setSelectedRoom(null);
              setRouteOrigin(null);
              setQuery('');
            }}
          >
            <Compass size={17} />
            <span>HallymView</span>
          </div>

          <div className="hv-search-box">
            <Search size={16} className="hv-search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder={t.searchPlaceholder}
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchResults.length > 0) {
                  e.preventDefault();
                  const first = searchResults[0];
                  handleSelectResult(first.place, first.room, query);
                } else if (e.key === 'Escape') {
                  setSearchFocused(false);
                }
              }}
            />
            {query && (
              <button
                type="button"
                className="hv-clear-btn"
                onClick={() => {
                  setQuery('');
                  setSelectedRoom(null);
                  searchInputRef.current?.focus();
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Language Picker Button & Popover (KO / EN / JP) */}
          <div className="hv-lang-wrap" ref={langMenuRef}>
            <button
              type="button"
              className={`hv-lang-btn ${showLangMenu ? 'is-open' : ''}`}
              title={t.languageLabel}
              aria-expanded={showLangMenu}
              onClick={() => setShowLangMenu((v) => !v)}
            >
              <Globe size={15} />
              <span>{currentLangOption.short}</span>
            </button>
            {showLangMenu && (
              <div className="hv-lang-menu" role="menu">
                <div className="hv-lang-menu-head">{t.languageLabel}</div>
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    role="menuitem"
                    className={`hv-lang-item ${lang === opt.code ? 'active' : ''}`}
                    onClick={() => handleSelectLang(opt.code)}
                  >
                    <span className="hv-lang-flag">{opt.flag}</span>
                    <span className="hv-lang-label">{opt.label}</span>
                    {lang === opt.code && <Check size={14} color="#03c75a" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="hv-header-icon-btn is-inquiry"
            title={t.inquiryTooltip}
            onClick={() =>
              setInquiryTarget({
                open: true,
                place: selectedPlace,
                roomNum: selectedRoom?.num || '',
              })
            }
          >
            <MessageSquarePlus size={17} />
          </button>

          <button
            type="button"
            className={`hv-header-icon-btn ${isAdmin ? 'is-admin-on' : ''}`}
            title={t.adminTooltip}
            onClick={openAdminPage}
          >
            <Shield size={16} />
            {openInquiryCount > 0 && <span className="hv-badge-dot">{openInquiryCount}</span>}
          </button>

          <button
            type="button"
            className="hv-header-icon-btn"
            title={t.guideTooltip}
            onClick={() => setShowGuide(true)}
          >
            <HelpCircle size={17} />
          </button>

          <button
            type="button"
            className={`hv-header-icon-btn ${mapEngine === 'naver' ? 'is-naver-on' : ''}`}
            title={t.apiKeyTooltip}
            onClick={() => setShowApiModal(true)}
          >
            <KeyRound size={16} />
          </button>
        </div>

        {/* Map Version Switcher Bar (v1 / v2 / v3 3D) */}
        <div className="hv-version-bar">
          <div className="hv-version-pills" role="tablist" aria-label="Map version selector">
            {MAP_VERSIONS.map((ver) => (
              <button
                key={ver.id}
                type="button"
                role="tab"
                aria-selected={mapVersion === ver.id}
                className={`hv-ver-pill ${mapVersion === ver.id ? 'active' : ''} ${ver.is3D ? 'is-3d' : ''}`}
                title={t.versions[ver.id].description}
                onClick={() => handleSwitchVersion(ver.id)}
              >
                {ver.is3D ? (
                  <Box size={12} />
                ) : ver.id === 'v2' ? (
                  <Sparkles size={12} />
                ) : null}
                <span>{ver.badge}</span>
              </button>
            ))}
          </div>
          <span className="hv-version-note" title={t.versions[currentVersionMeta.id].description}>
            {t.versions[currentVersionMeta.id].updatedAt} · {t.pointsLabel(places.length)} ·{' '}
            {t.roomsLabel(totalRoomCount)}
            {roomPatches.length > 0 && mapVersion !== 'v1'
              ? ` ${t.patchCountLabel(roomPatches.length)}`
              : ''}
          </span>
        </div>

        {/* Category Filter Chips */}
        <div className="hv-chip-row">
          {CATEGORY_IDS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`hv-chip ${category === c.id ? 'active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              <span>{c.emoji}</span>
              <span>{t.categories[c.id]}</span>
            </button>
          ))}
        </div>

        {/* Live Autocomplete Dropdown */}
        {searchFocused && (
          <div className="hv-dropdown" onMouseDown={(e) => e.preventDefault()}>
            {!query.trim() && (
              <div className="hv-quick-section">
                <div className="hv-drop-label">{t.quickSearchLabel}</div>
                <div className="hv-quick-chips">
                  {['1210', 'A1308', '8433', '23101', 'CLC', '도서관', '학식', '기숙사'].map(
                    (sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => {
                          setQuery(sample);
                          const res = searchCampus(places, sample, 'all');
                          if (res[0]) handleSelectResult(res[0].place, res[0].room, sample);
                        }}
                      >
                        {sample}
                      </button>
                    ),
                  )}
                </div>
                {recentQueries.length > 0 && (
                  <>
                    <div className="hv-drop-label" style={{ marginTop: 10 }}>
                      {t.recentSearchLabel}
                    </div>
                    <div className="hv-quick-chips">
                      {recentQueries.map((rq) => (
                        <button
                          key={rq}
                          type="button"
                          onClick={() => {
                            setQuery(rq);
                            const res = searchCampus(places, rq, 'all');
                            if (res[0]) handleSelectResult(res[0].place, res[0].room);
                          }}
                        >
                          {rq}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="hv-drop-list">
              {searchResults.length === 0 ? (
                <div className="hv-drop-empty">
                  {t.noResults}
                  <div style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="hv-btn-secondary"
                      onClick={() => {
                        setSearchFocused(false);
                        setInquiryTarget({ open: true, place: null, roomNum: query });
                      }}
                    >
                      <MessageSquarePlus size={14} /> {t.reportMissingRoom}
                    </button>
                  </div>
                </div>
              ) : (
                searchResults.slice(0, 14).map((item, idx) => {
                  const meta = CATEGORY_META[item.place.category];
                  const locPlaceName = getLocalizedPlaceName(item.place, lang);
                  return (
                    <button
                      key={`${item.place.id}-${item.room?.num || 'b'}-${idx}`}
                      type="button"
                      className="hv-drop-item"
                      onClick={() =>
                        handleSelectResult(item.place, item.room, query || locPlaceName)
                      }
                    >
                      <span className="hv-drop-badge" style={{ backgroundColor: meta.color }}>
                        {item.place.buildingNo || meta.emoji}
                      </span>
                      <div className="hv-drop-text">
                        <div className="hv-drop-name">
                          {item.room ? (
                            <>
                              <strong>{item.room.num}</strong> · {item.room.name}
                            </>
                          ) : (
                            <>
                              <strong>{locPlaceName}</strong>
                              {lang === 'ko' && item.place.subName && (
                                <span className="hv-sub"> ({item.place.subName})</span>
                              )}
                            </>
                          )}
                        </div>
                        <div className="hv-drop-sub">
                          {item.room
                            ? `${locPlaceName} · ${formatFloorLabel(item.room.floorKey, lang)}`
                            : item.matchReason}
                        </div>
                      </div>
                      {favorites.includes(item.place.id) && (
                        <Star size={14} fill="#f59e0b" color="#f59e0b" />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="hv-drop-footer">
              <button type="button" onClick={() => setSearchFocused(false)}>
                {t.close}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Right Floating Map Controls */}
      <div className="hv-map-controls">
        <button
          type="button"
          className={`hv-ctrl-btn ${locating ? 'is-busy' : ''}`}
          title={t.locateTooltip}
          onClick={handleLocateMe}
        >
          <LocateFixed size={19} />
        </button>
        <button
          type="button"
          className="hv-ctrl-btn"
          title={t.mapStyleTooltip}
          onClick={cycleMapStyle}
        >
          <Layers size={19} />
        </button>
        <button
          type="button"
          className={`hv-ctrl-btn ${mapVersion === 'v3' ? 'is-active-3d' : ''}`}
          title={mapVersion === 'v3' ? t.toggle3DTo2D : t.toggle2DTo3D}
          onClick={() => handleSwitchVersion(mapVersion === 'v3' ? 'v2' : 'v3')}
        >
          <Box size={18} />
        </button>
        <button
          type="button"
          className={`hv-ctrl-btn ${showStreetPins && streetNodes.length > 0 ? 'is-active-cam' : ''}`}
          title={
            streetNodes.length > 0
              ? showStreetPins
                ? t.streetPinsOn
                : t.streetPinsOff
              : t.streetPinsEmpty
          }
          onClick={() => {
            if (streetNodes.length === 0) {
              showToast(t.toasts.noStreetViewYet);
              return;
            }
            setShowStreetPins((v) => !v);
          }}
        >
          <Camera size={18} />
        </button>
        <button
          type="button"
          className="hv-ctrl-btn"
          title={t.campusCenterTooltip}
          onClick={() => {
            setRouteOrigin(null);
            const centerTarget =
              places.find((p) => p.id === 'v2-hsquare') ||
              places.find((p) => p.buildingId === 2) ||
              places[0];
            if (centerTarget) setSelectedPlaceId(centerTarget.id);
            setSelectedRoom(null);
            setFocusTrigger((n) => n + 1);
          }}
        >
          <Building2 size={18} />
        </button>
      </div>

      {/* Subtle Naver Map Engine Status Pill */}
      <button
        type="button"
        className={`hv-engine-pill ${mapEngine === 'naver' ? 'naver' : 'fallback'}`}
        onClick={() => setShowApiModal(true)}
      >
        <span className="dot" />
        {mapEngine === 'naver' ? t.naverEngine : t.fallbackEngine}
      </button>

      {/* Route Banner when navigating between two campus spots */}
      {routeOrigin && selectedPlace && walkInfo && (
        <div className="hv-route-banner">
          <div className="hv-route-text">
            <Navigation size={15} />
            <span>
              <strong>{routeOrigin.name}</strong> →{' '}
              <strong>{getLocalizedPlaceName(selectedPlace, lang)}</strong> ·{' '}
              {walkInfo.walkMeters}m ({walkInfo.minutes}min)
            </span>
          </div>
          <button type="button" onClick={() => setRouteOrigin(null)} title={t.close}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Selected Building / Classroom Detail Sheet */}
      {selectedPlace && (
        <section className="hv-detail-sheet">
          <div className="hv-detail-head">
            <div className="hv-detail-title-wrap">
              <span
                className="hv-detail-no"
                style={{ backgroundColor: CATEGORY_META[selectedPlace.category].color }}
              >
                {selectedPlace.buildingNo
                  ? lang === 'ko'
                    ? `${selectedPlace.buildingNo}관`
                    : `#${selectedPlace.buildingNo}`
                  : CATEGORY_META[selectedPlace.category].emoji}
              </span>
              <div>
                <h2 className="hv-detail-title">
                  {getLocalizedPlaceName(selectedPlace, lang)}
                  {lang === 'ko' && selectedPlace.subName && (
                    <span className="hv-detail-sub"> · {selectedPlace.subName}</span>
                  )}
                </h2>
                <div className="hv-detail-badges">
                  <span className="hv-tag">{t.categories[selectedPlace.category]}</span>
                  {selectedPlace.floorCount > 1 && (
                    <span className="hv-tag">{t.floorsAboveGround(selectedPlace.floorCount)}</span>
                  )}
                  {selectedPlace.roomPrefix && (
                    <span className="hv-tag blue">{t.roomPrefixTag(selectedPlace.roomPrefix)}</span>
                  )}
                  {selectedPlace.elevationNote && (
                    <span
                      className={`hv-tag ${
                        selectedPlace.elevationNote === '가파른 오르막' ? 'amber' : 'green'
                      }`}
                    >
                      {t.elevation[selectedPlace.elevationNote]}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="hv-detail-head-btns">
              <button
                type="button"
                className="hv-icon-btn"
                title={t.inquiryTooltip}
                onClick={() =>
                  setInquiryTarget({
                    open: true,
                    place: selectedPlace,
                    roomNum: selectedRoom?.num || '',
                  })
                }
              >
                <AlertCircle size={17} color="#f97316" />
              </button>
              <button
                type="button"
                className="hv-icon-btn"
                onClick={() => toggleFavorite(selectedPlace.id)}
              >
                <Star
                  size={17}
                  fill={favorites.includes(selectedPlace.id) ? '#f59e0b' : 'none'}
                  color={favorites.includes(selectedPlace.id) ? '#f59e0b' : '#64748b'}
                />
              </button>
              <button type="button" className="hv-icon-btn" onClick={handleShare}>
                <Share2 size={16} />
              </button>
              <button
                type="button"
                className="hv-icon-btn"
                title={t.close}
                onClick={() => {
                  setSelectedPlaceId(null);
                  setSelectedRoom(null);
                  setRouteOrigin(null);
                }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Highlighted Room Banner */}
          {selectedRoom && selectedRoom.building.id === selectedPlace.id && (
            <div className="hv-classroom-box">
              <MapPin size={17} />
              <div>
                <strong>
                  {selectedRoom.num} ({formatFloorLabel(selectedRoom.floorKey, lang)}) ·{' '}
                  {selectedRoom.name}
                </strong>
                <span>
                  {t.classroomBannerSub(
                    getLocalizedPlaceName(selectedPlace, lang),
                    formatFloorLabel(selectedRoom.floorKey, lang),
                  )}
                </span>
              </div>
            </div>
          )}

          {/* Distance & Walking Time */}
          {walkInfo && (
            <div className="hv-walk-row">
              <span>{t.walkFromOrigin(walkInfo.originLabel, walkInfo.walkMeters, walkInfo.minutes)}</span>
            </div>
          )}

          <p className="hv-detail-desc">{selectedPlace.description}</p>

          {selectedPlace.facilities && selectedPlace.facilities.length > 0 && (
            <div className="hv-fac-row">
              {selectedPlace.facilities.map((fac) => (
                <span key={fac} className="hv-fac-chip">
                  {fac}
                </span>
              ))}
            </div>
          )}

          {/* Interactive Floor-by-Floor Classroom Directory (from uhdiro + v2 patches) */}
          {selectedPlace.floorGroups.length > 0 && (
            <div className="hv-floors-box">
              <div className="hv-floors-head">
                <div className="hv-mini-label">
                  {t.floorsDirectory(
                    selectedPlace.floorGroups.reduce((sum, g) => sum + g.rooms.length, 0),
                  )}
                </div>
                <input
                  type="text"
                  className="hv-room-filter"
                  placeholder={t.filterInFloor}
                  value={roomFilter}
                  onChange={(e) => setRoomFilter(e.target.value)}
                />
              </div>

              <div className="hv-floor-tabs">
                {selectedPlace.floorGroups.map((fg) => (
                  <button
                    key={fg.floorKey}
                    type="button"
                    className={`hv-floor-tab ${
                      activeFloorGroup?.floorKey === fg.floorKey ? 'active' : ''
                    }`}
                    onClick={() => setActiveFloorKey(fg.floorKey)}
                  >
                    {formatFloorLabel(fg.floorKey, lang)}
                    <span>{fg.rooms.length}</span>
                  </button>
                ))}
              </div>

              {activeFloorGroup && (
                <div className="hv-room-list">
                  {filteredFloorRooms.length === 0 ? (
                    <div className="hv-room-empty">{t.noRoomsInFloor}</div>
                  ) : (
                    filteredFloorRooms.map((rm, idx) => {
                      const isHit =
                        selectedRoom &&
                        selectedRoom.building.id === selectedPlace.id &&
                        selectedRoom.num === rm.num &&
                        rm.num !== '';
                      return (
                        <div
                          key={`${rm.num}-${rm.name}-${idx}`}
                          className={`hv-room-row ${isHit ? 'is-hit' : ''}`}
                          onClick={() =>
                            setSelectedRoom({
                              building: selectedPlace,
                              floorKey: activeFloorGroup.floorKey,
                              floorLabel: formatFloorLabel(activeFloorGroup.floorKey, lang),
                              num: rm.num || formatFloorLabel(activeFloorGroup.floorKey, lang),
                              name: rm.name || formatFloorLabel(activeFloorGroup.floorKey, lang),
                              exact: true,
                            })
                          }
                        >
                          <div className="hv-room-info">
                            {rm.num && <code className="hv-room-num">{rm.num}</code>}
                            <span className="hv-room-name">{rm.name || '—'}</span>
                            {rm.isPatched && <span className="hv-patched-tag">{t.patchedTag}</span>}
                          </div>
                          <button
                            type="button"
                            className="hv-room-report-btn"
                            title={t.inquiryTooltip}
                            onClick={(e) => {
                              e.stopPropagation();
                              setInquiryTarget({
                                open: true,
                                place: selectedPlace,
                                roomNum: rm.num || rm.name,
                              });
                            }}
                          >
                            {t.reportBtn}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="hv-detail-actions">
            {selectedPlaceStreetNodes.length > 0 && (
              <button
                type="button"
                className="hv-btn-street"
                onClick={() => setActiveStreetNodeId(selectedPlaceStreetNodes[0].id)}
              >
                <Camera size={14} /> {t.streetViewBtn(selectedPlaceStreetNodes.length)}
              </button>
            )}
            <button
              type="button"
              className="hv-btn-secondary"
              onClick={() => {
                const locName = getLocalizedPlaceName(selectedPlace, lang);
                setRouteOrigin({
                  name: locName,
                  lat: selectedPlace.lat,
                  lng: selectedPlace.lng,
                });
                showToast(t.toasts.routeOriginSet(locName));
              }}
            >
              <Navigation size={14} /> {t.startHere}
            </button>

            <button
              type="button"
              className="hv-btn-secondary"
              onClick={() => {
                const orig = userLocation
                  ? { name: t.myLocation, lat: userLocation.lat, lng: userLocation.lng }
                  : { ...MAIN_GATE_COORD, name: t.mainGate };
                setRouteOrigin(orig);
              }}
            >
              <MapPin size={14} /> {userLocation ? t.routeFromMe : t.routeFromGate}
            </button>

            <a
              href={buildNaverDirectionsUrl(
                selectedPlace,
                routeOrigin || (userLocation ? { name: t.myLocation, ...userLocation } : undefined),
              )}
              target="_blank"
              rel="noreferrer"
              className="hv-btn-naver"
            >
              <ExternalLink size={14} /> {t.naverDirections}
            </a>
          </div>
        </section>
      )}

      {showGuide && (
        <ClassroomGuideModal
          onClose={() => setShowGuide(false)}
          onTryExample={(code) => {
            setQuery(code);
            const res = searchCampus(places, code, 'all');
            if (res[0]) handleSelectResult(res[0].place, res[0].room, code);
          }}
        />
      )}

      {showApiModal && (
        <ApiKeyModal
          currentKey={naverClientId}
          engine={mapEngine}
          authError={mapAuthError}
          onSave={(k) => {
            localStorage.setItem(STORAGE_NCP_KEY, k);
            setNaverClientId(k);
            showToast(k ? t.toasts.naverKeySaved : t.toasts.fallbackSwitched);
          }}
          onClose={() => setShowApiModal(false)}
        />
      )}

      {inquiryTarget.open && (
        <InquiryModal
          places={places}
          initialPlace={inquiryTarget.place}
          initialRoomNum={inquiryTarget.roomNum}
          mapVersion={mapVersion}
          onClose={() => setInquiryTarget({ open: false, place: null })}
          onSubmitted={() => {
            showToast(t.toasts.inquirySubmitted);
            if (isAdmin) {
              setOpenInquiryCount((n) => n + 1);
            }
          }}
        />
      )}

      {activeStreetNodeId && (
        <StreetViewModal
          nodes={streetNodes}
          initialNodeId={activeStreetNodeId}
          onClose={() => setActiveStreetNodeId(null)}
          onFocusOnMap={(node) => {
            if (node.buildingId) {
              setSelectedPlaceId(`b-${node.buildingId}`);
              setFocusTrigger((n) => n + 1);
            } else {
              showToast(`"${node.title}" 위치: ${node.lat.toFixed(5)}, ${node.lng.toFixed(5)}`);
            }
          }}
        />
      )}

      {toast && <div className="hv-toast">{toast}</div>}
    </div>
  );
};

export default App;
