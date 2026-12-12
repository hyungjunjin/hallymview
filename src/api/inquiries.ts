import { InquiryRecord, InquiryStatus, RoomPatchRecord } from '../types/campus';

const API_BASE = `${import.meta.env.BASE_URL}api`;

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `요청 실패 (${res.status})`);
  }
  return body as T;
}

export async function fetchRoomPatches(): Promise<RoomPatchRecord[]> {
  try {
    const res = await req<{ roomPatches: RoomPatchRecord[] }>('/patches');
    return res.roomPatches || [];
  } catch {
    return [];
  }
}

export function submitInquiry(payload: {
  buildingId?: number | string;
  buildingName: string;
  classroomNum?: string;
  mapVersion: string;
  category: string;
  message: string;
  contact?: string;
}) {
  return req<{ inquiry: { id: string; createdAt: string } }>('/inquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function checkAdminSession(): Promise<{
  authenticated: boolean;
  username?: string;
  openCount?: number;
}> {
  try {
    return await req('/admin/me');
  } catch {
    return { authenticated: false };
  }
}

export function adminLogin(username: string, password: string) {
  return req<{ authenticated: boolean; username: string; openCount: number }>('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function adminLogout() {
  return req<{ authenticated: boolean }>('/admin/logout', { method: 'POST' });
}

export function fetchAdminInquiries() {
  return req<{ inquiries: InquiryRecord[]; roomPatches: RoomPatchRecord[]; openCount: number }>(
    '/admin/inquiries',
  );
}

export function updateAdminInquiry(id: string, patch: { status?: InquiryStatus; adminNote?: string }) {
  return req<{ inquiry: InquiryRecord }>(`/admin/inquiries/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function deleteAdminInquiry(id: string) {
  return req<{ deleted: boolean }>(`/admin/inquiries/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createRoomPatch(payload: {
  buildingId: number;
  floorKey: string;
  num: string;
  name: string;
}) {
  return req<{ patch: RoomPatchRecord }>('/admin/patches', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteRoomPatch(id: string) {
  return req<{ deleted: boolean }>(`/admin/patches/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
