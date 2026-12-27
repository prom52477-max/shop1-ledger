import { GoogleGenAI } from '@google/genai';
import {
  SHELF_CATEGORIES,
  type CatalogProduct,
  type CreditScanItem,
  type PriceSource,
  type ScanLineItem,
  type ScanMode,
} from '../types/shop';
import { generateId, getTodayISO } from './format';
import { appendAuditLog, validateColabHttpsUrl, validateImageFile } from './security';

export type AiVisionProvider = 'colab' | 'gemini';
export type GeminiVisionModel = 'gemini-helium' | 'gemini-3.5-flash-lite';

export const AI_PROVIDER_STORAGE = 'shop1_ai_provider_v1';
export const COLAB_URL_STORAGE = 'shop1_colab_url_v1';
export const COLAB_PIN_STORAGE = 'shop1_colab_pin_v1';
export const GEMINI_KEY_STORAGE = 'shop1_gemini_api_key_v1';
export const GEMINI_MODEL_STORAGE = 'shop1_gemini_model_v1';

export const COLAB_NOTEBOOK_URL =
  'https://colab.research.google.com/github/prom52477-max/shop1-ledger/blob/main/colab/shop1_vision_colab.ipynb';

export const GEMINI_MODELS: Array<{ id: GeminiVisionModel; label: string; note: string }> = [
  { id: 'gemini-helium', label: 'Gemini Helium (แนะนำ)', note: 'แม่นยำสูง อ่านไทยและรูปสินค้าได้ดี' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite', note: 'ตอบไว ประหยัดโควตาฟรี' },
];

export function loadAiProvider(): AiVisionProvider {
  try {
    const raw = localStorage.getItem(AI_PROVIDER_STORAGE);
    if (raw === 'gemini' || raw === 'colab') return raw;
    return 'colab';
  } catch {
    return 'colab';
  }
}

export function saveAiProvider(provider: AiVisionProvider): void {
  try {
    localStorage.setItem(AI_PROVIDER_STORAGE, provider);
  } catch {
    // Ignore storage errors
  }
}

export function normalizeColabUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function loadColabUrl(): string {
  try {
    return localStorage.getItem(COLAB_URL_STORAGE)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveColabUrl(url: string): void {
  try {
    const clean = normalizeColabUrl(url);
    if (!clean) localStorage.removeItem(COLAB_URL_STORAGE);
    else localStorage.setItem(COLAB_URL_STORAGE, clean);
  } catch {
    // Ignore storage errors
  }
}

export function loadColabPin(): string {
  try {
    return localStorage.getItem(COLAB_PIN_STORAGE)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveColabPin(pin: string): void {
  try {
    const clean = pin.trim();
    if (!clean) localStorage.removeItem(COLAB_PIN_STORAGE);
    else localStorage.setItem(COLAB_PIN_STORAGE, clean);
  } catch {
    // Ignore storage errors
  }
}

export function loadGeminiApiKey(): string {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  try {
    const clean = key.trim();
    if (!clean) localStorage.removeItem(GEMINI_KEY_STORAGE);
    else localStorage.setItem(GEMINI_KEY_STORAGE, clean);
  } catch {
    // Ignore storage errors
  }
}

export function loadGeminiModel(): GeminiVisionModel {
  try {
    const raw = localStorage.getItem(GEMINI_MODEL_STORAGE);
    if (raw === 'gemini-3.5-flash-lite' || raw === 'gemini-helium') return raw;
    return 'gemini-helium';
  } catch {
    return 'gemini-helium';
  }
}

export function saveGeminiModel(model: GeminiVisionModel): void {
  try {
    localStorage.setItem(GEMINI_MODEL_STORAGE, model);
  } catch {
    // Ignore storage errors
  }
}

export interface CompressedImage {
  base64: string;
  mimeType: 'image/jpeg';
  dataUrl: string;
  width: number;
  height: number;
}

export function compressImageToBase64(
  file: File,
  maxDim = 1600,
  quality = 0.85,
): Promise<CompressedImage> {
  return new Promise((resolve, reject) => {
    try {
      validateImageFile(file);
    } catch (err) {
      reject(err instanceof Error ? err : new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('เบราว์เซอร์ไม่รองรับการย่อรูปภาพ'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        resolve({ base64, mimeType: 'image/jpeg', dataUrl, width, height });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export interface AnalyzeResult {
  summaryTitle: string;
  items: ScanLineItem[];
  receiptDiscount: number;
  receiptVatIncluded: boolean;
  receiptVatAmount: number;
  aiNote: string;
}

export interface AnalyzeCreditResult {
  summaryTitle: string;
  entries: CreditScanItem[];
  aiNote: string;
}

const ALLOWED_SOURCES: PriceSource[] = ['catalog', 'image_label', 'receipt', 'suggested', 'manual'];
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const SCAN_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    summary_title: {
      type: 'string',
      description: 'Short Thai summary title of the scanned items or receipt.',
    },
    items: {
      type: 'array',
      description: 'Every distinct product or receipt line item identified in the image.',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Thai product name with brand/size when visible.',
          },
          quantity: {
            type: 'number',
            description: 'Count of this item visible in the photo or listed on the receipt (>= 1).',
          },
          unit: {
            type: 'string',
            description: 'Thai unit such as ชิ้น, ขวด, กระป๋อง, ซอง, แพ็ค, ลัง, กล่อง.',
          },
          unit_price: {
            type: 'number',
            description:
              'Exact unit price in THB if matched in shop catalog OR printed on a visible price sticker/receipt. Return 0 if price is not visible and not in catalog.',
          },
          price_source: {
            type: 'string',
            enum: ['catalog', 'image_label', 'receipt', 'suggested', 'manual'],
            description:
              'Where unit_price came from: catalog, image_label, receipt, suggested, or manual.',
          },
          suggested_price: {
            type: ['number', 'null'],
            description:
              'Optional rough Thai retail unit price estimate ONLY when unit_price is 0 and no price tag is visible; null otherwise.',
          },
          matched_catalog_id: {
            type: ['string', 'null'],
            description: 'Exact catalog id if matched with shop catalog, otherwise null.',
          },
          category: {
            type: 'string',
            enum: [...SHELF_CATEGORIES],
            description: 'Best matching Thai product category.',
          },
          confidence: {
            type: 'number',
            description: 'Confidence from 0 to 1 for item recognition and quantity count.',
          },
          note: {
            type: ['string', 'null'],
            description: 'Short Thai note if anything is partially occluded, blurry, or needs checking.',
          },
        },
        required: [
          'name',
          'quantity',
          'unit',
          'unit_price',
          'price_source',
          'suggested_price',
          'matched_catalog_id',
          'category',
          'confidence',
          'note',
        ],
      },
    },
    receipt_discount: {
      type: 'number',
      description: 'Total discount printed on a receipt in THB, or 0 if none/not a receipt.',
    },
    receipt_vat_included: {
      type: 'boolean',
      description: 'True if the receipt explicitly states VAT 7% is included.',
    },
    receipt_vat_amount: {
      type: 'number',
      description: 'VAT amount printed on a receipt in THB, or 0 if none.',
    },
    ai_note: {
      type: 'string',
      description: 'Short, helpful Thai summary advising the shopkeeper what to double-check.',
    },
  },
  required: [
    'summary_title',
    'items',
    'receipt_discount',
    'receipt_vat_included',
    'receipt_vat_amount',
    'ai_note',
  ],
};

const CREDIT_SCAN_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    summary_title: {
      type: 'string',
      description: 'Short Thai summary title of the scanned credit/IOU notebook or slip.',
    },
    entries: {
      type: 'array',
      description: 'Every credit/IOU line item for every customer found in the image.',
      items: {
        type: 'object',
        properties: {
          customer_name: {
            type: 'string',
            description: 'Thai/English customer name written in the image (empty string if unreadable or missing).',
          },
          phone_or_tag: {
            type: ['string', 'null'],
            description: 'Optional phone number, house number, or nickname tag visible beside the customer name.',
          },
          item_name: {
            type: 'string',
            description: 'Thai product or item description.',
          },
          quantity: {
            type: 'number',
            description: 'Quantity bought on credit (>= 1).',
          },
          unit: {
            type: 'string',
            description: 'Thai unit such as ชิ้น, ขวด, กระป๋อง, ซอง, แพ็ค.',
          },
          unit_price: {
            type: 'number',
            description:
              'Exact unit price in THB if matched in catalog OR written/printed in the image. Return 0 if unknown.',
          },
          price_source: {
            type: 'string',
            enum: ['catalog', 'image_label', 'receipt', 'suggested', 'manual'],
          },
          suggested_price: {
            type: ['number', 'null'],
            description: 'Optional rough Thai retail estimate ONLY when unit_price is 0; null otherwise.',
          },
          matched_catalog_id: {
            type: ['string', 'null'],
            description: 'Exact catalog id if matched with shop catalog, otherwise null.',
          },
          date: {
            type: ['string', 'null'],
            description: 'YYYY-MM-DD date if written in the image, otherwise null.',
          },
          due_date: {
            type: ['string', 'null'],
            description: 'YYYY-MM-DD promised pay date if written in the image, otherwise null.',
          },
          note: {
            type: 'string',
            description: 'Short Thai note summarizing unpaid details or handwritten remarks.',
          },
          confidence: {
            type: 'number',
            description: 'Confidence from 0 to 1.',
          },
        },
        required: [
          'customer_name',
          'phone_or_tag',
          'item_name',
          'quantity',
          'unit',
          'unit_price',
          'price_source',
          'suggested_price',
          'matched_catalog_id',
          'date',
          'due_date',
          'note',
          'confidence',
        ],
      },
    },
    ai_note: {
      type: 'string',
      description: 'Short Thai summary advising what names/prices to double-check.',
    },
  },
  required: ['summary_title', 'entries', 'ai_note'],
};

function mapGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('401') || lower.includes('403') || lower.includes('api key') || lower.includes('invalid')) {
    return 'API Key ไม่ถูกต้องหรือหมดสิทธิ์ใช้งาน กรุณาตรวจสอบ Key จาก Google AI Studio';
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return 'ใช้งานเกินโควตาฟรีชั่วคราว กรุณารอสักครู่หรือสลับไปใช้ Google Colab ฟรี';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'เชื่อมต่ออินเทอร์เน็ตไม่ได้ กรุณาตรวจสอบสัญญาณแล้วลองใหม่อีกครั้ง';
  }
  return `วิเคราะห์รูปไม่สำเร็จ: ${raw}`;
}

function mapColabError(err: unknown, status?: number): string {
  if (status === 401) {
    return 'รหัส PIN สำหรับ Google Colab ไม่ถูกต้อง กรุณาตรวจสอบค่า ACCESS_PIN ในสมุด Colab';
  }
  if (status === 404 || status === 502 || status === 503 || status === 504) {
    return 'ไม่พบเซิร์ฟเวอร์ Google Colab (Tunnel อาจปิดหรือ Runtime หลับ) กรุณากด Run all ใน Colab ใหม่แล้ววางลิงก์ trycloudflare.com ล่าสุด';
  }
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('abort') || lower.includes('timeout')) {
    return 'Google Colab ใช้เวลานานเกินไป (เกิน 90 วินาที) กรุณาลองย่อรูปหรือสลับใช้โมเดล 3B ใน Colab';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
    return 'เชื่อมต่อลิงก์ Google Colab ไม่ได้ กรุณาตรวจสอบว่าแท็บ Colab ยังเปิดอยู่และลิงก์ https://xxxx.trycloudflare.com ถูกต้อง';
  }
  return `เชื่อมต่อ Google Colab ไม่สำเร็จ: ${raw}`;
}

function sanitizeProductScanResult(
  parsed: Record<string, unknown>,
  catalog: CatalogProduct[],
  mode: ScanMode,
): AnalyzeResult {
  const catalogById = new Map(catalog.map((c) => [c.id, c]));
  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];

  const items: ScanLineItem[] = rawItems
    .filter(
      (it): it is Record<string, unknown> =>
        Boolean(it) && typeof it === 'object' && typeof (it as Record<string, unknown>).name === 'string' && String((it as Record<string, unknown>).name).trim().length > 0,
    )
    .map((it) => {
      const matchedId = typeof it.matched_catalog_id === 'string' ? it.matched_catalog_id : null;
      const matched = matchedId ? catalogById.get(matchedId) : undefined;
      const rawSource = ALLOWED_SOURCES.includes(it.price_source as PriceSource)
        ? (it.price_source as PriceSource)
        : 'manual';
      const priceSource: PriceSource = matched ? 'catalog' : rawSource;
      const safeQty =
        Number.isFinite(Number(it.quantity)) && Number(it.quantity) > 0 ? Number(it.quantity) : 1;
      const rawPrice = Number(it.unit_price);
      const unitPrice = matched
        ? mode === 'receipt' && matched.costPrice !== undefined
          ? matched.costPrice
          : matched.sellingPrice
        : Number.isFinite(rawPrice) && rawPrice > 0
          ? rawPrice
          : 0;
      const rawSuggested = Number(it.suggested_price);
      const suggestedPrice =
        unitPrice === 0 && Number.isFinite(rawSuggested) && rawSuggested > 0 ? rawSuggested : undefined;
      const catStr = typeof it.category === 'string' ? it.category : '';
      const category = (SHELF_CATEGORIES as readonly string[]).includes(catStr)
        ? catStr
        : matched?.category ?? SHELF_CATEGORIES[0];

      return {
        id: generateId('scan'),
        name: matched ? matched.name : String(it.name).trim(),
        quantity: safeQty,
        unit: matched?.unit ?? (typeof it.unit === 'string' && it.unit.trim() ? it.unit.trim() : 'ชิ้น'),
        unitPrice,
        costPrice: matched?.costPrice,
        category,
        priceSource,
        suggestedPrice,
        matchedCatalogId: matched?.id,
        confidence:
          typeof it.confidence === 'number' && Number.isFinite(it.confidence)
            ? Math.max(0, Math.min(1, it.confidence))
            : undefined,
        note: typeof it.note === 'string' && it.note.trim() ? it.note.trim() : undefined,
        saveToCatalog: !matched && unitPrice > 0 && mode !== 'receipt',
      };
    });

  return {
    summaryTitle:
      typeof parsed.summary_title === 'string' && parsed.summary_title.trim()
        ? parsed.summary_title.trim()
        : 'ผลวิเคราะห์จากรูปภาพ',
    items,
    receiptDiscount:
      Number.isFinite(Number(parsed.receipt_discount)) && Number(parsed.receipt_discount) > 0
        ? Number(parsed.receipt_discount)
        : 0,
    receiptVatIncluded: Boolean(parsed.receipt_vat_included),
    receiptVatAmount:
      Number.isFinite(Number(parsed.receipt_vat_amount)) && Number(parsed.receipt_vat_amount) > 0
        ? Number(parsed.receipt_vat_amount)
        : 0,
    aiNote: typeof parsed.ai_note === 'string' ? parsed.ai_note.trim() : '',
  };
}

