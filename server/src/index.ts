import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 8081);

const DATA_DIR = process.env.DATA_DIR || path.resolve(__dirname, '../data');
const STORE_FILE = path.join(DATA_DIR, 'hallymview-store.json');
const COOKIE_NAME = 'hv_admin_session';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export type InquiryStatus = 'open' | 'in_progress' | 'resolved' | 'dismissed';

interface InquiryRecord {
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

interface RoomPatchRecord {
  id: string;
  buildingId: number;
  floorKey: string; // e.g., "1f", "2f", "b1"
  num: string;
  name: string;
  createdAt: string;
}

interface StoreShape {
  inquiries: InquiryRecord[];
  roomPatches: RoomPatchRecord[];
}

function ensureStore(): StoreShape {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_FILE)) {
    const initial: StoreShape = { inquiries: [], roomPatches: [] };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<StoreShape>;
    return {
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      roomPatches: Array.isArray(parsed.roomPatches) ? parsed.roomPatches : [],
    };
  } catch {
    return { inquiries: [], roomPatches: [] };
  }
}

let store: StoreShape = ensureStore();

function saveStore(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmp, STORE_FILE);
}

// ==================== Admin Auth Helpers ====================
function getAdminConfig() {
  const username = (process.env.ADMIN_USERNAME || 'qweas1717').trim();
  const password = process.env.ADMIN_PASSWORD || 'qwe1717';
  const secret =
    process.env.ADMIN_SESSION_SECRET ||
    crypto.createHash('sha256').update(`hv-secret-${username}-${password}`).digest('hex');
  return { username, password, secret };
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function signToken(username: string, secret: string): string {
  const payload = Buffer.from(JSON.stringify({ u: username, exp: Date.now() + SESSION_TTL_MS })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function getAdminUser(req: Request): string | null {
  const { username, secret } = getAdminConfig();
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { u?: string; exp?: number };
    if (!parsed.u || !parsed.exp || Date.now() > parsed.exp) return null;
    if (!safeEqual(parsed.u, username)) return null;
    return parsed.u;
  } catch {
    return null;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!getAdminUser(req)) {
    res.status(401).json({ error: '관리자 로그인이 필요합니다.' });
    return;
  }
  next();
}

function getClientIp(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.ip || 'unknown';
}

function isHttps(req: Request): boolean {
  if (req.secure) return true;
  if (String(req.headers['x-forwarded-proto'] || '').includes('https')) return true;
  if (String(req.headers['cf-visitor'] || '').includes('"https"')) return true;
  return false;
}

// Simple spam rate-limit for public inquiry submission (max 10 per 15 min per IP)
const inquiryHits = new Map<string, number[]>();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'hallymview', inquiries: store.inquiries.length });
});

// Public: live v2 room patches published by admin
app.get('/api/patches', (_req, res) => {
  res.json({ roomPatches: store.roomPatches });
});

