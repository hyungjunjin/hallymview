import rawBuildings from './raw/uhdiro-buildings.json';
import rawClassrooms from './raw/uhdiro-classrooms.json';
import {
  CampusPlace,
  FloorGroup,
  MapVersionId,
  MapVersionMeta,
  PlaceCategory,
  RoomItem,
  RoomPatchRecord,
} from '../types/campus';

export const HALLYM_CENTER = {
  lat: 37.88612,
  lng: 127.73835,
};

export const MAP_VERSIONS: MapVersionMeta[] = [
  {
    id: 'v2',
    badge: 'v2',
    label: 'v2 · 2026 최신 캠퍼스 (추천)',
    updatedAt: '2026.12 업데이트',
    description: '최신 강의실·도헌글로벌스쿨·교내 카페/편의점·관리자 실시간 수정 패치 반영',
  },
  {
    id: 'v1',
    badge: 'v1',
    label: 'v1 · uhdiro 클래식 (원본)',
    updatedAt: '2024 원본 기준',
    description: 'Nohgh/uhdiro 기반 37개 건물·1,350개 층별 강의실 원본 데이터',
  },
  {
    id: 'v3',
    badge: 'v3 3D',
    label: 'v3 · 3D 캠퍼스 뷰 (Beta)',
    updatedAt: '3D 프리뷰',
    description: 'v2 최신 데이터 + 층수 기반 3D 입체 건물 핀 & 아이소메트릭 시점 프리뷰',
    is3D: true,
  },
];

const BUILDING_EXTRA: Record<
  number,
  {
    subName?: string;
    category: PlaceCategory;
    roomPrefix?: string;
    aliases: string[];
    elevationNote: CampusPlace['elevationNote'];
    description: string;
    facilities?: string[];
  }
