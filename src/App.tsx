import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Box,
  Building2,
  Compass,
  ExternalLink,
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
import { AdminInboxModal } from './components/AdminInboxModal';
import { ApiKeyModal } from './components/ApiKeyModal';
import { ClassroomGuideModal } from './components/ClassroomGuideModal';
import { InquiryModal } from './components/InquiryModal';
import { MapStyleType, NaverMapView } from './components/NaverMapView';
import { buildPlacesForVersion, MAP_VERSIONS } from './data/campusVersions';
import {
  CampusPlace,
  CATEGORY_META,
  MapVersionId,
  MatchedRoom,
  PlaceCategory,
  RoomPatchRecord,
} from './types/campus';
import { buildNaverDirectionsUrl, calcWalkInfo, searchCampus } from './utils/campusSearch';

const STORAGE_FAV_KEY = 'hv_favorites';
const STORAGE_RECENT_KEY = 'hv_recent_queries';
const STORAGE_NCP_KEY = 'hv_naver_client_id';
const STORAGE_VERSION_KEY = 'hv_map_version';

const MAIN_GATE_COORD = { name: '한림대 정문', lat: 37.88351, lng: 127.739195 };

const CATEGORIES: Array<{ id: PlaceCategory | 'all'; label: string; emoji: string }> = [
  { id: 'all', label: '전체', emoji: '🗺️' },
  { id: 'academic', label: '강의동', emoji: '🏫' },
  { id: 'food', label: '식당·카페', emoji: '☕' },
  { id: 'convenience', label: '편의·행정', emoji: '🏪' },
  { id: 'library', label: '도서관·문화', emoji: '📚' },
  { id: 'dorm', label: '기숙사', emoji: '🏠' },
  { id: 'sports', label: '체육·의료', emoji: '⚽' },
];