// Public: submit inquiry / report wrong classroom or building info
app.post('/api/inquiries', (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const now = Date.now();
  const recent = (inquiryHits.get(ip) || []).filter((ts) => now - ts < 15 * 60 * 1000);
  if (recent.length >= 10) {
    res.status(429).json({ error: '문의 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' });
    return;
  }

  const buildingName = String(req.body?.buildingName || '전체/기타').trim().slice(0, 80);
  const buildingId = req.body?.buildingId !== undefined ? req.body.buildingId : undefined;
  const classroomNum = String(req.body?.classroomNum || '').trim().slice(0, 40) || undefined;
  const mapVersion = String(req.body?.mapVersion || 'v2').trim().slice(0, 20);
  const category = String(req.body?.category || '강의실 정보 오류').trim().slice(0, 50);
  const message = String(req.body?.message || '').trim().slice(0, 1500);
  const contact = String(req.body?.contact || '').trim().slice(0, 80) || undefined;

  if (message.length < 3) {
    res.status(400).json({ error: '문의 내용을 3자 이상 입력해 주세요.' });
    return;
  }

  recent.push(now);
  inquiryHits.set(ip, recent);

  const nowIso = new Date().toISOString();
  const record: InquiryRecord = {
    id: crypto.randomUUID(),
    buildingId,
    buildingName,
    classroomNum,
    mapVersion,
    category,
    message,
    contact,
    reporterIp: ip,
    status: 'open',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.inquiries.unshift(record);
  if (store.inquiries.length > 500) store.inquiries.length = 500;
  saveStore();

  console.log(`[HallymView Inquiry] ${buildingName} ${classroomNum || ''} (${category}): ${message.slice(0, 60)}`);
  res.status(201).json({ inquiry: { id: record.id, createdAt: record.createdAt } });
});

// ==================== Admin Auth & Inbox Routes ====================
app.get('/api/admin/me', (req: Request, res: Response) => {
  const user = getAdminUser(req);
  if (!user) {
    res.status(401).json({ authenticated: false });
    return;
  }
  const openCount = store.inquiries.filter((i) => i.status === 'open').length;
  res.json({ authenticated: true, username: user, openCount });
});

app.post('/api/admin/login', (req: Request, res: Response) => {
  const { username: expectedUser, password: expectedPass, secret } = getAdminConfig();
  const inputUser = String(req.body?.username || '').trim();
  const inputPass = String(req.body?.password || '');

  if (!safeEqual(inputUser, expectedUser) || !safeEqual(inputPass, expectedPass)) {
    res.status(401).json({ error: '관리자 아이디 또는 비밀번호가 올바르지 않습니다.' });
    return;
  }

  const token = signToken(expectedUser, secret);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttps(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
  res.json({
    authenticated: true,
    username: expectedUser,
    openCount: store.inquiries.filter((i) => i.status === 'open').length,
  });
});

app.post('/api/admin/logout', (req: Request, res: Response) => {
  const parts = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (isHttps(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
  res.json({ authenticated: false });
});

app.get('/api/admin/inquiries', requireAdmin, (_req: Request, res: Response) => {
  res.json({
    inquiries: store.inquiries,
    roomPatches: store.roomPatches,
    openCount: store.inquiries.filter((i) => i.status === 'open').length,
  });
});

app.patch('/api/admin/inquiries/:id', requireAdmin, (req: Request, res: Response) => {
  const target = store.inquiries.find((i) => i.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: '문의를 찾을 수 없습니다.' });
    return;
  }
  const nextStatus = req.body?.status as InquiryStatus | undefined;
  if (nextStatus && ['open', 'in_progress', 'resolved', 'dismissed'].includes(nextStatus)) {
    target.status = nextStatus;
  }
  if (typeof req.body?.adminNote === 'string') {
    target.adminNote = req.body.adminNote.trim().slice(0, 500);
  }
  target.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ inquiry: target });
});

app.delete('/api/admin/inquiries/:id', requireAdmin, (req: Request, res: Response) => {
  const before = store.inquiries.length;
  store.inquiries = store.inquiries.filter((i) => i.id !== req.params.id);
  if (store.inquiries.length === before) {
    res.status(404).json({ error: '문의를 찾을 수 없습니다.' });
    return;
  }
  saveStore();
  res.json({ deleted: true });
});

// Admin can add a live classroom update directly into v2 map!
app.post('/api/admin/patches', requireAdmin, (req: Request, res: Response) => {
  const buildingId = Number(req.body?.buildingId);
  const floorKey = String(req.body?.floorKey || '1f').trim().toLowerCase();
  const num = String(req.body?.num || '').trim().slice(0, 30);
  const name = String(req.body?.name || '').trim().slice(0, 100);

  if (!Number.isFinite(buildingId) || (!num && !name)) {
    res.status(400).json({ error: '건물 번호와 호실/명칭을 입력해 주세요.' });
    return;
  }

  const patch: RoomPatchRecord = {
    id: crypto.randomUUID(),
    buildingId,
    floorKey,
    num,
    name,
    createdAt: new Date().toISOString(),
  };
  store.roomPatches.unshift(patch);
  saveStore();
  res.status(201).json({ patch });
});

app.delete('/api/admin/patches/:id', requireAdmin, (req: Request, res: Response) => {
  store.roomPatches = store.roomPatches.filter((p) => p.id !== req.params.id);
  saveStore();
  res.json({ deleted: true });
});

// Serve built frontend static SPA (works both behind Nginx /map/ strip and direct /map/ access)
const publicDir = path.resolve(__dirname, '../public');
if (fs.existsSync(publicDir)) {
  app.use('/map', express.static(publicDir));
  app.use(express.static(publicDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/map/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[HallymView Server] listening on http://0.0.0.0:${PORT}`);
});