function sanitizeCreditScanResult(
  parsed: Record<string, unknown>,
  catalog: CatalogProduct[],
  defaultCustomerName?: string,
): AnalyzeCreditResult {
  const catalogById = new Map(catalog.map((c) => [c.id, c]));
  const today = getTodayISO();
  const fallbackCustomer = defaultCustomerName?.trim() || '';
  const rawEntries = Array.isArray(parsed.entries) ? parsed.entries : [];

  const entries: CreditScanItem[] = rawEntries
    .filter(
      (it): it is Record<string, unknown> =>
        Boolean(it) &&
        typeof it === 'object' &&
        typeof (it as Record<string, unknown>).item_name === 'string' &&
        String((it as Record<string, unknown>).item_name).trim().length > 0,
    )
    .map((it) => {
      const matchedId = typeof it.matched_catalog_id === 'string' ? it.matched_catalog_id : null;
      const matched = matchedId ? catalogById.get(matchedId) : undefined;
      const rawSource = ALLOWED_SOURCES.includes(it.price_source as PriceSource)
        ? (it.price_source as PriceSource)
        : 'manual';
      const priceSource: PriceSource = matched ? 'catalog' : rawSource;
      const safeQty =
        Number.isFinite(Number(it.quantity)) && Number(it.quantity) > 0 ? Number(it.quantity) : 1;
      const rawPrice = Number(it.unit_price);
      const unitPrice = matched
        ? matched.sellingPrice
        : Number.isFinite(rawPrice) && rawPrice > 0
          ? rawPrice
          : 0;
      const rawSuggested = Number(it.suggested_price);
      const suggestedPrice =
        unitPrice === 0 && Number.isFinite(rawSuggested) && rawSuggested > 0 ? rawSuggested : undefined;
      const rawDate = typeof it.date === 'string' ? it.date.trim() : '';
      const rawDue = typeof it.due_date === 'string' ? it.due_date.trim() : '';
      const rawCustomer = typeof it.customer_name === 'string' ? it.customer_name.trim() : '';

      return {
        id: generateId('crscan'),
        customerName: rawCustomer || fallbackCustomer,
        phoneOrTag:
          typeof it.phone_or_tag === 'string' && it.phone_or_tag.trim()
            ? it.phone_or_tag.trim()
            : undefined,
        itemName: matched ? matched.name : String(it.item_name).trim(),
        quantity: safeQty,
        unit: matched?.unit ?? (typeof it.unit === 'string' && it.unit.trim() ? it.unit.trim() : 'ชิ้น'),
        unitPrice,
        priceSource,
        suggestedPrice,
        matchedCatalogId: matched?.id,
        date: ISO_DATE_RE.test(rawDate) ? rawDate : today,
        dueDate: ISO_DATE_RE.test(rawDue) ? rawDue : undefined,
        note: typeof it.note === 'string' ? it.note.trim() : '',
        confidence:
          typeof it.confidence === 'number' && Number.isFinite(it.confidence)
            ? Math.max(0, Math.min(1, it.confidence))
            : undefined,
      };
    });

  return {
    summaryTitle:
      typeof parsed.summary_title === 'string' && parsed.summary_title.trim()
        ? parsed.summary_title.trim()
        : 'ผลอ่านสมุดเซ็นของจากรูปภาพ',
    entries,
    aiNote: typeof parsed.ai_note === 'string' ? parsed.ai_note.trim() : '',
  };
}

