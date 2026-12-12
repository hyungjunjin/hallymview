import { StreetLinkDirection, StreetPhotoMode, StreetViewLink, StreetViewNode } from '../types/campus';

const API_BASE = `${import.meta.env.BASE_URL}api`;

export function resolveMapAssetUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith('/api/')) {
    return `${import.meta.env.BASE_URL}${url.slice(1)}`;
  }
  return url;
}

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

export async function fetchStreetViewNodes(): Promise<StreetViewNode[]> {
  try {
    const res = await req<{ nodes: StreetViewNode[] }>('/streetview');
    return res.nodes || [];
  } catch {
    return [];
  }
}

export async function uploadStreetViewPhoto(params: {
  file: File;
  title?: string;
  description?: string;
  buildingId?: number | '';
  floorLabel?: string;
  mode?: StreetPhotoMode;
  lat?: number;
  lng?: number;
}): Promise<StreetViewNode> {
  const form = new FormData();
  form.append('filename', params.file.name);
  if (params.title) form.append('title', params.title);
  if (params.description) form.append('description', params.description);
  if (params.buildingId !== undefined && params.buildingId !== '') {
    form.append('buildingId', String(params.buildingId));
  }
  if (params.floorLabel) form.append('floorLabel', params.floorLabel);
  if (params.mode) form.append('mode', params.mode);
  if (typeof params.lat === 'number') form.append('lat', String(params.lat));
  if (typeof params.lng === 'number') form.append('lng', String(params.lng));
  form.append('file', params.file);

  const res = await fetch(`${API_BASE}/admin/streetview/upload`, {
    method: 'POST',
    credentials: 'same-origin',
    body: form,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `사진 업로드 실패 (${res.status})`);
  }
  return body.node as StreetViewNode;
}

export async function updateStreetViewNode(
  id: string,
  patch: Partial<{
    title: string;
    description: string;
    buildingId: number | null;
    floorLabel: string;
    mode: StreetPhotoMode;
    lat: number;
    lng: number;
    links: StreetViewLink[];
  }>,
): Promise<StreetViewNode> {
  const res = await req<{ node: StreetViewNode }>(`/admin/streetview/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  return res.node;
}

export async function autoLinkStreetViewNodes(nodeIds: string[]): Promise<StreetViewNode[]> {
  const res = await req<{ nodes: StreetViewNode[] }>('/admin/streetview/auto-link', {
    method: 'POST',
    body: JSON.stringify({ nodeIds }),
  });
  return res.nodes;
}

export async function deleteStreetViewNode(id: string): Promise<void> {
  await req<{ deleted: boolean }>(`/admin/streetview/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export const DIRECTION_META: Record<StreetLinkDirection, { label: string; opposite: StreetLinkDirection }> = {
  forward: { label: '앞으로 ↑', opposite: 'backward' },
  backward: { label: '뒤로 ↓', opposite: 'forward' },
  left: { label: '왼쪽 ←', opposite: 'right' },
  right: { label: '오른쪽 →', opposite: 'left' },
  up: { label: '위층 ⤴', opposite: 'down' },
  down: { label: '아래층 ⤵', opposite: 'up' },
};
