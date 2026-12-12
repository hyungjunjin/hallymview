import { getPlaceExtraAliases } from '../i18n/translations';
import { CampusPlace, MatchedRoom, PlaceCategory, SearchResultItem } from '../types/campus';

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
 * Fallback numeric classroom parser when a room number isn't explicitly listed in the 1,350-room directory
 */
export function parseFallbackClassroom(rawQuery: string, places: CampusPlace[]): MatchedRoom | null {
  const trimmed = rawQuery.trim().replace(/호$/g, '').trim();
  if (!trimmed) return null;

  const byPrefix = new Map<string, CampusPlace>();
  for (const p of places) {
    if (p.roomPrefix) byPrefix.set(p.roomPrefix, p);
  }

  const codeMatch = trimmed.match(/^(A)?(\d{1,2})(B)?(\d)(\d{2})$/i);
  if (codeMatch) {
    const [, aPrefix, prefix, bFlag, floorDigit, roomDigits] = codeMatch;
    const building = byPrefix.get(prefix);
    if (building) {
      const floorKey = bFlag ? `b${floorDigit}` : `${floorDigit}f`;
      const floorLabel = bFlag ? `B${floorDigit}` : `${floorDigit}층`;
      const num = `${aPrefix ? 'A' : ''}${prefix}${bFlag ? 'B' : ''}${floorDigit}${roomDigits}`;
      return {
        building,
        floorKey,
        floorLabel,
        num,
        name: `${building.name} ${floorLabel} 강의실`,
        exact: false,
      };
    }
  }
  return null;
}

export function searchCampus(
  places: CampusPlace[],
  query: string,
  category: PlaceCategory | 'all' = 'all',
): SearchResultItem[] {
  const q = query.trim();
  const basePlaces = category === 'all' ? places : places.filter((p) => p.category === category);

  if (!q) {
    return basePlaces.map((place) => ({
      place,
      matchReason: place.subName || `${place.floorGroups.reduce((a, g) => a + g.rooms.length, 0) || ''} ${place.description.slice(0, 26)}`,
    }));
  }

  const qClean = q.replace(/호$/g, '').trim();
  const qLower = qClean.toLowerCase();
  const qNoSpace = qLower.replace(/\s+/g, '');
  const isPureChosung = /^[ㄱ-ㅎ]+$/.test(qNoSpace);

  const exactRoomMatches: SearchResultItem[] = [];
  const partialRoomMatches: SearchResultItem[] = [];
  const buildingMatches: SearchResultItem[] = [];
  const seenBuildingIds = new Set<string>();

  // 1. Search real 1,350-room directory first (across all buildings so classroom search always hits!)
  for (const place of places) {
    for (const fg of place.floorGroups) {
      for (const rm of fg.rooms) {
        const numLow = rm.num.toLowerCase();
        const nameLow = rm.name.toLowerCase();
        const combined = `${place.name} ${rm.num} ${rm.name}`.toLowerCase();

        if (numLow && numLow === qLower) {
          exactRoomMatches.push({
            place,
            room: {
              building: place,
              floorKey: fg.floorKey,
              floorLabel: fg.label,
              num: rm.num,
              name: rm.name || `${fg.label} 강의실`,
              exact: true,
            },
            matchReason: `${place.name} · ${fg.label} ${rm.num}${rm.name ? ` (${rm.name})` : ''}`,
          });
        } else if (
          (numLow && numLow.includes(qNoSpace) && qNoSpace.length >= 2) ||
          (nameLow && (nameLow.includes(qLower) || nameLow.replace(/\s+/g, '').includes(qNoSpace))) ||
          (combined.replace(/\s+/g, '').includes(qNoSpace) && qNoSpace.length >= 3)
        ) {
          if (partialRoomMatches.length < 30) {
            partialRoomMatches.push({
              place,
              room: {
                building: place,
                floorKey: fg.floorKey,
                floorLabel: fg.label,
                num: rm.num || fg.label,
                name: rm.name || `${fg.label} 호실`,
                exact: false,
              },
              matchReason: `${place.name} · ${fg.label} ${rm.num} ${rm.name}`.trim(),
            });
          }
        }
      }
    }
  }

  // 2. Fallback numeric classroom parser if exact room not found
  if (exactRoomMatches.length === 0) {
    const parsed = parseFallbackClassroom(q, places);
    if (parsed) {
      exactRoomMatches.push({
        place: parsed.building,
        room: parsed,
        matchReason: `강의실 코드 해석 · ${parsed.building.name} ${parsed.floorLabel} ${parsed.num}호`,
      });
    }
  }

  // 3. Search buildings & facilities by name, buildingNo, alias, chosung
  for (const place of basePlaces) {
    if (seenBuildingIds.has(place.id)) continue;
    const targets = [
      place.name,
      place.subName || '',
      place.buildingNo ? `${place.buildingNo}관` : '',
      place.buildingNo ? `${place.buildingNo}번` : '',
      ...place.aliases,
      ...getPlaceExtraAliases(place.id),
      ...(place.facilities || []),
    ];

    let matched: string | null = null;
    for (const t of targets) {
      if (!t) continue;
      const tLow = t.toLowerCase();
      if (tLow.includes(qLower) || tLow.replace(/\s+/g, '').includes(qNoSpace)) {
        matched = t;
        break;
      }
      if (isPureChosung && extractChosung(t).includes(qNoSpace)) {
        matched = `${t} (초성)`;
        break;
      }
    }

    if (matched) {
      buildingMatches.push({ place, matchReason: matched });
      seenBuildingIds.add(place.id);
    }
  }

  return [...exactRoomMatches, ...buildingMatches, ...partialRoomMatches].slice(0, 25);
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
