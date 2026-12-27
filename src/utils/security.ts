import { useCallback, useRef } from 'react';

const PIN_STORAGE_KEY = 'shop1_security_pin_v1';
const PIN_ATTEMPTS_KEY = 'shop1_pin_attempts_v1';
const AUDIT_LOG_KEY = 'shop1_security_audit_v1';

const PBKDF2_ITERATIONS = 120_000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;
const MAX_AUDIT_ENTRIES = 50;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

export interface StoredPinConfig {
  saltHex: string;
  hashHex: string;
  iterations: number;
  autoLockMinutes: number;
}

interface PinAttemptsState {
  failedCount: number;
  lockedUntil: number;
}

export type AuditSeverity = 'info' | 'warn' | 'secure';

export interface SecurityAuditEntry {
  id: string;
  timestamp: string;
  event: string;
  detail: string;
  severity: AuditSeverity;
}

export function sanitizeText(val: unknown, maxLen = 200): string {
  const raw = typeof val === 'string' ? val : String(val ?? '');
  // Strip ASCII control characters except standard space
  let cleaned = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code === 10 || code === 13 || code >= 32) {
      if (code !== 127) cleaned += raw[i];
    }
  }
  return cleaned.trim().slice(0, maxLen);
}

export function clampMoney(val: unknown, max = 100_000_000): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(max, Math.round(num * 100) / 100);
}

export function neutralizeCsvFormula(value: unknown): string {
  const str = String(value ?? '');
  if (!str) return '';
  const first = str[0];
  if (first === '=' || first === '+' || first === '-' || first === '@' || first === '\t' || first === '\r') {
    return `'${str}`;
  }
  return str;
}

export function safeJsonParse<T>(raw: string, maxBytes = 5_000_000): T {
  const byteLen = new TextEncoder().encode(raw).byteLength;
  if (byteLen > maxBytes) {
    throw new Error('ไฟล์มีขนาดใหญ่เกินกำหนด (สูงสุด 5 MB)');
  }
  return JSON.parse(raw, (key, value) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return undefined;
    }
    return value;
  }) as T;
}

export function validateImageFile(file: File): void {
  if (!file) {
    throw new Error('ไม่พบไฟล์รูปภาพ');
  }
  if (!ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase())) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพ JPEG, PNG, WebP, GIF หรือ HEIC เท่านั้น');
  }
  if (file.size <= 0) {
    throw new Error('ไฟล์รูปภาพว่างเปล่า');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('ขนาดรูปภาพใหญ่เกินไป (สูงสุด 15 MB)');
  }
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '::1' || host === '0.0.0.0' || host.endsWith('.local')) {
    return true;
  }
  // IPv4 private / loopback / link-local / metadata ranges
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