async function callColabAnalyze(params: {
  colabUrl: string;
  colabPin?: string;
  body: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const checked = validateColabHttpsUrl(params.colabUrl);
  if (!checked.ok) {
    appendAuditLog('บล็อก URL ไม่ปลอดภัย', params.colabUrl.slice(0, 60), 'warn');
    throw new Error(checked.error);
  }
  const baseUrl = checked.url;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 90000);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.colabPin?.trim()) headers['X-Colab-Pin'] = params.colabPin.trim();
    const res = await fetch(`${baseUrl}/analyze`, {
      method: 'POST',
      headers,
      body: JSON.stringify(params.body),
      signal: controller.signal,
    });
    if (!res.ok) {
      let detail = '';
      try {
        const errJson = (await res.json()) as { detail?: string };
        detail = errJson.detail || '';
      } catch {
        // Ignore parse error
      }
      throw new Error(mapColabError(new Error(detail || `HTTP ${res.status}`), res.status));
    }
    appendAuditLog('วิเคราะห์รูปผ่าน Google Colab', `mode=${String(params.body.mode ?? 'checkout')}`, 'secure');
    return (await res.json()) as Record<string, unknown>;
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('รหัส PIN')) throw err;
    if (err instanceof Error && err.message.startsWith('ไม่พบเซิร์ฟเวอร์ Google Colab')) throw err;
    throw new Error(mapColabError(err));
  } finally {
    window.clearTimeout(timer);
  }
}