> = {
  1: {
    subName: '성호관',
    category: 'academic',
    roomPrefix: '1',
    aliases: ['1관', '공학관', '성호관', '정보과학대학', 'SW빌리지', '소프트웨어빌리지', '컴공', 'AI'],
    elevationNote: '완만한 오르막',
    description: '정보과학대학·소프트웨어융합대학 주요 강의실, 전산실습실, SW중심대학사업단이 위치한 1관(공학관)입니다.',
    facilities: ['소프트웨어빌리지', 'SW캡스톤디자인실', '전산실습실'],
  },
  2: {
    subName: '연암관',
    category: 'academic',
    roomPrefix: '2',
    aliases: ['2관', '본관', '대학본부', '인문1관', '연암관'],
    elevationNote: '완만한 오르막',
    description: '대학본부 행정부서와 인문대학 주요 강의실이 위치한 2관(대학본부·인문1관)입니다.',
    facilities: ['교무처·학생처', 'H SQUARE 인접', '블루포트 인접'],
  },
  3: {
    subName: '3관',
    category: 'academic',
    roomPrefix: '3',
    aliases: ['3관', '의학관', '의대', '간호대'],
    elevationNote: '평지',
    description: '의과대학·간호대학 강의실과 의학 실습실이 위치한 3관입니다.',
  },
  4: {
    subName: '단재관',
    category: 'academic',
    roomPrefix: '4',
    aliases: ['4관', '인문2관', '단재관'],
    elevationNote: '완만한 오르막',
    description: '인문1관 옆에 연결된 인문·어학 계열 강의동(4관)입니다.',
  },
  5: {
    subName: '반계관',
    category: 'academic',
    roomPrefix: '5',
    aliases: ['5관', '본부별관', '대학본부별관', '반계관'],
    elevationNote: '완만한 오르막',
    description: '대학본부 우측 행정지원 및 세미나·강의 공간(5관)입니다.',
    facilities: ['교직원식당 인접'],
  },
  6: {
    category: 'academic',
    aliases: ['6관', '실험동물센터'],
    elevationNote: '완만한 오르막',
    description: '의학·생명 연구용 실험동물센터(6관)입니다.',
  },
  7: {
    subName: '율곡관',
    category: 'academic',
    roomPrefix: '7',
    aliases: ['7관', '자연과학관', '자연관', '율곡관', '자연대'],
    elevationNote: '완만한 오르막',
    description: '자연과학대학 강의실과 실험실이 모인 7관(자연과학관)입니다.',
    facilities: ['GS25 2호점 인접'],
  },
  8: {
    subName: '8관',
    category: 'academic',
    roomPrefix: '8',
    aliases: ['8관', '생명과학관', '생명관', '바이오'],
    elevationNote: '평지',
    description: '생명과학·바이오·식품영양 강의실 및 실험실이 위치한 8관입니다.',
    facilities: ['카페 1847', '생명의 숲'],
  },
  9: {
    subName: 'CLC · 학생복지관',
    category: 'convenience',
    roomPrefix: '9',
    aliases: ['9관', 'CLC', '씨엘씨', '학생회관', '학생복지관', '학식', '서점', '우체국'],
    elevationNote: '완만한 오르막',
    description: '학생식당, GS25, 구내서점, 브레댄코, 우편취급국, 동아리실이 모인 Campus Life Center입니다.',
    facilities: ['학생식당', 'GS25 1호점', '브레댄코', '구내서점', '우편취급국', '동아리실'],
  },
  10: {
    subName: '다산관',
    category: 'academic',
    roomPrefix: '10',
    aliases: ['10관', '사회경영1관', '사경1관', '다산관', '경영관'],
    elevationNote: '가파른 오르막',
    description: '경영대학 및 사회과학대학 핵심 강의실이 있는 10관(다산관)입니다.',
  },
  11: {
    subName: '대강당',
    category: 'library',
    roomPrefix: '11',
    aliases: ['11관', '일송아트홀', '아트홀', '강당', '공연장'],
    elevationNote: '완만한 오르막',
    description: '대규모 행사·특강·공연이 열리는 일송아트홀입니다.',
  },
  12: {
    category: 'academic',
    aliases: ['12관', '창업보육센터', '창업센터'],
    elevationNote: '평지',
    description: '학생 창업 지원 및 입주 기업 공간이 있는 창업보육센터입니다.',
  },
  13: {
    subName: '담헌관',
    category: 'academic',
    roomPrefix: '13',
    aliases: ['13관', '사회경영2관', '사경2관', '담헌관', '미디어스쿨'],
    elevationNote: '가파른 오르막',
    description: '미디어스쿨·법학·정치행정 계열 강의실이 있는 13관(담헌관)입니다.',
    facilities: ['블루포트 사경관점 인접', '미디어 스튜디오'],
  },
  14: {
    subName: '국제교육관',
    category: 'academic',
    roomPrefix: '14',
    aliases: ['14관', '국제관', '국제교육관', '글로벌'],
    elevationNote: '완만한 오르막',
    description: '글로벌학부 및 국제처·어학 교육 강의실이 있는 14관입니다.',
  },
  15: {
    category: 'library',
    roomPrefix: '15',
    aliases: ['15관', '국제회의관', '컨퍼런스'],
    elevationNote: '평지',
    description: '정문 인근 국제학술회의장 및 대형 세미나 공간(15관)입니다.',
    facilities: ['우리은행 출장소 인접'],
  },
  16: {
    category: 'academic',
    roomPrefix: '16',
    aliases: ['16관', '기초교육관', '교양관'],
    elevationNote: '가파른 오르막',
    description: '캠퍼스 상단부에 위치한 기초교양 강의동(16관)입니다.',
  },
  17: {
    subName: '중앙도서관',
    category: 'library',
    roomPrefix: '17',
    aliases: ['17관', '일송기념도서관', '도서관', '중도', '열람실', '박물관'],
    elevationNote: '평지',
    description: '일반열람실, 그룹스터디룸, 자료실, 한림대학교박물관이 위치한 중앙도서관입니다.',
    facilities: ['열람실', '그룹스터디룸', '노트북존', '한림대학교박물관'],
  },
  18: {
    subName: '렉센터 · 스포츠센터',
    category: 'sports',
    roomPrefix: '18',
    aliases: ['18관', '레크리에이션센터', '렉센터', '스포츠센터', '헬스장', '수영장', '체육관'],
    elevationNote: '평지',
    description: '실내수영장·피트니스·체육관이 갖춰진 한림 레크리에이션센터입니다.',
    facilities: ['수영장', '헬스장', '실내체육관'],
  },
  19: {
    category: 'sports',
    aliases: ['19관', '학군단', 'ROTC'],
    elevationNote: '가파른 오르막',
    description: '캠퍼스 상단 학군단(ROTC) 건물입니다.',
  },
  20: {
    category: 'sports',
    aliases: ['20관', '실내테니스장', '테니스장'],
    elevationNote: '가파른 오르막',
    description: '기숙사 상단부 실내테니스장입니다.',
  },
  21: {
    category: 'academic',
    aliases: ['21관', '의료바이오융합연구원', '중개의과학연구원'],
    elevationNote: '평지',
    description: '의학·바이오 융합 연구시설입니다.',
  },
  22: {
    category: 'academic',
    roomPrefix: '22',
    aliases: ['22관', '산학협력관', 'LINC'],
    elevationNote: '가파른 오르막',
    description: '산학협력단·창업·연구 및 22xxx 강의실이 있는 산학협력관입니다.',
  },
  23: {
    subName: '도헌플라자',
    category: 'academic',
    roomPrefix: '23',
    aliases: ['23관', '도헌글로벌스쿨', '도헌관', '도헌플라자'],
    elevationNote: '평지',
    description: '정문 좌측 최신 융합 교육동 도헌글로벌스쿨입니다. (2025~2026 최신 강의·스터디 공간 반영)',
    facilities: ['도헌 플라자', '오픈 스터디존', '스마트 강의실'],
  },
  32: { category: 'sports', aliases: ['체육기자재실'], elevationNote: '가파른 오르막', description: '운동장 인근 체육 기자재실입니다.' },
  33: { category: 'sports', aliases: ['H Stadium', '농구장', '테니스장', '골프연습장'], elevationNote: '가파른 오르막', description: '골프연습장·테니스장·농구장이 모인 H Stadium입니다.' },
  34: { category: 'sports', aliases: ['운동장', '대운동장', '일송스타디움', '축구장'], elevationNote: '가파른 오르막', description: '인조잔디 축구장과 트랙이 있는 일송스타디움(대운동장)입니다.' },
  35: { category: 'sports', aliases: ['씨름장'], elevationNote: '가파른 오르막', description: '교내 씨름장입니다.' },
  36: { category: 'landmark', aliases: ['온실'], elevationNote: '완만한 오르막', description: '공학관 인근 연구 온실입니다.' },
  37: {
    category: 'sports',
    aliases: ['병원', '성심병원', '춘천성심병원', '응급실'],
    elevationNote: '평지',
    description: '캠퍼스 정문 우측 한림대학교 춘천성심병원입니다.',
    facilities: ['응급의료센터', '외래 진료'],
  },
};