export function validateColabHttpsUrl(
  raw: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = sanitizeText(raw, 300).replace(/\/+$/, '');
  if (!trimmed) {
    return { ok: false, error: 'กรุณากรอกลิงก์ Google Colab (เช่น https://xxxx.trycloudflare.com)' };
  }
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return { ok: false, error: 'โปรโตคอล URL นี้ไม่ได้รับอนุญาตเพื่อความปลอดภัย' };
  }
  if (/^http:\/\//i.test(trimmed)) {
    return {
      ok: false,
      error: 'อนุญาตเฉพาะลิงก์ https:// เท่านั้นเพื่อความปลอดภัยของข้อมูล (ห้ามใช้ http://)',
    };
  }
  const withScheme = /^https:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return { ok: false, error: 'รูปแบบลิงก์ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'อนุญาตเฉพาะโปรโตคอล HTTPS เท่านั้น' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'ไม่อนุญาตให้ใส่ชื่อผู้ใช้หรือรหัสผ่านไว้ใน URL' };
  }
  if (isPrivateOrLoopbackHost(parsed.hostname)) {
    return {
      ok: false,
      error: 'บล็อกการเชื่อมต่อไปยัง IP ภายในเครื่องหรือเครือข่ายภายใน (ป้องกัน SSRF)',
    };
  }
  return { ok: true, url: `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '') };
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePinHashHex(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

export function evaluatePinStrength(secret: string): {
  score: 0 | 1 | 2 | 3;
  label: string;
  tone: 'rose' | 'amber' | 'emerald';
} {
  const s = secret.trim();
  if (!s) return { score: 0, label: 'ยังไม่ได้กรอกรหัส', tone: 'rose' };
  const allSame = /^(\d)\1+$/.test(s) || /^(.)\1+$/.test(s);
  const seqAsc = '01234567890123456789'.includes(s);
  const seqDesc = '98765432109876543210'.includes(s);
  if (s.length < 4 || allSame || seqAsc || seqDesc) {
    return { score: 1, label: 'คาดเดาง่ายเกินไป (หลีกเลี่ยงเลขซ้ำหรือเรียง)', tone: 'rose' };
  }
  if (s.length >= 6 && new Set(s).size >= 4) {
    return { score: 3, label: 'แข็งแรงดีมาก', tone: 'emerald' };
  }
  return { score: 2, label: 'ปานกลาง (แนะนำ 6 หลักขึ้นไป)', tone: 'amber' };
}

export function loadPinConfig(): StoredPinConfig | null {
  try {
    const raw = localStorage.getItem(PIN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = safeJsonParse<Partial<StoredPinConfig>>(raw, 10_000);
    if (
      parsed &&
      typeof parsed.saltHex === 'string' &&
      typeof parsed.hashHex === 'string' &&
      typeof parsed.iterations === 'number'
    ) {
      return {
        saltHex: parsed.saltHex,
        hashHex: parsed.hashHex,
        iterations: Math.max(10_000, parsed.iterations),
        autoLockMinutes:
          typeof parsed.autoLockMinutes === 'number' && parsed.autoLockMinutes >= 0
            ? parsed.autoLockMinutes
            : 15,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function hasAdminPin(): boolean {
  return loadPinConfig() !== null;
}

export function getAutoLockMinutes(): number {
  return loadPinConfig()?.autoLockMinutes ?? 15;
}

export function updateAutoLockMinutes(minutes: number): void {
  const cfg = loadPinConfig();
  if (!cfg) return;
  try {
    localStorage.setItem(
      PIN_STORAGE_KEY,
      JSON.stringify({ ...cfg, autoLockMinutes: Math.max(0, Math.round(minutes)) }),
    );
    appendAuditLog('อัปเดตล็อกอัตโนมัติ', minutes > 0 ? `${minutes} นาที` : 'ปิด', 'secure');
  } catch {
    // Ignore storage errors
  }
}

export async function setAdminPin(pin: string, autoLockMinutes = 15): Promise<void> {
  const clean = pin.trim();
  if (clean.length < 4) {
    throw new Error('กรุณาตั้งรหัส PIN อย่างน้อย 4 หลัก');
  }
  if (!globalThis.crypto?.subtle) {
    throw new Error('เบราว์เซอร์นี้ไม่รองรับ Web Crypto API (ต้องใช้ HTTPS หรือ localhost)');
  }
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hashHex = await derivePinHashHex(clean, salt, PBKDF2_ITERATIONS);
  const config: StoredPinConfig = {
    saltHex: bytesToHex(salt),
    hashHex,
    iterations: PBKDF2_ITERATIONS,
    autoLockMinutes: Math.max(0, Math.round(autoLockMinutes)),
  };
  localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(config));
  localStorage.removeItem(PIN_ATTEMPTS_KEY);
  appendAuditLog('ตั้งค่ารหัส PIN แอดมิน', 'เข้ารหัสด้วย PBKDF2-SHA256 (120,000 รอบ)', 'secure');
}

export function clearAdminPin(): void {
  try {
    localStorage.removeItem(PIN_STORAGE_KEY);
    localStorage.removeItem(PIN_ATTEMPTS_KEY);
    appendAuditLog('ปิดใช้งานรหัส PIN แอดมิน', 'นำรหัสล็อกออกจากเครื่องนี้แล้ว', 'warn');
  } catch {
    // Ignore storage errors
  }
}

function loadPinAttempts(): PinAttemptsState {
  try {
    const raw = localStorage.getItem(PIN_ATTEMPTS_KEY);
    if (!raw) return { failedCount: 0, lockedUntil: 0 };
    const parsed = safeJsonParse<Partial<PinAttemptsState>>(raw, 2_000);
    return {
      failedCount: typeof parsed.failedCount === 'number' ? Math.max(0, parsed.failedCount) : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? Math.max(0, parsed.lockedUntil) : 0,
    };
  } catch {
    return { failedCount: 0, lockedUntil: 0 };
  }
}

export function getPinLockoutRemainingMs(): number {
  const st = loadPinAttempts();
  return Math.max(0, st.lockedUntil - Date.now());
}

export async function verifyAdminPin(
  pin: string,
): Promise<{ ok: boolean; remainingAttempts: number; lockoutMs: number; message: string }> {
  const cfg = loadPinConfig();
  if (!cfg) {
    return { ok: true, remainingAttempts: MAX_FAILED_ATTEMPTS, lockoutMs: 0, message: '' };
  }
  const attempts = loadPinAttempts();
  const remLock = attempts.lockedUntil - Date.now();
  if (remLock > 0) {
    const secs = Math.ceil(remLock / 1000);
    return {
      ok: false,
      remainingAttempts: 0,
      lockoutMs: remLock,
      message: `กรอกผิดหลายครั้ง กรุณารอ ${secs} วินาทีก่อนลองใหม่`,
    };
  }

  const candidateHex = await derivePinHashHex(pin.trim(), hexToBytes(cfg.saltHex), cfg.iterations);
  if (constantTimeEqualHex(candidateHex, cfg.hashHex)) {
    localStorage.removeItem(PIN_ATTEMPTS_KEY);
    appendAuditLog('ปลดล็อกหน้าจอแอดมิน', 'ยืนยันรหัส PIN สำเร็จ', 'secure');
    return { ok: true, remainingAttempts: MAX_FAILED_ATTEMPTS, lockoutMs: 0, message: '' };
  }

  const nextFailed = attempts.failedCount + 1;
  if (nextFailed >= MAX_FAILED_ATTEMPTS) {
    const lockedUntil = Date.now() + LOCKOUT_MS;
    localStorage.setItem(PIN_ATTEMPTS_KEY, JSON.stringify({ failedCount: 0, lockedUntil }));
    appendAuditLog('ล็อกชั่วคราว 30 วินาที', 'กรอกรหัส PIN ผิดครบ 5 ครั้ง', 'warn');
    return {
      ok: false,
      remainingAttempts: 0,
      lockoutMs: LOCKOUT_MS,
      message: 'กรอกผิดครบ 5 ครั้ง ระบบล็อกชั่วคราว 30 วินาที',
    };
  }

  localStorage.setItem(PIN_ATTEMPTS_KEY, JSON.stringify({ failedCount: nextFailed, lockedUntil: 0 }));
  const left = MAX_FAILED_ATTEMPTS - nextFailed;
  appendAuditLog('ยืนยันรหัส PIN ไม่สำเร็จ', `เหลือสิทธิ์ลองอีก ${left} ครั้ง`, 'warn');
  return {
    ok: false,
    remainingAttempts: left,
    lockoutMs: 0,
    message: `รหัส PIN ไม่ถูกต้อง (ลองได้อีก ${left} ครั้ง)`,
  };
}

export function loadAuditLogs(): SecurityAuditEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_LOG_KEY);
    if (!raw) return [];
    const parsed = safeJsonParse<SecurityAuditEntry[]>(raw, 200_000);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_AUDIT_ENTRIES) : [];
  } catch {
    return [];
  }
}

export function appendAuditLog(event: string, detail: string, severity: AuditSeverity = 'info'): void {
  try {
    const existing = loadAuditLogs();
    const d = new Date();
    const ts = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    const next: SecurityAuditEntry[] = [
      {
        id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: ts,
        event: sanitizeText(event, 80),
        detail: sanitizeText(detail, 160),
        severity,
      },
      ...existing,
    ].slice(0, MAX_AUDIT_ENTRIES);
    localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAuditLogs(): void {
  try {
    localStorage.removeItem(AUDIT_LOG_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function useSubmitGuard() {
  const lockedRef = useRef<Set<string>>(new Set());

  const runGuarded = useCallback(async <T,>(key: string, fn: () => T | Promise<T>): Promise<T | undefined> => {
    if (lockedRef.current.has(key)) return undefined;
    lockedRef.current.add(key);
    try {
      return await fn();
    } finally {
      window.setTimeout(() => {
        lockedRef.current.delete(key);
      }, 280);
    }
  }, []);

  return { runGuarded };
}
