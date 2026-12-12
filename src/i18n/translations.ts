import { CampusPlace, MapVersionId, PlaceCategory } from '../types/campus';

export type LangCode = 'ko' | 'en' | 'ja';

export const LANG_OPTIONS: Array<{ code: LangCode; short: string; label: string; flag: string }> = [
  { code: 'ko', short: 'KO', label: '한국어', flag: '🇰🇷' },
  { code: 'en', short: 'EN', label: 'English', flag: '🇺🇸' },
  { code: 'ja', short: 'JP', label: '日本語', flag: '🇯🇵' },
];

export const UI_TEXT: Record<
  LangCode,
  {
    searchPlaceholder: string;
    languageLabel: string;
    inquiryTooltip: string;
    adminTooltip: string;
    guideTooltip: string;
    apiKeyTooltip: string;
    locateTooltip: string;
    mapStyleTooltip: string;
    toggle3DTo2D: string;
    toggle2DTo3D: string;
    streetPinsOn: string;
    streetPinsOff: string;
    streetPinsEmpty: string;
    campusCenterTooltip: string;
    quickSearchLabel: string;
    recentSearchLabel: string;
    noResults: string;
    reportMissingRoom: string;
    close: string;
    naverEngine: string;
    fallbackEngine: string;
    walkFromOrigin: (origin: string, meters: number, min: number) => string;
    myLocation: string;
    mainGate: string;
    startHere: string;
    routeFromMe: string;
    routeFromGate: string;
    naverDirections: string;
    streetViewBtn: (count: number) => string;
    floorsDirectory: (count: number) => string;
    filterInFloor: string;
    noRoomsInFloor: string;
    patchedTag: string;
    reportBtn: string;
    classroomBannerSub: (building: string, floor: string) => string;
    floorsAboveGround: (n: number) => string;
    roomPrefixTag: (prefix: string) => string;
    pointsLabel: (count: number) => string;
    roomsLabel: (count: number) => string;
    patchCountLabel: (count: number) => string;
    view3DTitle: string;
    view3DHint: string;
    view3DRoomCount: (n: number) => string;
    view3DMatchedBadge: (num: string) => string;
    view3DHide: string;
    view3DShow: string;
    categories: Record<PlaceCategory | 'all', string>;
    elevation: Record<'평지' | '완만한 오르막' | '가파른 오르막', string>;
    versions: Record<MapVersionId, { label: string; updatedAt: string; description: string }>;
    toasts: {
      switchedVersion: (label: string) => string;
      switchedLang: (label: string) => string;
      geoUnsupported: string;
      locatedMe: string;
      geoDenied: string;
      linkCopied: string;
      routeOriginSet: (name: string) => string;
      noStreetViewYet: string;
      inquirySubmitted: string;
      naverKeySaved: string;
      fallbackSwitched: string;
    };
  }
