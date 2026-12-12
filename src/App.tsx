import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Compass,
  ExternalLink,
  HelpCircle,
  KeyRound,
  Layers,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  Share2,
  Star,
  X,
} from 'lucide-react';
import { ApiKeyModal } from './components/ApiKeyModal';
import { ClassroomGuideModal } from './components/ClassroomGuideModal';
import { MapStyleType, NaverMapView } from './components/NaverMapView';
import { HALLYM_PLACES } from './data/hallymCampus';
import { CampusPlace, CATEGORY_META, ParsedClassroom, PlaceCategory } from './types/campus';
import { buildNaverDirectionsUrl, calcWalkInfo, searchCampus } from './utils/campusSearch';

const STORAGE_FAV_KEY = 'hv_favorites';
const STORAGE_RECENT_KEY = 'hv_recent_queries';
const STORAGE_NCP_KEY = 'hv_naver_client_id';

const MAIN_GATE = HALLYM_PLACES.find((p) => p.id === 'l-main-gate')!;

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

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');

  const [selectedPlace, setSelectedPlace] = useState<CampusPlace | null>(null);
  const [selectedClassroom, setSelectedClassroom] = useState<ParsedClassroom | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const [routeOrigin, setRouteOrigin] = useState<{ name: string; lat: number; lng: number } | null>(null);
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

  const [showGuide, setShowGuide] = useState(false);
  const [showApiModal, setShowApiModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  // Sync URL hash (?place=b-1) on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const placeId = params.get('place');
    const room = params.get('room');
    if (room) {
      const results = searchCampus(room, 'all');
      if (results[0]) {
        setSelectedPlace(results[0].place);
        setSelectedClassroom(results[0].classroom || null);
        setQuery(room);
        return;
      }
    }
    if (placeId) {
      const found = HALLYM_PLACES.find((p) => p.id === placeId);
      if (found) setSelectedPlace(found);
    }
  }, []);

  const searchResults = useMemo(() => searchCampus(query, category), [query, category]);

  const visiblePlaces = useMemo(() => {
    if (query.trim()) return searchResults.map((r) => r.place);
    if (category === 'all') return HALLYM_PLACES;
    return HALLYM_PLACES.filter((p) => p.category === category);
  }, [query, category, searchResults]);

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
    (place: CampusPlace, classroom?: ParsedClassroom | null, queryToSave?: string) => {
      setSelectedPlace(place);
      setSelectedClassroom(classroom || null);
      setSearchFocused(false);
      setFocusTrigger((n) => n + 1);
      if (queryToSave) recordRecent(queryToSave);
    },
    [recordRecent],
  );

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
    url.searchParams.set('place', selectedPlace.id);
    if (selectedClassroom) {
      url.searchParams.set('room', selectedClassroom.displayCode);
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
    const origin = routeOrigin || userLocation || MAIN_GATE;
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

  const cycleMapStyle = () => {
    setMapStyle((cur) => (cur === 'normal' ? 'hybrid' : cur === 'hybrid' ? 'satellite' : 'normal'));
  };

  return (
    <div className="hv-app">
      {/* Fullscreen Naver Map (with instant fallback) */}
      <NaverMapView
        naverClientId={naverClientId}
        places={visiblePlaces}
        selectedPlace={selectedPlace}
        selectedClassroom={selectedClassroom}
        routeOrigin={routeOrigin}
        userLocation={userLocation}
        mapStyle={mapStyle}
        focusTrigger={focusTrigger}
        onSelectPlace={(p) => handleSelectResult(p, null)}
        onEngineChange={(eng, err) => {
          setMapEngine(eng);
          setMapAuthError(err);
        }}
      />

      {/* Top Floating Search & Category Header (uhdiro-inspired) */}
      <header className="hv-top-overlay">
        <div className="hv-search-shell">
          <div className="hv-brand-pill" onClick={() => { setSelectedPlace(null); setRouteOrigin(null); setQuery(''); }}>
            <Compass size={18} />
            <span>HallymView</span>
          </div>

          <div className="hv-search-box">
            <Search size={17} className="hv-search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="강의실 번호(예: 1210, 8433) 또는 건물명·초성(ㄱㅎㄱ) 검색"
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
                  handleSelectResult(first.place, first.classroom, query);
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
                  setSelectedClassroom(null);
                  searchInputRef.current?.focus();
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <button
            type="button"
            className="hv-header-icon-btn"
            title="강의실 번호 보는 법"
            onClick={() => setShowGuide(true)}
          >
            <HelpCircle size={18} />
          </button>

          <button
            type="button"
            className={`hv-header-icon-btn ${mapEngine === 'naver' ? 'is-naver-on' : ''}`}
            title="네이버 지도 API 키 설정"
            onClick={() => setShowApiModal(true)}
          >
            <KeyRound size={17} />
          </button>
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
                <div className="hv-drop-label">자주 찾는 강의실·건물 빠른 테스트</div>
                <div className="hv-quick-chips">
                  {['1210', '8433', '10305', 'CLC', '도서관', '학식', '기숙사'].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => {
                        setQuery(sample);
                        const res = searchCampus(sample, 'all');
                        if (res[0]) handleSelectResult(res[0].place, res[0].classroom, sample);
                      }}
                    >
                      {sample}
                    </button>
                  ))}
                </div>
                {recentQueries.length > 0 && (
                  <>
                    <div className="hv-drop-label" style={{ marginTop: 10 }}>최근 검색</div>
                    <div className="hv-quick-chips">
                      {recentQueries.map((rq) => (
                        <button
                          key={rq}
                          type="button"
                          onClick={() => {
                            setQuery(rq);
                            const res = searchCampus(rq, 'all');
                            if (res[0]) handleSelectResult(res[0].place, res[0].classroom);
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
                  일치하는 건물이나 강의실이 없습니다. (예: <code>1210</code>, <code>공학관</code>, <code>도서관</code>)
                </div>
              ) : (
                searchResults.slice(0, 12).map((item) => {
                  const meta = CATEGORY_META[item.place.category];
                  return (
                    <button
                      key={`${item.place.id}-${item.classroom?.displayCode || ''}`}
                      type="button"
                      className="hv-drop-item"
                      onClick={() => handleSelectResult(item.place, item.classroom, query || item.place.name)}
                    >
                      <span className="hv-drop-badge" style={{ backgroundColor: meta.color }}>
                        {item.place.buildingNo || meta.emoji}
                      </span>
                      <div className="hv-drop-text">
                        <div className="hv-drop-name">
                          {item.classroom ? (
                            <>
                              <strong>{item.classroom.displayCode}</strong> · {item.place.name} ({item.classroom.floor})
                            </>
                          ) : (
                            <>
                              <strong>{item.place.name}</strong>
                              {item.place.subName && <span className="hv-sub"> ({item.place.subName})</span>}
                            </>
                          )}
                        </div>
                        <div className="hv-drop-sub">{item.matchReason}</div>
                      </div>
                      {favorites.includes(item.place.id) && <Star size={14} fill="#f59e0b" color="#f59e0b" />}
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
          title={`지도 스타일 변경 (현재: ${mapStyle === 'normal' ? '일반' : mapStyle === 'hybrid' ? '하이브리드' : '위성'})`}
          onClick={cycleMapStyle}
        >
          <Layers size={19} />
        </button>
        <button
          type="button"
          className="hv-ctrl-btn"
          title="한림대 캠퍼스 중심으로"
          onClick={() => {
            setRouteOrigin(null);
            setSelectedPlace(HALLYM_PLACES.find((p) => p.id === 'l-hsquare') || HALLYM_PLACES[0]);
            setSelectedClassroom(null);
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
              <strong>{routeOrigin.name}</strong> → <strong>{selectedPlace.name}</strong> · 약 {walkInfo.walkMeters}m (도보 {walkInfo.minutes}분)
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
                {selectedPlace.buildingNo ? `${selectedPlace.buildingNo}관` : CATEGORY_META[selectedPlace.category].emoji}
              </span>
              <div>
                <h2 className="hv-detail-title">
                  {selectedPlace.name}
                  {selectedPlace.subName && <span className="hv-detail-sub"> · {selectedPlace.subName}</span>}
                </h2>
                <div className="hv-detail-badges">
                  <span className="hv-tag">{CATEGORY_META[selectedPlace.category].label}</span>
                  {selectedPlace.roomPrefix && (
                    <span className="hv-tag blue">강의실 {selectedPlace.roomPrefix}xxx</span>
                  )}
                  {selectedPlace.elevationNote && (
                    <span className={`hv-tag ${selectedPlace.elevationNote === '가파른 오르막' ? 'amber' : 'green'}`}>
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
                title="즐겨찾기"
                onClick={() => toggleFavorite(selectedPlace.id)}
              >
                <Star
                  size={18}
                  fill={favorites.includes(selectedPlace.id) ? '#f59e0b' : 'none'}
                  color={favorites.includes(selectedPlace.id) ? '#f59e0b' : '#64748b'}
                />
              </button>
              <button type="button" className="hv-icon-btn" title="위치 링크 공유" onClick={handleShare}>
                <Share2 size={17} />
              </button>
              <button
                type="button"
                className="hv-icon-btn"
                title="닫기"
                onClick={() => {
                  setSelectedPlace(null);
                  setSelectedClassroom(null);
                  setRouteOrigin(null);
                }}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Parsed Classroom Highlight Banner */}
          {selectedClassroom && selectedClassroom.building.id === selectedPlace.id && (
            <div className="hv-classroom-box">
              <MapPin size={17} />
              <div>
                <strong>
                  {selectedClassroom.displayCode} ({selectedClassroom.floor} · {selectedClassroom.roomNo})
                </strong>
                <span>
                  {selectedPlace.name}
                  {selectedPlace.subName ? `(${selectedPlace.subName})` : ''} {selectedClassroom.floor}에 위치한 강의실입니다.
                </span>
              </div>
            </div>
          )}

          {/* Distance & Walking Time */}
          {walkInfo && (
            <div className="hv-walk-row">
              <span>
                <strong>{walkInfo.originLabel}</strong> 기준 약 <strong>{walkInfo.walkMeters}m</strong> · 도보 약{' '}
                <strong>{walkInfo.minutes}분</strong>
              </span>
            </div>
          )}

          <p className="hv-detail-desc">{selectedPlace.description}</p>

          {/* Floors & Facilities */}
          {selectedPlace.floors && selectedPlace.floors.length > 0 && (
            <div className="hv-floors-box">
              <div className="hv-mini-label">층별 안내</div>
              {selectedPlace.floors.map((f) => (
                <div key={f.floor} className="hv-floor-row">
                  <strong>{f.floor}</strong>
                  <span>{f.summary}</span>
                </div>
              ))}
            </div>
          )}

          {selectedPlace.facilities && selectedPlace.facilities.length > 0 && (
            <div className="hv-fac-row">
              {selectedPlace.facilities.map((fac) => (
                <span key={fac} className="hv-fac-chip">
                  {fac}
                </span>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="hv-detail-actions">
            <button
              type="button"
              className="hv-btn-secondary"
              onClick={() => {
                setRouteOrigin({ name: selectedPlace.name, lat: selectedPlace.lat, lng: selectedPlace.lng });
                showToast(`"${selectedPlace.name}"을(를) 출발지로 설정했습니다. 도착 건물을 선택하세요!`);
              }}
            >
              <Navigation size={15} /> 여기서 출발
            </button>

            <button
              type="button"
              className="hv-btn-secondary"
              onClick={() => {
                const orig = userLocation
                  ? { name: '내 위치', lat: userLocation.lat, lng: userLocation.lng }
                  : { name: '한림대 정문', lat: MAIN_GATE.lat, lng: MAIN_GATE.lng };
                setRouteOrigin(orig);
              }}
            >
              <MapPin size={15} /> {userLocation ? '내 위치서 경로' : '정문서 경로'}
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
              <ExternalLink size={15} /> 네이버 지도 길찾기
            </a>
          </div>
        </section>
      )}

      {showGuide && (
        <ClassroomGuideModal
          onClose={() => setShowGuide(false)}
          onTryExample={(code) => {
            setQuery(code);
            const res = searchCampus(code, 'all');
            if (res[0]) handleSelectResult(res[0].place, res[0].classroom, code);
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

      {toast && <div className="hv-toast">{toast}</div>}
    </div>
  );
};

export default App;
