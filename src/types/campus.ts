export type PlaceCategory =
  | 'academic'
  | 'library'
  | 'dorm'
  | 'food'
  | 'convenience'
  | 'sports'
  | 'landmark';

export interface FloorInfo {
  floor: string;
  summary: string;
}

export interface CampusPlace {
  id: string;
  buildingNo?: string; // e.g., "1", "2", "10", "17"
  roomPrefix?: string; // numeric classroom prefix e.g., "1", "8", "10", "13"
  name: string;
  subName?: string; // e.g., "성호관", "연암관", "다산관"
  aliases: string[];
  category: PlaceCategory;
  lat: number;
  lng: number;
  elevationNote?: '평지' | '완만한 오르막' | '가파른 오르막';
  description: string;
  departments?: string[];
  facilities?: string[];
  floors?: FloorInfo[];
}

export interface ParsedClassroom {
  rawQuery: string;
  building: CampusPlace;
  floor: string;
  roomNo: string;
  displayCode: string;
}

export interface SearchResultItem {
  place: CampusPlace;
  classroom?: ParsedClassroom;
  matchReason: string;
}

export const CATEGORY_META: Record<
  PlaceCategory,
  { label: string; color: string; emoji: string }
> = {
  academic: { label: '강의동', color: '#2563eb', emoji: '🏫' },
  library: { label: '도서관·문화', color: '#7c3aed', emoji: '📚' },
  food: { label: '식당·카페', color: '#f97316', emoji: '☕' },
  convenience: { label: '편의·행정', color: '#0ea5e9', emoji: '🏪' },
  dorm: { label: '기숙사', color: '#10b981', emoji: '🏠' },
  sports: { label: '체육·의료', color: '#ec4899', emoji: '⚽' },
  landmark: { label: '정문·광장', color: '#475569', emoji: '📍' },
};