> = {
  ko: {
    searchPlaceholder: '강의실(1210, A1308)·실습실·건물명·초성(ㄱㅎㄱ) 검색',
    languageLabel: '언어 선택',
    inquiryTooltip: '강의실·지도 오류 제보 / 문의하기',
    adminTooltip: '관리자 모드 (/map/admin)',
    guideTooltip: '강의실 번호 보는 법',
    apiKeyTooltip: '네이버 지도 API 키 설정',
    locateTooltip: '내 위치로 이동 (GPS)',
    mapStyleTooltip: '지도 스타일 변경',
    toggle3DTo2D: '2D 일반 지도로 전환',
    toggle2DTo3D: 'v3 3D 입체 지도로 전환',
    streetPinsOn: '거리뷰 핀 숨기기',
    streetPinsOff: '거리뷰 핀 표시',
    streetPinsEmpty: '등록된 거리뷰 없음 (관리자 모드에서 업로드)',
    campusCenterTooltip: '한림대 캠퍼스 중심으로',
    quickSearchLabel: '자주 찾는 강의실·건물 빠른 검색',
    recentSearchLabel: '최근 검색',
    noResults: '일치하는 건물이나 강의실이 없습니다. (예: 1210, 공학관, 도서관)',
    reportMissingRoom: '없는 강의실 제보하기',
    close: '닫기',
    naverEngine: 'NAVER Map v3',
    fallbackEngine: 'OSM 지도 · 네이버 키 연결',
    walkFromOrigin: (o, m, min) => `${o} 기준 약 ${m}m · 도보 약 ${min}분`,
    myLocation: '내 위치',
    mainGate: '한림대 정문',
    startHere: '여기서 출발',
    routeFromMe: '내 위치서',
    routeFromGate: '정문서 경로',
    naverDirections: '네이버 길찾기',
    streetViewBtn: (c) => `거리뷰 (${c})`,
    floorsDirectory: (c) => `층별 강의실·실습실 안내 (${c}개)`,
    filterInFloor: '층 내 검색...',
    noRoomsInFloor: '해당 층에 일치하는 호실이 없습니다.',
    patchedTag: '최신패치',
    reportBtn: '오류제보',
    classroomBannerSub: (b, f) => `${b} ${f}에 위치한 공간입니다.`,
    floorsAboveGround: (n) => `지상 ${n}층`,
    roomPrefixTag: (p) => `강의실 ${p}xxx`,
    pointsLabel: (c) => `${c}개 지점`,
    roomsLabel: (c) => `${c.toLocaleString()}호실`,
    patchCountLabel: (c) => `(+패치 ${c})`,
    view3DTitle: '3D 입체 층별 뷰',
    view3DHint: '층을 올리거나 클릭하면 해당 층 정보가 열립니다',
    view3DRoomCount: (n) => `${n}개 호실`,
    view3DMatchedBadge: (num) => `검색됨 · ${num}`,
    view3DHide: '접기',
    view3DShow: '3D 펼치기',
    categories: {
      all: '전체',
      academic: '강의동',
      food: '식당·카페',
      convenience: '편의·행정',
      library: '도서관·문화',
      dorm: '기숙사',
      sports: '체육·의료',
      landmark: '정문·광장',
    },
    elevation: {
      평지: '평지',
      '완만한 오르막': '완만한 오르막',
      '가파른 오르막': '가파른 오르막',
    },
    versions: {
      v2: {
        label: 'v2 · 2026 최신 캠퍼스',
        updatedAt: '2026.12 업데이트',
        description: '최신 강의실·도헌글로벌스쿨·교내 카페/편의점·관리자 실시간 수정 패치 반영',
      },
      v1: {
        label: 'v1 · uhdiro 클래식',
        updatedAt: '2024 원본 기준',
        description: 'Nohgh/uhdiro 기반 37개 건물·1,350개 층별 강의실 원본 데이터',
      },
      v3: {
        label: 'v3 · 3D 입체 캠퍼스',
        updatedAt: '3D 층별 뷰',
        description: 'v2 최신 데이터 + 층별 3D 입체 건물 스택 & 강의실 층 하이라이트',
      },
    },
    toasts: {
      switchedVersion: (l) => `${l} 지도로 전환했습니다.`,
      switchedLang: (l) => `언어가 ${l}(으)로 변경되었습니다.`,
      geoUnsupported: '이 브라우저에서는 위치 정보를 지원하지 않습니다.',
      locatedMe: '현재 위치로 지도를 이동했습니다.',
      geoDenied: '위치 권한을 허용하면 내 위치로 이동 및 길찾기가 가능합니다.',
      linkCopied: '위치 공유 링크가 복사되었습니다!',
      routeOriginSet: (n) => `"${n}"을(를) 출발지로 설정했습니다. 도착 건물을 선택하세요!`,
      noStreetViewYet: '등록된 거리뷰 사진이 없습니다. 관리자 모드(/map/admin)에서 사진을 올려보세요!',
      inquirySubmitted: '오류 제보가 관리자 수신함에 접수되었습니다!',
      naverKeySaved: '네이버 지도 API 키를 적용했습니다.',
      fallbackSwitched: 'OSM 지도로 전환했습니다.',
    },
  },
  en: {
    searchPlaceholder: 'Search room (1210, A1308), lab, or building...',
    languageLabel: 'Language',
    inquiryTooltip: 'Report room/map error',
    adminTooltip: 'Admin Console (/map/admin)',
    guideTooltip: 'How to read room numbers',
    apiKeyTooltip: 'Naver Map API Key',
    locateTooltip: 'Center on My Location (GPS)',
    mapStyleTooltip: 'Switch map style',
    toggle3DTo2D: 'Switch to 2D Map',
    toggle2DTo3D: 'Switch to v3 3D Map',
    streetPinsOn: 'Hide Street View pins',
    streetPinsOff: 'Show Street View pins',
    streetPinsEmpty: 'No Street View photos yet (upload in /map/admin)',
    campusCenterTooltip: 'Center on Hallym Campus',
    quickSearchLabel: 'Popular Rooms & Buildings',
    recentSearchLabel: 'Recent Searches',
    noResults: 'No matching buildings or rooms found. (e.g. 1210, Engineering, Library)',
    reportMissingRoom: 'Report a missing room',
    close: 'Close',
    naverEngine: 'NAVER Map v3',
    fallbackEngine: 'OSM Map · Connect Naver Key',
    walkFromOrigin: (o, m, min) => `From ${o}: ~${m}m · ~${min} min walk`,
    myLocation: 'My Location',
    mainGate: 'Hallym Main Gate',
    startHere: 'Start Here',
    routeFromMe: 'From Me',
    routeFromGate: 'From Gate',
    naverDirections: 'Naver Directions',
    streetViewBtn: (c) => `Street View (${c})`,
    floorsDirectory: (c) => `Floor-by-Floor Directory (${c} rooms)`,
    filterInFloor: 'Filter floor...',
    noRoomsInFloor: 'No rooms match on this floor.',
    patchedTag: 'Updated',
    reportBtn: 'Report',
    classroomBannerSub: (b, f) => `Located on ${f} of ${b}.`,
    floorsAboveGround: (n) => `${n} Floors`,
    roomPrefixTag: (p) => `Rooms ${p}xxx`,
    pointsLabel: (c) => `${c} spots`,
    roomsLabel: (c) => `${c.toLocaleString()} rooms`,
    patchCountLabel: (c) => `(+${c} patches)`,
    view3DTitle: 'Interactive 3D Floor Stack',
    view3DHint: 'Hover or click any floor to inspect rooms',
    view3DRoomCount: (n) => `${n} rooms`,
    view3DMatchedBadge: (num) => `Found · ${num}`,
    view3DHide: 'Hide',
    view3DShow: 'Show 3D',
    categories: {
      all: 'All',
      academic: 'Academic',
      food: 'Food & Cafe',
      convenience: 'Services',
      library: 'Library & Hall',
      dorm: 'Dormitory',
      sports: 'Sports & Med',
      landmark: 'Landmarks',
    },
    elevation: {
      평지: 'Flat',
      '완만한 오르막': 'Gentle Slope',
      '가파른 오르막': 'Steep Hill',
    },
    versions: {
      v2: {
        label: 'v2 · 2026 Latest',
        updatedAt: 'Updated 2026.12',
        description: 'Latest classrooms, Doheon Global School, campus cafes/stores & live admin patches',
      },
      v1: {
        label: 'v1 · uhdiro Classic',
        updatedAt: '2024 Baseline',
        description: 'Original 37 buildings & 1,350 floor-by-floor rooms from Nohgh/uhdiro',
      },
      v3: {
        label: 'v3 · 3D Campus',
        updatedAt: '3D Floor View',
        description: 'v2 data + 3D stacked-floor buildings & interactive room floor highlight',
      },
    },
    toasts: {
      switchedVersion: (l) => `Switched to ${l}.`,
      switchedLang: (l) => `Language changed to ${l}.`,
      geoUnsupported: 'Geolocation is not supported in this browser.',
      locatedMe: 'Centered map on your current location.',
      geoDenied: 'Allow location permission to center on your GPS position.',
      linkCopied: 'Shareable location link copied!',
      routeOriginSet: (n) => `Set "${n}" as starting point. Select a destination!`,
      noStreetViewYet: 'No Street View photos uploaded yet. Upload in /map/admin!',
      inquirySubmitted: 'Your report has been sent to the admin inbox!',
      naverKeySaved: 'Naver Map API key applied.',
      fallbackSwitched: 'Switched to OSM Map.',
    },
  },
  ja: {
    searchPlaceholder: '教室番号(1210, A1308)・建物名で検索...',
    languageLabel: '言語選択',
    inquiryTooltip: '教室・地図の誤りを報告',
    adminTooltip: '管理者モード (/map/admin)',
    guideTooltip: '教室番号の見方',
    apiKeyTooltip: 'Naver地図 APIキー設定',
    locateTooltip: '現在地へ移動 (GPS)',
    mapStyleTooltip: '地図スタイル切替',
    toggle3DTo2D: '2D通常地図へ切替',
    toggle2DTo3D: 'v3 3D立体地図へ切替',
    streetPinsOn: 'ストリートビューピン非表示',
    streetPinsOff: 'ストリートビューピン表示',
    streetPinsEmpty: '登録済みの写真がありません (/map/adminで登録)',
    campusCenterTooltip: '翰林大学キャンパス中心へ',
    quickSearchLabel: 'よく検索される教室・建物',
    recentSearchLabel: '最近の検索',
    noResults: '一致する建物や教室が見つかりません。(例: 1210, 工学館, 図書館)',
    reportMissingRoom: '見つからない教室を報告',
    close: '閉じる',
    naverEngine: 'NAVER Map v3',
    fallbackEngine: 'OSM地図 · Naverキー接続',
    walkFromOrigin: (o, m, min) => `${o}から約${m}m · 徒歩約${min}分`,
    myLocation: '現在地',
    mainGate: '翰林大学 正門',
    startHere: 'ここから出発',
    routeFromMe: '現在地から',
    routeFromGate: '正門から',
    naverDirections: 'Naver経路案内',
    streetViewBtn: (c) => `ストリートビュー (${c})`,
    floorsDirectory: (c) => `階別 教室・実習室案内 (${c}室)`,
    filterInFloor: '階内検索...',
    noRoomsInFloor: 'この階に一致する部屋がありません。',
    patchedTag: '最新修正',
    reportBtn: '誤り報告',
    classroomBannerSub: (b, f) => `${b}の${f}にある部屋です。`,
    floorsAboveGround: (n) => `地上${n}階`,
    roomPrefixTag: (p) => `教室 ${p}xxx`,
    pointsLabel: (c) => `${c}地点`,
    roomsLabel: (c) => `${c.toLocaleString()}室`,
    patchCountLabel: (c) => `(+パッチ${c})`,
    view3DTitle: '3D 立体フロアビュー',
    view3DHint: '階にカーソルを合わせるかクリックすると詳細が表示されます',
    view3DRoomCount: (n) => `${n}室`,
    view3DMatchedBadge: (num) => `検索一致 · ${num}`,
    view3DHide: '折りたたむ',
    view3DShow: '3D展開',
    categories: {
      all: 'すべて',
      academic: '講義棟',
      food: '食堂・カフェ',
      convenience: '施設・行政',
      library: '図書館・文化',
      dorm: '学生寮',
      sports: '体育・医療',
      landmark: '正門・広場',
    },
    elevation: {
      평지: '平坦',
      '완만한 오르막': '緩やかな坂',
      '가파른 오르막': '急な坂',
    },
    versions: {
      v2: {
        label: 'v2 · 2026 最新キャンパス',
        updatedAt: '2026.12 更新',
        description: '最新教室・道憲グローバルスクール・学内カフェ/コンビニ・管理者パッチ反映',
      },
      v1: {
        label: 'v1 · uhdiro クラシック',
        updatedAt: '2024 原本基準',
        description: 'Nohgh/uhdiro基準 37棟・1,350室の階別原本データ',
      },
      v3: {
        label: 'v3 · 3D 立体キャンパス',
        updatedAt: '3Dフロアビュー',
        description: 'v2最新データ + 階別3D立体建物スタック＆教室階ハイライト',
      },
    },
    toasts: {
      switchedVersion: (l) => `${l}に切り替えました。`,
      switchedLang: (l) => `言語を${l}に変更しました。`,
      geoUnsupported: 'このブラウザは位置情報に対応していません。',
      locatedMe: '現在地へ地図を移動しました。',
      geoDenied: '位置情報の許可を有効にすると現在地へ移動できます。',
      linkCopied: '共有リンクをコピーしました！',
      routeOriginSet: (n) => `「${n}」を出発地に設定しました。目的地を選んでください！`,
      noStreetViewYet: 'ストリートビュー写真がありません。管理者モード(/map/admin)で追加してください。',
      inquirySubmitted: 'ご報告が管理者受信箱に送信されました！',
      naverKeySaved: 'Naver地図APIキーを適用しました。',
      fallbackSwitched: 'OSM地図に切り替えました。',
    },
  },
};