export const App: React.FC = () => {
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
  const [locating, setLocating] = useState(false);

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
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminName, setAdminName] = useState<string | null>(null);
  const [openInquiryCount, setOpenInquiryCount] = useState(0);

  const [toast, setToast] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  // Load live v2 room patches + check admin session on mount
  useEffect(() => {
    refreshPatches();
    checkAdminSession().then((res) => {
      if (res.authenticated) {
        setIsAdmin(true);
        setAdminName(res.username || null);
        setOpenInquiryCount(res.openCount || 0);
      }
    });
  }, [refreshPatches]);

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

  // Keep activeFloorKey synced with selectedPlace / selectedRoom
  useEffect(() => {
    if (!selectedPlace || selectedPlace.floorGroups.length === 0) {
      setActiveFloorKey('');
      setRoomFilter('');
      return;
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
    const meta = MAP_VERSIONS.find((v) => v.id === nextVersion);
    if (meta) {
      showToast(`${meta.label} 지도로 전환했습니다.`);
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
      showToast('이 브라우저에서는 위치 정보를 지원하지 않습니다.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
        setLocating(false);
        showToast('현재 위치를 지도에 표시했습니다.');
      },
      () => {
        setLocating(false);
        showToast('위치 권한을 허용하면 내 위치에서 길찾기가 가능합니다.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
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
      showToast('위치 공유 링크가 복사되었습니다!');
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
        ? '내 위치'
        : '한림대 정문';
    return {
      originLabel,
      ...calcWalkInfo(origin, selectedPlace, selectedPlace.elevationNote),
    };
  }, [selectedPlace, routeOrigin, userLocation]);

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

  return (
    <div className="hv-app">
      {/* Fullscreen Naver Map (with instant fallback & v3 3D mode) */}
      <NaverMapView
        naverClientId={naverClientId}
        places={visiblePlaces}
        selectedPlace={selectedPlace}
        selectedRoom={selectedRoom}
        routeOrigin={routeOrigin}
        userLocation={userLocation}
        mapStyle={mapStyle}
        is3DMode={mapVersion === 'v3'}
        focusTrigger={focusTrigger}
        onSelectPlace={(p) => handleSelectResult(p, null)}
        onEngineChange={(eng, err) => {
          setMapEngine(eng);
          setMapAuthError(err);
        }}
      />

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
              placeholder="강의실(1210, A1308)·실습실·건물명·초성(ㄱㅎㄱ) 검색"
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

          <button
            type="button"
            className="hv-header-icon-btn is-inquiry"
            title="강의실·지도 오류 제보 / 문의하기"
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
            title="관리자 수신함"
            onClick={() => setShowAdminModal(true)}
          >
            <Shield size={16} />
            {openInquiryCount > 0 && <span className="hv-badge-dot">{openInquiryCount}</span>}
          </button>

          <button
            type="button"
            className="hv-header-icon-btn"
            title="강의실 번호 보는 법"
            onClick={() => setShowGuide(true)}
          >
            <HelpCircle size={17} />
          </button>

          <button
            type="button"
            className={`hv-header-icon-btn ${mapEngine === 'naver' ? 'is-naver-on' : ''}`}
            title="네이버 지도 API 키 설정"
            onClick={() => setShowApiModal(true)}
          >
            <KeyRound size={16} />
          </button>
        </div>

        {/* Map Version Switcher Bar (v1 / v2 / v3 3D) */}
        <div className="hv-version-bar">
          <div className="hv-version-pills" role="tablist" aria-label="지도 버전 선택">
            {MAP_VERSIONS.map((ver) => (
              <button
                key={ver.id}
                type="button"
                role="tab"
                aria-selected={mapVersion === ver.id}
                className={`hv-ver-pill ${mapVersion === ver.id ? 'active' : ''} ${ver.is3D ? 'is-3d' : ''}`}
                title={ver.description}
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
          <span className="hv-version-note" title={currentVersionMeta.description}>
            {currentVersionMeta.updatedAt} · {places.length}개 지점 · {totalRoomCount.toLocaleString()}호실
            {roomPatches.length > 0 && mapVersion !== 'v1' ? ` (+패치 ${roomPatches.length})` : ''}
          </span>
        </div>

        {/* Category Filter Chips */}
        <div className="hv-chip-row">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`hv-chip ${category === c.id ? 'active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              <span>{c.emoji}</span>
              <span>{c.label}</span>
            </button>
          ))}
        </div>

        {/* Live Autocomplete Dropdown */}
        {searchFocused && (
          <div className="hv-dropdown" onMouseDown={(e) => e.preventDefault()}>
            {!query.trim() && (
              <div className="hv-quick-section">
                <div className="hv-drop-label">자주 찾는 강의실·건물 빠른 검색</div>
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
                      최근 검색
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
                  일치하는 건물이나 강의실이 없습니다. (예: <code>1210</code>, <code>공학관</code>,{' '}
                  <code>도서관</code>)
                  <div style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="hv-btn-secondary"
                      onClick={() => {
                        setSearchFocused(false);
                        setInquiryTarget({ open: true, place: null, roomNum: query });
                      }}
                    >
                      <MessageSquarePlus size={14} /> 없는 강의실 제보하기
                    </button>
                  </div>
                </div>
              ) : (
                searchResults.slice(0, 14).map((item, idx) => {
                  const meta = CATEGORY_META[item.place.category];
                  return (
                    <button
                      key={`${item.place.id}-${item.room?.num || 'b'}-${idx}`}
                      type="button"
                      className="hv-drop-item"
                      onClick={() =>
                        handleSelectResult(item.place, item.room, query || item.place.name)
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
                              <strong>{item.place.name}</strong>
                              {item.place.subName && (
                                <span className="hv-sub"> ({item.place.subName})</span>
                              )}
                            </>
                          )}
                        </div>
                        <div className="hv-drop-sub">{item.matchReason}</div>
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
                닫기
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
          title="내 위치 찾기 (GPS)"
          onClick={handleLocateMe}
        >
          <LocateFixed size={19} />
        </button>
        <button
          type="button"
          className="hv-ctrl-btn"
          title={`지도 스타일 변경 (현재: ${
            mapStyle === 'normal' ? '일반' : mapStyle === 'hybrid' ? '하이브리드' : '위성'
          })`}
          onClick={cycleMapStyle}
        >
          <Layers size={19} />
        </button>
        <button
          type="button"
          className={`hv-ctrl-btn ${mapVersion === 'v3' ? 'is-active-3d' : ''}`}
          title={mapVersion === 'v3' ? '2D 일반 지도로 전환' : 'v3 3D 입체 뷰로 전환'}
          onClick={() => handleSwitchVersion(mapVersion === 'v3' ? 'v2' : 'v3')}
        >
          <Box size={18} />
        </button>
        <button
          type="button"
          className="hv-ctrl-btn"
          title="한림대 캠퍼스 중심으로"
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
        {mapEngine === 'naver' ? 'NAVER Map v3' : '폴백 지도 · 네이버 키 연결'}
      </button>

      {/* Route Banner when navigating between two campus spots */}
      {routeOrigin && selectedPlace && walkInfo && (
        <div className="hv-route-banner">
          <div className="hv-route-text">
            <Navigation size={15} />
            <span>
              <strong>{routeOrigin.name}</strong> → <strong>{selectedPlace.name}</strong> · 약{' '}
              {walkInfo.walkMeters}m (도보 {walkInfo.minutes}분)
            </span>
          </div>
          <button type="button" onClick={() => setRouteOrigin(null)} title="경로 닫기">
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
                  ? `${selectedPlace.buildingNo}관`
                  : CATEGORY_META[selectedPlace.category].emoji}
              </span>
              <div>
                <h2 className="hv-detail-title">
                  {selectedPlace.name}
                  {selectedPlace.subName && (
                    <span className="hv-detail-sub"> · {selectedPlace.subName}</span>
                  )}
                </h2>
                <div className="hv-detail-badges">
                  <span className="hv-tag">{CATEGORY_META[selectedPlace.category].label}</span>
                  {selectedPlace.floorCount > 1 && (
                    <span className="hv-tag">지상 {selectedPlace.floorCount}층</span>
                  )}
                  {selectedPlace.roomPrefix && (
                    <span className="hv-tag blue">강의실 {selectedPlace.roomPrefix}xxx</span>
                  )}
                  {selectedPlace.elevationNote && (
                    <span
                      className={`hv-tag ${
                        selectedPlace.elevationNote === '가파른 오르막' ? 'amber' : 'green'
                      }`}
                    >
                      {selectedPlace.elevationNote}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="hv-detail-head-btns">
              <button
                type="button"
                className="hv-icon-btn"
                title="이 건물 정보 오류 제보"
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
                title="즐겨찾기"
                onClick={() => toggleFavorite(selectedPlace.id)}
              >
                <Star
                  size={17}
                  fill={favorites.includes(selectedPlace.id) ? '#f59e0b' : 'none'}
                  color={favorites.includes(selectedPlace.id) ? '#f59e0b' : '#64748b'}
                />
              </button>
              <button
                type="button"
                className="hv-icon-btn"
                title="위치 링크 공유"
                onClick={handleShare}
              >
                <Share2 size={16} />
              </button>
              <button
                type="button"
                className="hv-icon-btn"
                title="닫기"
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
                  {selectedRoom.num} ({selectedRoom.floorLabel}) · {selectedRoom.name}
                </strong>
                <span>
                  {selectedPlace.name}
                  {selectedPlace.subName ? `(${selectedPlace.subName})` : ''}{' '}
                  {selectedRoom.floorLabel}에 위치한 공간입니다.
                </span>
              </div>
            </div>
          )}

          {/* Distance & Walking Time */}
          {walkInfo && (
            <div className="hv-walk-row">
              <span>
                <strong>{walkInfo.originLabel}</strong> 기준 약 <strong>{walkInfo.walkMeters}m</strong>{' '}
                · 도보 약 <strong>{walkInfo.minutes}분</strong>
              </span>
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
                  층별 강의실·실습실 안내 (
                  {selectedPlace.floorGroups.reduce((sum, g) => sum + g.rooms.length, 0)}개)
                </div>
                <input
                  type="text"
                  className="hv-room-filter"
                  placeholder="층 내 검색..."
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
                    {fg.label}
                    <span>{fg.rooms.length}</span>
                  </button>
                ))}
              </div>

              {activeFloorGroup && (
                <div className="hv-room-list">
                  {filteredFloorRooms.length === 0 ? (
                    <div className="hv-room-empty">해당 층에 일치하는 호실이 없습니다.</div>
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
                              floorLabel: activeFloorGroup.label,
                              num: rm.num || activeFloorGroup.label,
                              name: rm.name || `${activeFloorGroup.label} 호실`,
                              exact: true,
                            })
                          }
                        >
                          <div className="hv-room-info">
                            {rm.num && <code className="hv-room-num">{rm.num}</code>}
                            <span className="hv-room-name">{rm.name || '강의실'}</span>
                            {rm.isPatched && <span className="hv-patched-tag">최신패치</span>}
                          </div>
                          <button
                            type="button"
                            className="hv-room-report-btn"
                            title="이 강의실 정보 오류 제보"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInquiryTarget({
                                open: true,
                                place: selectedPlace,
                                roomNum: rm.num || rm.name,
                              });
                            }}
                          >
                            오류제보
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
            <button
              type="button"
              className="hv-btn-secondary"
              onClick={() => {
                setRouteOrigin({
                  name: selectedPlace.name,
                  lat: selectedPlace.lat,
                  lng: selectedPlace.lng,
                });
                showToast(
                  `"${selectedPlace.name}"을(를) 출발지로 설정했습니다. 도착 건물을 선택하세요!`,
                );
              }}
            >
              <Navigation size={14} /> 여기서 출발
            </button>

            <button
              type="button"
              className="hv-btn-secondary"
              onClick={() => {
                const orig = userLocation
                  ? { name: '내 위치', lat: userLocation.lat, lng: userLocation.lng }
                  : MAIN_GATE_COORD;
                setRouteOrigin(orig);
              }}
            >
              <MapPin size={14} /> {userLocation ? '내 위치서' : '정문서 경로'}
            </button>

            <a
              href={buildNaverDirectionsUrl(
                selectedPlace,
                routeOrigin || (userLocation ? { name: '내 위치', ...userLocation } : undefined),
              )}
              target="_blank"
              rel="noreferrer"
              className="hv-btn-naver"
            >
              <ExternalLink size={14} /> 네이버 길찾기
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
            showToast(k ? '네이버 지도 API 키를 적용했습니다.' : '폴백 지도로 전환했습니다.');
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
            showToast('오류 제보가 관리자 수신함에 접수되었습니다!');
            if (isAdmin) {
              setOpenInquiryCount((n) => n + 1);
            }
          }}
        />
      )}

      {showAdminModal && (
        <AdminInboxModal
          places={places}
          isAdmin={isAdmin}
          adminName={adminName}
          onAuthChange={(auth, user, count) => {
            setIsAdmin(auth);
            setAdminName(user);
            setOpenInquiryCount(count);
          }}
          onPatchesChanged={() => {
            refreshPatches();
            showToast('실시간 강의실 패치가 v2 지도에 반영되었습니다.');
          }}
          onClose={() => setShowAdminModal(false)}
        />
      )}

      {toast && <div className="hv-toast">{toast}</div>}
    </div>
  );
};

export default App;