// 2026 v2 latest classroom/space updates for buildings that had placeholder data in v1
const V2_EXTRA_ROOMS: Record<number, Record<string, RoomItem[]>> = {
  23: {
    '1f': [
      { num: '23101', name: '도헌 글로벌 라운지 (오픈 스터디존)' },
      { num: '23102', name: '스마트 컨퍼런스홀' },
      { num: '23105', name: '도헌글로벌스쿨 행정실' },
    ],
    '2f': [
      { num: '23201', name: '액티브 러닝 강의실 1' },
      { num: '23202', name: '액티브 러닝 강의실 2' },
      { num: '23205', name: '글로벌 세미나실' },
    ],
    '3f': [
      { num: '23301', name: '융합 프로젝트 스튜디오' },
      { num: '23304', name: '그룹 스터디룸 A~D' },
    ],
  },
  1: {
    '1f': [
      { num: 'SW-V', name: '소프트웨어빌리지 코딩 라운지 (2026 갱신)' },
    ],
  },
};

// 2026 v2 extra campus convenience / cafe / landmark POIs
const V2_EXTRA_PLACES: CampusPlace[] = [
  {
    id: 'v2-main-gate',
    name: '한림대학교 정문',
    aliases: ['정문', '입구', '버스정류장', '한림대앞교차로'],
    category: 'landmark',
    lat: 37.88351,
    lng: 127.739195,
    floorCount: 1,
    elevationNote: '평지',
    description: '시내버스 정류장 및 정문 상권과 연결되는 한림대학교 정문입니다.',
    facilities: ['정문 버스정류장', '정문 카페·식당가'],
    floorGroups: [],
  },
  {
    id: 'v2-hsquare',
    name: 'H SQUARE (중앙광장)',
    aliases: ['광장', '에이치스퀘어', '중앙광장'],
    category: 'landmark',
    lat: 37.886318,
    lng: 127.738157,
    floorCount: 1,
    elevationNote: '완만한 오르막',
    description: '대학본부 앞 캠퍼스 중심 광장입니다.',
    floorGroups: [],
  },
  {
    id: 'v2-student-cafeteria',
    name: '학생식당 (CLC 1층)',
    aliases: ['학식', '학생식당', '밥', '점심'],
    category: 'food',
    lat: 37.886877,
    lng: 127.740014,
    floorCount: 1,
    elevationNote: '완만한 오르막',
    description: 'CLC 내 위치한 학생식당입니다.',
    facilities: ['한식·양식·분식', '키오스크'],
    floorGroups: [],
  },
  {
    id: 'v2-faculty-cafeteria',
    name: '교직원식당',
    aliases: ['교식', '교직원식당'],
    category: 'food',
    lat: 37.886616,
    lng: 127.738565,
    floorCount: 1,
    elevationNote: '완만한 오르막',
    description: '대학본부 별관 인근 교직원·학생 이용 가능 식당입니다.',
    floorGroups: [],
  },
  {
    id: 'v2-bluepot-main',
    name: '블루포트 (본관점)',
    aliases: ['블루포트', '카페', '커피', '구내카페'],
    category: 'food',
    lat: 37.886553,
    lng: 127.738236,
    floorCount: 1,
    elevationNote: '완만한 오르막',
    description: '대학본부·H SQUARE 옆 구내 카페 블루포트입니다.',
    floorGroups: [],
  },
  {
    id: 'v2-bluepot-soc',
    name: '블루포트 (사회경영관점)',
    aliases: ['블루포트', '사경관 카페', '카페', '커피'],
    category: 'food',
    lat: 37.887898,
    lng: 127.738423,
    floorCount: 1,
    elevationNote: '가파른 오르막',
    description: '사회·경영관 인근 구내 카페 블루포트입니다.',
    floorGroups: [],
  },
  {
    id: 'v2-cafe1847',
    name: '카페 1847 (생명과학관)',
    aliases: ['1847', '생명관 카페', '카페', '커피'],
    category: 'food',
    lat: 37.885375,
    lng: 127.735867,
    floorCount: 1,
    elevationNote: '평지',
    description: '생명과학관 1층 구내 카페 1847입니다.',
    floorGroups: [],
  },
  {
    id: 'v2-gs25-1',
    name: 'GS25 한림대학사점 1호 (CLC)',
    aliases: ['편의점', 'GS25', '지에스', 'CLC 편의점'],
    category: 'convenience',
    lat: 37.886777,
    lng: 127.740062,
    floorCount: 1,
    elevationNote: '완만한 오르막',
    description: 'CLC·기숙사 인근 GS25 편의점입니다.',
    floorGroups: [],
  },
  {
    id: 'v2-gs25-2',
    name: 'GS25 한림대학사점 2호 (자연관)',
    aliases: ['편의점', 'GS25', '지에스', '자연관 편의점', '공학관 편의점'],
    category: 'convenience',
    lat: 37.886028,
    lng: 127.7366,
    floorCount: 1,
    elevationNote: '완만한 오르막',
    description: '자연과학관·공학관 인근 GS25 편의점입니다.',
    floorGroups: [],
  },
  {
    id: 'v2-wooribank',
    name: '우리은행 한림대 출장소 / ATM',
    aliases: ['은행', 'ATM', '우리은행', '현금인출기'],
    category: 'convenience',
    lat: 37.883884,
    lng: 127.738184,
    floorCount: 1,
    elevationNote: '평지',
    description: '정문·국제회의관 앞 우리은행 출장소 및 ATM입니다.',
    floorGroups: [],
  },
];