// Building names in English & Japanese by buildingId or extra POI id
const PLACE_I18N: Record<string, { en: string; ja: string }> = {
  'b-1': { en: 'Engineering Hall (Seongho)', ja: '工学館 (星湖館)' },
  'b-2': { en: 'Main Admin & Humanities 1 (Yeonam)', ja: '大学本部・人文1館 (燕岩館)' },
  'b-3': { en: 'Medicine Hall', ja: '医学館' },
  'b-4': { en: 'Humanities 2 (Danjae)', ja: '人文2館 (丹斎館)' },
  'b-5': { en: 'Admin Annex (Bangye)', ja: '大学本部別館 (磻渓館)' },
  'b-6': { en: 'Laboratory Animal Center', ja: '実験動物センター' },
  'b-7': { en: 'Natural Science Hall (Yulgok)', ja: '自然科学館 (栗谷館)' },
  'b-8': { en: 'Life Science Hall', ja: '生命科学館' },
  'b-9': { en: 'Campus Life Center (CLC)', ja: 'キャンパスライフセンター (CLC)' },
  'b-10': { en: 'Social & Business 1 (Dasan)', ja: '社会・経営1館 (茶山館)' },
  'b-11': { en: 'Ilsong Art Hall', ja: '一松アートホール' },
  'b-12': { en: 'Business Incubation Center', ja: '創業保育センター' },
  'b-13': { en: 'Social & Business 2 (Damheon)', ja: '社会・経営2館 (湛軒館)' },
  'b-14': { en: 'International Hall', ja: '国際館' },
  'b-15': { en: 'International Conference Hall', ja: '国際会議館' },
  'b-16': { en: 'General Education Hall', ja: '基礎教育館' },
  'b-17': { en: 'Ilsong Memorial Library', ja: '一松記念図書館 (中央図書館)' },
  'b-18': { en: 'Recreation Center', ja: 'レクリエーションセンター' },
  'b-19': { en: 'ROTC Building', ja: '学軍団 (ROTC)' },
  'b-20': { en: 'Indoor Tennis Court', ja: '屋内テニスコート' },
  'b-21': { en: 'Medical & Bio Convergence Institute', ja: '医療バイオ融合研究院' },
  'b-22': { en: 'Industry-Academic Cooperation Hall', ja: '産学協力館' },
  'b-23': { en: 'Doheon Global School', ja: '道憲グローバルスクール' },
  'b-24': { en: 'Student Dormitory 1', ja: '学生生活館 1号館' },
  'b-25': { en: 'Student Dormitory 2', ja: '学生生活館 2号館' },
  'b-26': { en: 'Student Dormitory 3', ja: '学生生活館 3号館' },
  'b-27': { en: 'Student Dormitory 4', ja: '学生生活館 4号館' },
  'b-28': { en: 'Student Dormitory 5', ja: '学生生活館 5号館' },
  'b-29': { en: 'Student Dormitory 6', ja: '学生生活館 6号館' },
  'b-30': { en: 'Student Dormitory 7', ja: '学生生活館 7号館' },
  'b-31': { en: 'Student Dormitory 8', ja: '学生生活館 8号館' },
  'b-32': { en: 'Sports Equipment Storage', ja: '体育機材室' },
  'b-33': { en: 'H Stadium', ja: 'Hスタジアム' },
  'b-34': { en: 'Ilsong Stadium (Main Field)', ja: '一松スタジアム (大運動場)' },
  'b-35': { en: 'Ssireum Arena', ja: 'シルム場' },
  'b-36': { en: 'Greenhouse', ja: '温室' },
  'b-37': { en: 'Chuncheon Sacred Heart Hospital', ja: '春川聖心病院' },
  'v2-main-gate': { en: 'Hallym University Main Gate', ja: '翰林大学 正門' },
  'v2-hsquare': { en: 'H SQUARE (Central Plaza)', ja: 'H SQUARE (中央広場)' },
  'v2-student-cafeteria': { en: 'Student Cafeteria (CLC 1F)', ja: '学生食堂 (CLC 1階)' },
  'v2-faculty-cafeteria': { en: 'Faculty Cafeteria', ja: '教職員食堂' },
  'v2-bluepot-main': { en: 'BluePot Cafe (Main Hall)', ja: 'ブルーポット (本館店)' },
  'v2-bluepot-soc': { en: 'BluePot Cafe (Social Hall)', ja: 'ブルーポット (社会経営館店)' },
  'v2-cafe1847': { en: 'Cafe 1847 (Life Science)', ja: 'カフェ1847 (生命科学館)' },
  'v2-gs25-1': { en: 'GS25 Convenience Store #1 (CLC)', ja: 'GS25 コンビニ1号店 (CLC)' },
  'v2-gs25-2': { en: 'GS25 Convenience Store #2 (Science)', ja: 'GS25 コンビニ2号店 (自然館)' },
  'v2-wooribank': { en: 'Woori Bank Branch / ATM', ja: 'ウリィ銀行 出張所 / ATM' },
};

export function getLocalizedPlaceName(place: CampusPlace, lang: LangCode): string {
  if (lang === 'ko') return place.name;
  const hit = PLACE_I18N[place.id];
  if (hit) return hit[lang];
  return place.name;
}

export function getPlaceExtraAliases(placeId: string): string[] {
  const hit = PLACE_I18N[placeId];
  if (!hit) return [];
  return [hit.en, hit.ja];
}

export function formatFloorLabel(floorKey: string, lang: LangCode): string {
  const k = floorKey.toLowerCase();
  if (k.startsWith('b')) {
    const n = k.slice(1);
    return lang === 'ja' ? `地下${n}階` : `B${n}`;
  }
  if (k.endsWith('f')) {
    const n = k.slice(0, -1);
    if (lang === 'en') return `${n}F`;
    if (lang === 'ja') return `${n}階`;
    return `${n}층`;
  }
  return floorKey.toUpperCase();
}
