import { HALLYM_PLACES } from '../data/hallymCampus';
import { CampusPlace, ParsedClassroom, PlaceCategory, SearchResultItem } from '../types/campus';

const CHOSUNG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

export function extractChosung(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const idx = Math.floor((code - 0xac00) / 588);
      out += CHOSUNG[idx] || ch;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * 한림대학교 강의실 번호 파서
 * - 4자리 숫자: [건물번호 1자리][층수 1자리][호실 2자리]  예) 1210 -> 1관(공학관) 2층 10호, 8433 -> 8관(생명과학관) 4층 33호
 * - 5자리 숫자: [건물번호 2자리][층수 1자리][호실 2자리]  예) 10305 -> 10관(사회·경영1관) 3층 05호, 13201 -> 13관(사회·경영2관) 2층 01호
 * - 지하 강의실: 예) 1B101, 10B203
 * - 건물명 + 호실: 예) "공학관 210", "생명관 433", "사회경영1관 305"
 */
export function parseClassroomQuery(rawQuery: string): ParsedClassroom | null {
  const trimmed = rawQuery.trim().replace(/호$/g, '').trim();
  if (!trimmed) return null;

  const byPrefix = new Map<string, CampusPlace>();
  for (const p of HALLYM_PLACES) {
    if (p.roomPrefix) byPrefix.set(p.roomPrefix, p);
  }

  // Case 1: Pure numeric / basement code like 1210, 8433, 10305, 13201, 1B102, 10B101
  const codeMatch = trimmed.match(/^(\d{1,2})(B)?(\d)(\d{2})$/i);
  if (codeMatch) {
    const [, prefix, basementFlag, floorDigit, roomDigits] = codeMatch;
    const building = byPrefix.get(prefix);
    if (building) {
      const floor = basementFlag ? `지하 ${floorDigit}층` : `${floorDigit}층`;
      return {
        rawQuery,
        building,
        floor,
        roomNo: `${roomDigits}호`,
        displayCode: `${prefix}${basementFlag ? 'B' : ''}${floorDigit}${roomDigits}호`,
      };
    }
  }

  // Case 2: Building name + room number like "공학관 210", "1관 305", "생명관 B102"
  const namedMatch = trimmed.match(/^([가-힣a-zA-Z0-9·-]+)\s+(B)?(\d)(\d{2})$/i);
  if (namedMatch) {
    const [, bQuery, basementFlag, floorDigit, roomDigits] = namedMatch;
    const qLower = bQuery.toLowerCase();
    const building = HALLYM_PLACES.find(
      (p) =>
        p.name.toLowerCase().includes(qLower) ||
        p.subName?.toLowerCase().includes(qLower) ||
        p.buildingNo === qLower ||
        p.aliases.some((a) => a.toLowerCase() === qLower || a.toLowerCase().includes(qLower)),
    );
    if (building) {
      const floor = basementFlag ? `지하 ${floorDigit}층` : `${floorDigit}층`;
      const fullCode = building.roomPrefix
        ? `${building.roomPrefix}${basementFlag ? 'B' : ''}${floorDigit}${roomDigits}호`
        : `${basementFlag ? 'B' : ''}${floorDigit}${roomDigits}호`;
      return {
        rawQuery,
        building,
        floor,
        roomNo: `${roomDigits}호`,
        displayCode: fullCode,
      };
    }
  }

  return null;
}

export function searchCampus(query: string, category: PlaceCategory | 'all' = 'all'): SearchResultItem[] {
  const q = query.trim();
  const basePlaces = category === 'all' ? HALLYM_PLACES : HALLYM_PLACES.filter((p) => p.category === category);

  if (!q) {
    return basePlaces.map((place) => ({ place, matchReason: place.subName || place.category }));
  }

  const results: SearchResultItem[] = [];
  const addedIds = new Set<string>();

  // 1. Check exact classroom code first (even across categories!)
  const parsedRoom = parseClassroomQuery(q);
  if (parsedRoom) {
    results.push({
      place: parsedRoom.building,
      classroom: parsedRoom,
      matchReason: `강의실 ${parsedRoom.displayCode} · ${parsedRoom.floor}`,
    });
    addedIds.add(parsedRoom.building.id);
  }

  const qLower = q.toLowerCase();
  const qNoSpace = qLower.replace(/\s+/g, '');
  const isPureChosung = /^[ㄱ-ㅎ]+$/.test(qNoSpace);

  for (const place of basePlaces) {
    if (addedIds.has(place.id)) continue;

    const targets = [
      place.name,
      place.subName || '',
      place.buildingNo ? `${place.buildingNo}관` : '',
      place.buildingNo ? `${place.buildingNo}번` : '',
      ...place.aliases,
      ...(place.departments || []),
      ...(place.facilities || []),
    ];

    let matched: string | null = null;
    for (const t of targets) {
      if (!t) continue;
      const tLower = t.toLowerCase();
      if (tLower.includes(qLower) || tLower.replace(/\s+/g, '').includes(qNoSpace)) {
        matched = t;
        break;
      }
      if (isPureChosung && extractChosung(t).includes(qNoSpace)) {
        matched = `${t} (초성)`;
        break;
      }
    }

    if (matched) {
      results.push({ place, matchReason: matched });
      addedIds.add(place.id);
    }
  }

  return results;
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function calcWalkInfo(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  elevationNote?: CampusPlace['elevationNote'],
): { straightMeters: number; walkMeters: number; minutes: number } {
  const straightMeters = haversineMeters(from.lat, from.lng, to.lat, to.lng);
  // Campus walkways add ~28% detour over straight line; steep Hallym hills slow pace slightly
  const walkMeters = Math.max(20, Math.round(straightMeters * 1.28));
  const metersPerMin = elevationNote === '가파른 오르막' ? 58 : elevationNote === '완만한 오르막' ? 66 : 75;
  const minutes = Math.max(1, Math.round(walkMeters / metersPerMin));
  return { straightMeters, walkMeters, minutes };
}

export function buildNaverDirectionsUrl(
  dest: CampusPlace,
  origin?: { name: string; lat: number; lng: number },
): string {
  const destEncoded = encodeURIComponent(`한림대학교 ${dest.name}`);
  if (origin) {
    const origEncoded = encodeURIComponent(origin.name);
    return `https://map.naver.com/p/directions/${origin.lng},${origin.lat},${origEncoded}/${dest.lng},${dest.lat},${destEncoded}/-/walk`;
  }
  return `https://map.naver.com/p/search/${destEncoded}?c=17.00,0,0,0,dh`;
}
