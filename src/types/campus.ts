export type PlaceCategory =
  | 'academic'
  | 'library'
  | 'dorm'
  | 'food'
  | 'convenience'
  | 'sports'
  | 'landmark';

export type MapVersionId = 'v1' | 'v2' | 'v3';

export interface MapVersionMeta {
  id: MapVersionId;
  badge: string;
  label: string;
  updatedAt: string;
  description: string;
  is3D?: boolean;
}

export interface RoomItem {
  num: string;
  name: string;
  isPatched?: boolean;
}

export interface FloorGroup {
  floorKey: string; // b2, b1, 1f, 2f, ...
  label: string; // B2, B1, 1층, 2층, ...
  rooms: RoomItem[];
}

export interface CampusPlace {
  id: string;
  buildingId?: number;
  buildingNo?: string;
  roomPrefix?: string;
  name: string;
  subName?: string;
  aliases: string[];
  category: PlaceCategory;
  lat: number;
  lng: number;
  floorCount: number;
  elevationNote?: '평지' | '완만한 오르막' | '가파른 오르막';
  description: string;
  facilities?: string[];
  floorGroups: FloorGroup[];
}

export interface MatchedRoom {
  building: CampusPlace;
  floorKey: string;
  floorLabel: string;
  num: string;
  name: string;
  exact: boolean;
}

export interface SearchResultItem {
  place: CampusPlace;
  room?: MatchedRoom;
  matchReason: string;
}

export interface RoomPatchRecord {
  id: string;
  buildingId: number;
  floorKey: string;
  num: string;
  name: string;
  createdAt: string;
}

export type InquiryStatus = 'open' | 'in_progress' | 'resolved' | 'dismissed';

export type StreetPhotoMode = 'standard' | 'panorama360';
export type StreetLinkDirection = 'forward' | 'backward' | 'left' | 'right' | 'up' | 'down';

export interface StreetViewLink {
  targetId: string;
  direction: StreetLinkDirection;
  label?: string;
}

export interface StreetViewNode {
  id: string;
  title: string;
  description?: string;
  buildingId?: number;
  floorLabel?: string;
  lat: number;
  lng: number;
  heading?: number;
  mode: StreetPhotoMode;
  imageUrl: string;
  filename?: string;
  originalName: string;
  exifDetected: boolean;
  takenAt?: string;
  links: StreetViewLink[];
  createdAt: string;
}

export interface InquiryRecord {
  id: string;
  buildingId?: number | string;
  buildingName: string;
  classroomNum?: string;
  mapVersion: string;
  category: string;
  message: string;
  contact?: string;
  reporterIp?: string;
  status: InquiryStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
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