export async function testColabConnection(
  colabUrl: string,
  colabPin?: string,
): Promise<{ ok: boolean; message: string }> {
  const checked = validateColabHttpsUrl(colabUrl);
  if (!checked.ok) {
    appendAuditLog('บล็อก URL Colab ไม่ปลอดภัย', colabUrl.slice(0, 60), 'warn');
    return { ok: false, message: checked.error };
  }
  const baseUrl = checked.url;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  try {
    const headers: Record<string, string> = {};
    if (colabPin?.trim()) headers['X-Colab-Pin'] = colabPin.trim();
    const res = await fetch(`${baseUrl}/health`, { method: 'GET', headers, signal: controller.signal });
    if (!res.ok) {
      return { ok: false, message: mapColabError(new Error(`HTTP ${res.status}`), res.status) };
    }
    const data = (await res.json()) as { ok?: boolean; model?: string; device?: string };
    if (data.ok) {
      appendAuditLog('เชื่อมต่อ Google Colab สำเร็จ', data.model || 'Qwen2.5-VL', 'secure');
      return {
        ok: true,
        message: `เชื่อมต่อ Google Colab ฟรีสำเร็จ (${data.model || 'Qwen2.5-VL'} · ${data.device || 'gpu'})`,
      };
    }
    return { ok: false, message: 'เชื่อมต่อได้แต่เซิร์ฟเวอร์ยังไม่พร้อมใช้งาน' };
  } catch (err) {
    return { ok: false, message: mapColabError(err) };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function analyzeProductImage(params: {
  provider?: AiVisionProvider;
  colabUrl?: string;
  colabPin?: string;
  apiKey?: string;
  model: GeminiVisionModel;
  base64: string;
  mimeType: string;
  mode: ScanMode;
  catalog: CatalogProduct[];
}): Promise<AnalyzeResult> {
  const { colabUrl, colabPin, apiKey, model, base64, mimeType, mode, catalog } = params;
  const provider: AiVisionProvider = params.provider ?? (apiKey?.trim() ? 'gemini' : 'colab');

  const catalogCompact = catalog.slice(0, 150).map((c) => ({
    id: c.id,
    name: c.name,
    sellingPrice: c.sellingPrice,
    costPrice: c.costPrice ?? null,
    unit: c.unit,
    category: c.category,
  }));

  if (provider === 'colab') {
    const data = await callColabAnalyze({
      colabUrl: colabUrl ?? '',
      colabPin,
      body: {
        mode: mode === 'credit_log' ? 'checkout' : mode,
        image_base64: base64,
        mime_type: mimeType,
        catalog: catalogCompact,
      },
    });
    return sanitizeProductScanResult(data, catalog, mode);
  }

  const cleanKey = (apiKey ?? '').trim();
  if (!cleanKey) {
    throw new Error('กรุณาใส่ Gemini API Key ฟรีก่อนเริ่มวิเคราะห์รูปภาพ หรือสลับใช้ Google Colab ฟรี');
  }

  const modeInstructions =
    mode === 'receipt'
      ? 'This image is likely a wholesale/supplier RECEIPT, INVOICE, or handwritten bill (ใบเสร็จ/บิลส่งของ). Read every line item, quantity, unit price, discount, and VAT accurately.'
      : mode === 'restock'
        ? 'This image shows BACKSTOCK products/boxes/packs arriving for the shop shelf. Identify every product, count quantities carefully, and read visible pack/box labels.'
        : 'This image shows PRODUCTS at the shop counter for checkout pricing (สินค้าหน้าร้านสำหรับคิดเงิน). Identify each distinct product, count how many pieces are visible, and match prices from the catalog or visible price tags.';

  const prompt = `You are an expert Thai retail POS vision assistant for "ร้านค้า 1" (Thai grocery/convenience shop).
${modeInstructions}

Shop's real price catalog (JSON — prioritize matching these exact products and prices first):
${JSON.stringify(catalogCompact)}

Strict pricing rules:
1. If an item matches a product in the shop's catalog above, set matched_catalog_id to its id, set unit_price to its exact ${mode === 'receipt' ? 'costPrice if present otherwise sellingPrice' : 'sellingPrice'}, set price_source = "catalog", and suggested_price = null.
2. Otherwise, if a price sticker, printed price tag, or receipt line price is clearly visible in the image, set unit_price to that exact THB price, set price_source = "${mode === 'receipt' ? 'receipt' : 'image_label'}", and suggested_price = null.
3. Otherwise (no price visible and NOT in catalog), NEVER fabricate a definite price: set unit_price = 0, set price_source = "suggested" (if you can estimate a rough Thai retail price) and put the rough THB number in suggested_price, OR set price_source = "manual" and suggested_price = null.
4. Keep names, units, summary_title, note, and ai_note in clear, concise Thai. Count identical visible items into a single row with accurate quantity.`;

  try {
    const ai = new GoogleGenAI({ apiKey: cleanKey });
    const interaction = await ai.interactions.create({
      model,
      store: false,
      input: [
        { type: 'text', text: prompt },
        {
          type: 'image',
          data: base64,
          mime_type: mimeType,
          resolution: 'high',
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SCAN_RESPONSE_SCHEMA,
      },
    });

    const text = interaction.output_text;
    if (!text) {
      throw new Error('AI ไม่ได้ส่งข้อความผลลัพธ์กลับมา กรุณาลองถ่ายรูปให้ชัดขึ้นอีกครั้ง');
    }

    const parsed = JSON.parse(text) as Record<string, unknown>;
    return sanitizeProductScanResult(parsed, catalog, mode);
  } catch (err) {
    throw new Error(mapGeminiError(err));
  }
}

export async function analyzeCreditPhoto(params: {
  provider?: AiVisionProvider;
  colabUrl?: string;
  colabPin?: string;
  apiKey?: string;
  model: GeminiVisionModel;
  base64: string;
  mimeType: string;
  catalog: CatalogProduct[];
  existingCustomers: string[];
  defaultCustomerName?: string;
}): Promise<AnalyzeCreditResult> {
  const {
    colabUrl,
    colabPin,
    apiKey,
    model,
    base64,
    mimeType,
    catalog,
    existingCustomers,
    defaultCustomerName,
  } = params;
  const provider: AiVisionProvider = params.provider ?? (apiKey?.trim() ? 'gemini' : 'colab');

  const catalogCompact = catalog.slice(0, 150).map((c) => ({
    id: c.id,
    name: c.name,
    sellingPrice: c.sellingPrice,
    costPrice: c.costPrice ?? null,
    unit: c.unit,
    category: c.category,
  }));

  if (provider === 'colab') {
    const data = await callColabAnalyze({
      colabUrl: colabUrl ?? '',
      colabPin,
      body: {
        mode: 'credit_log',
        image_base64: base64,
        mime_type: mimeType,
        catalog: catalogCompact,
        existing_customers: existingCustomers.slice(0, 100),
        default_customer_name: defaultCustomerName?.trim() || '',
      },
    });
    return sanitizeCreditScanResult(data, catalog, defaultCustomerName);
  }

  const cleanKey = (apiKey ?? '').trim();
  if (!cleanKey) {
    throw new Error('กรุณาใส่ Gemini API Key ฟรีก่อนเริ่มอ่านรูปสมุดเซ็นของ หรือสลับใช้ Google Colab ฟรี');
  }

  const prompt = `You are an expert Thai grocery shop assistant for "ร้านค้า 1".
Read this image carefully: it may be a handwritten credit/IOU notebook (สมุดเซ็นของ), scribbled slip, or counter products bought on credit.
Extract EVERY person and EVERY item they took on credit into entries[].

Known customers (match spelling when clearly referring to the same person):
${JSON.stringify(existingCustomers.slice(0, 100))}

Default customer name if no customer name appears in the image:
${JSON.stringify(defaultCustomerName?.trim() || '')}

Shop's real price catalog (prioritize matching these exact prices first):
${JSON.stringify(catalogCompact)}

Strict pricing rules:
1. If matched in catalog above, set matched_catalog_id, exact sellingPrice as unit_price, price_source = "catalog", suggested_price = null.
2. Otherwise if a price is written/printed in the image, set unit_price to that exact THB number, price_source = "image_label" (or "receipt"), suggested_price = null.
3. Otherwise NEVER fabricate a definite price: set unit_price = 0, optional rough Thai retail estimate in suggested_price with price_source = "suggested", or null with price_source = "manual".
4. Preserve Thai customer names, unpaid notes, dates (YYYY-MM-DD when readable), and promised due dates cleanly.`;

  try {
    const ai = new GoogleGenAI({ apiKey: cleanKey });
    const interaction = await ai.interactions.create({
      model,
      store: false,
      input: [
        { type: 'text', text: prompt },
        {
          type: 'image',
          data: base64,
          mime_type: mimeType,
          resolution: 'high',
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CREDIT_SCAN_RESPONSE_SCHEMA,
      },
    });

    const text = interaction.output_text;
    if (!text) {
      throw new Error('AI ไม่ได้ส่งข้อความผลลัพธ์กลับมา กรุณาลองถ่ายรูปให้ชัดขึ้นอีกครั้ง');
    }

    const parsed = JSON.parse(text) as Record<string, unknown>;
    return sanitizeCreditScanResult(parsed, catalog, defaultCustomerName);
  } catch (err) {
    throw new Error(mapGeminiError(err));
  }
}

export async function testGeminiConnection(
  apiKey: string,
  model: GeminiVisionModel,
): Promise<{ ok: boolean; message: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return { ok: false, message: 'กรุณากรอก Gemini API Key ก่อนทดสอบ' };
  }
  try {
    const ai = new GoogleGenAI({ apiKey: cleanKey });
    const interaction = await ai.interactions.create({
      model,
      store: false,
      input: 'ตอบสั้นๆ ว่า OK',
    });
    if (interaction.output_text) {
      return { ok: true, message: `เชื่อมต่อ ${model} สำเร็จ พร้อมวิเคราะห์รูปสินค้าแล้ว` };
    }
    return { ok: false, message: 'เชื่อมต่อได้แต่ไม่ได้รับคำตอบ กรุณาลองอีกครั้ง' };
  } catch (err) {
    return { ok: false, message: mapGeminiError(err) };
  }
}