function floorKeyToLabel(key: string): string {
  const k = key.toLowerCase();
  if (k.startsWith('b')) return `B${k.slice(1)}`;
  if (k.endsWith('f')) return `${k.slice(0, -1)}층`;
  return key.toUpperCase();
}

function floorSortOrder(key: string): number {
  const k = key.toLowerCase();
  if (k.startsWith('b')) return -Number(k.slice(1) || 1);
  if (k.endsWith('f')) return Number(k.slice(0, -1) || 1);
  return 99;
}

const rawClassroomsList = (rawClassrooms as { classRoom: Array<Record<string, unknown>> }).classRoom;
const classroomByBuildingId = new Map<number, Record<string, unknown>>();
for (const entry of rawClassroomsList) {
  const bid = Number(entry.buildingId);
  if (Number.isFinite(bid)) classroomByBuildingId.set(bid, entry);
}

export function buildPlacesForVersion(
  version: MapVersionId,
  livePatches: RoomPatchRecord[] = [],
): CampusPlace[] {
  const isEnhanced = version === 'v2' || version === 'v3';
  const buildings = (
    rawBuildings as {
      buildings: Array<{ buildingId: number; buildingName: string; lat: string; lng: string }>;
    }
  ).buildings;

  const list: CampusPlace[] = buildings.map((b) => {
    const id = b.buildingId;
    const isDorm = id >= 24 && id <= 31;
    const extra = BUILDING_EXTRA[id];
    const rawRoomObj = classroomByBuildingId.get(id);

    const floorMap = new Map<string, RoomItem[]>();
    if (rawRoomObj) {
      for (const [k, v] of Object.entries(rawRoomObj)) {
        if (!Array.isArray(v)) continue;
        const rooms: RoomItem[] = [];
        for (const item of v as Array<{ num?: string; name?: string }>) {
          const num = String(item.num || '').trim();
          const name = String(item.name || '').trim();
          if (!num && !name) continue;
          rooms.push({ num, name });
        }
        if (rooms.length > 0) {
          floorMap.set(k.toLowerCase(), rooms);
        }
      }
    }

    // Merge 2026 v2 extra curated rooms
    if (isEnhanced && V2_EXTRA_ROOMS[id]) {
      for (const [fk, extraRooms] of Object.entries(V2_EXTRA_ROOMS[id])) {
        const existing = floorMap.get(fk) || [];
        // Replace placeholder-only floor if only 1 empty/generic item
        const cleaned = existing.filter((r) => r.num || r.name !== '정보 없음');
        floorMap.set(fk, [...extraRooms, ...cleaned]);
      }
    }

    // Merge live admin-published room patches into v2/v3
    if (isEnhanced && livePatches.length > 0) {
      for (const patch of livePatches) {
        if (patch.buildingId !== id) continue;
        const fk = patch.floorKey.toLowerCase();
        const existing = floorMap.get(fk) || [];
        const updated = existing.filter((r) => !(patch.num && r.num === patch.num));
        updated.unshift({ num: patch.num, name: patch.name, isPatched: true });
        floorMap.set(fk, updated);
      }
    }

    const floorGroups: FloorGroup[] = Array.from(floorMap.entries())
      .sort(([a], [b]) => floorSortOrder(a) - floorSortOrder(b))
      .map(([floorKey, rooms]) => ({
        floorKey,
        label: floorKeyToLabel(floorKey),
        rooms,
      }));

    const floorCount = Math.max(1, Number(rawRoomObj?.floor || floorGroups.length || (isDorm ? 5 : 2)));

    return {
      id: `b-${id}`,
      buildingId: id,
      buildingNo: isDorm ? `생${id - 23}` : String(id),
      roomPrefix: extra?.roomPrefix,
      name: b.buildingName,
      subName: extra?.subName,
      aliases: isDorm
        ? ['기숙사', `생활관${id - 23}관`, `${id - 23}기숙사`, `학생생활관${id - 23}관`]
        : extra?.aliases || [`${id}관`, `${id}번`],
      category: isDorm ? 'dorm' : extra?.category || 'academic',
      lat: Number(b.lat),
      lng: Number(b.lng),
      floorCount,
      elevationNote: isDorm
        ? id >= 30
          ? '가파른 오르막'
          : '완만한 오르막'
        : extra?.elevationNote || '완만한 오르막',
      description: isDorm
        ? `한림대학교 학생생활관 ${id - 23}관(기숙사)입니다.`
        : extra?.description || `${b.buildingName} (${id}번 건물)입니다.`,
      facilities: extra?.facilities,
      floorGroups,
    };
  });

  if (isEnhanced) {
    return [...list, ...V2_EXTRA_PLACES];
  }

  return list;
}
