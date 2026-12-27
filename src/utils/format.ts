import type { CatalogProduct, CreditEntry, ShelfItem, ShopState, Transaction } from '../types/shop';
import { clampMoney, neutralizeCsvFormula, safeJsonParse, sanitizeText } from './security';

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const THAI_DAYS_SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const THAI_DAYS_LONG = [
  'วันอาทิตย์',
  'วันจันทร์',
  'วันอังคาร',
  'วันพุธ',
  'วันพฤหัสบดี',
  'วันศุกร์',
  'วันเสาร์',
];

export function getLocalISODate(offsetDays = 0): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return getLocalISODate(0);
}

export function getCurrentTimeHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function formatBaht(amount: number, showSign = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = Math.abs(safe).toLocaleString('th-TH', {
    maximumFractionDigits: 2,
    minimumFractionDigits: Number.isInteger(safe) ? 0 : 2,
  });
  if (safe < 0) return `-฿${formatted}`;
  if (showSign && safe > 0) return `+฿${formatted}`;
  return `฿${formatted}`;
}

export function formatThaiDate(isoDate?: string): string {
  if (!isoDate) return '-';
  const today = getTodayISO();
  const yesterday = getLocalISODate(-1);
  if (isoDate === today) return 'วันนี้';
  if (isoDate === yesterday) return 'เมื่อวาน';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [y, m, d] = parts;
  const buddhistYear = y + 543;
  return `${d} ${THAI_MONTHS_SHORT[m - 1] ?? ''} ${String(buddhistYear).slice(-2)}`;
}

export function formatThaiFullDate(date = new Date()): string {
  const dayName = THAI_DAYS_LONG[date.getDay()];
  const dayNum = date.getDate();
  const monthName = THAI_MONTHS_SHORT[date.getMonth()];
  const buddhistYear = date.getFullYear() + 543;
  return `${dayName}ที่ ${dayNum} ${monthName} ${buddhistYear}`;
}

export function getDaysMeta(days: 7 | 30): Array<{ date: string; shortLabel: string; thaiDate: string }> {
  const list = [];
  for (let offset = -(days - 1); offset <= 0; offset += 1) {
    const iso = getLocalISODate(offset);
    const [y, m, d] = iso.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const shortLabel =
      days === 7
        ? offset === 0
          ? 'วันนี้'
          : THAI_DAYS_SHORT[dateObj.getDay()]
        : `${d}/${m}`;
    list.push({
      date: iso,
      shortLabel,
      thaiDate: `${d} ${THAI_MONTHS_SHORT[m - 1]} ${String(y + 543).slice(-2)}`,
    });
  }
  return list;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function escapeCSVCell(value: unknown): string {
  const safe = neutralizeCsvFormula(value);
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportToJson(state: ShopState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, `shop1-backup-${getTodayISO()}.json`);
}

const MAX_IMPORT_ROWS = 5000;

export function parseImportedJson(raw: string): ShopState {
  const parsed = safeJsonParse<Partial<ShopState>>(raw, 5_000_000);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('โครงสร้างไฟล์ไม่ถูกต้อง');
  }
  if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.credits) || !Array.isArray(parsed.shelfItems)) {
    throw new Error('ไม่พบข้อมูลบัญชี สมุดเซ็นของ หรือรายการของวางขายในไฟล์นี้');
  }
  const meta = parsed.meta as Partial<ShopState['meta']> | undefined;
  const transactions: Transaction[] = parsed.transactions
    .slice(0, MAX_IMPORT_ROWS)
    .filter((t): t is Transaction => Boolean(t && typeof t === 'object'))
    .map((t) => ({
      id: sanitizeText(t.id || generateId('tx'), 64),
      type: (t.type === 'expense' ? 'expense' : 'income') as Transaction['type'],
      title: sanitizeText(t.title, 160) || 'รายการนำเข้า',
      category: sanitizeText(t.category, 80) || 'ทั่วไป',
      amount: clampMoney(t.amount),
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(t.date ?? '')) ? String(t.date) : getTodayISO(),
      time: /^\d{2}:\d{2}/.test(String(t.time ?? '')) ? String(t.time).slice(0, 5) : getCurrentTimeHHMM(),
      note: t.note ? sanitizeText(t.note, 300) : undefined,
      linkedCreditId: t.linkedCreditId ? sanitizeText(t.linkedCreditId, 64) : undefined,
    }))
    .filter((t) => t.amount > 0);

  const credits: CreditEntry[] = parsed.credits
    .slice(0, MAX_IMPORT_ROWS)
    .filter((c): c is CreditEntry => Boolean(c && typeof c === 'object'))
    .map((c) => {
      const qty = Math.max(1, Math.min(100_000, Number(c.quantity) || 1));
      const unitPrice = clampMoney(c.unitPrice);
      const totalAmount = clampMoney(c.totalAmount ?? qty * unitPrice);
      const paidAmount = Math.min(totalAmount, clampMoney(c.paidAmount));
      const status: CreditEntry['status'] =
        paidAmount >= totalAmount && totalAmount > 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';
      return {
        id: sanitizeText(c.id || generateId('cr'), 64),
        customerName: sanitizeText(c.customerName, 120) || 'ไม่ระบุชื่อ',
        phoneOrTag: c.phoneOrTag ? sanitizeText(c.phoneOrTag, 80) : undefined,
        itemName: sanitizeText(c.itemName, 200) || 'สินค้า',
        quantity: qty,
        unitPrice,
        totalAmount,
        paidAmount,
        note: sanitizeText(c.note ?? '', 400),
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(c.date ?? '')) ? String(c.date) : getTodayISO(),
        dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(c.dueDate ?? '')) ? String(c.dueDate) : undefined,
        status,
        paidAt: /^\d{4}-\d{2}-\d{2}$/.test(String(c.paidAt ?? '')) ? String(c.paidAt) : undefined,
      };
    });

  const shelfItems: ShelfItem[] = parsed.shelfItems
    .slice(0, MAX_IMPORT_ROWS)
    .filter((s): s is ShelfItem => Boolean(s && typeof s === 'object'))
    .map((s) => ({
      id: sanitizeText(s.id || generateId('sh'), 64),
      name: sanitizeText(s.name, 160) || 'สินค้า',
      category: sanitizeText(s.category, 80) || 'ทั่วไป',
      quantity: Math.max(1, Math.min(100_000, Number(s.quantity) || 1)),
      unit: sanitizeText(s.unit, 40) || 'ชิ้น',
      shelfZone: sanitizeText(s.shelfZone, 80) || 'ชั้นวางของชำ B',
      priority: s.priority === 'urgent' ? 'urgent' : 'normal',
      status: s.status === 'on_shelf' ? 'on_shelf' : 'backstock',
      note: s.note ? sanitizeText(s.note, 300) : undefined,
      addedDate: /^\d{4}-\d{2}-\d{2}$/.test(String(s.addedDate ?? '')) ? String(s.addedDate) : getTodayISO(),
      placedAt: /^\d{4}-\d{2}-\d{2}$/.test(String(s.placedAt ?? '')) ? String(s.placedAt) : undefined,
    }));

  const rawCat = Array.isArray(parsed.catalog) ? parsed.catalog : [];
  const catalog: CatalogProduct[] = rawCat
    .slice(0, MAX_IMPORT_ROWS)
    .filter((p): p is CatalogProduct => Boolean(p && typeof p === 'object'))
    .map((p) => ({
      id: sanitizeText(p.id || generateId('cat'), 64),
      name: sanitizeText(p.name, 160),
      sellingPrice: clampMoney(p.sellingPrice),
      costPrice: p.costPrice !== undefined ? clampMoney(p.costPrice) : undefined,
      unit: sanitizeText(p.unit, 40) || 'ชิ้น',
      category: sanitizeText(p.category, 80) || 'เครื่องดื่ม',
      barcode: p.barcode ? sanitizeText(p.barcode, 64) : undefined,
      updatedAt: new Date().toISOString(),
    }))
    .filter((p) => p.name && p.sellingPrice > 0);

  return {
    version: 1,
    meta: {
      shopName: sanitizeText(meta?.shopName, 80) || 'ร้านค้า 1',
      dailyGoal: clampMoney(meta?.dailyGoal),
      updatedAt: new Date().toISOString(),
    },
    transactions,
    credits,
    shelfItems,
    catalog,
  };
}

export function exportCatalogCSV(catalog: CatalogProduct[]): void {
  const headers = ['ชื่อสินค้า', 'ราคาขาย (บาท)', 'ราคาทุน (บาท)', 'หน่วย', 'หมวดหมู่', 'บาร์โค้ด'];
  const rows = catalog.map((c) => [
    c.name,
    c.sellingPrice,
    c.costPrice ?? '',
    c.unit,
    c.category,
    c.barcode ?? '',
  ]);
  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCSVCell).join(',')).join('\r\n');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `shop1-catalog-${getTodayISO()}.csv`);
}

export function parseCatalogCSV(raw: string): Omit<CatalogProduct, 'id' | 'updatedAt'>[] {
  if (raw.length > 5_000_000) throw new Error('ไฟล์ CSV ใหญ่เกินกำหนด (สูงสุด 5 MB)');
  const clean = raw.replace(/^\uFEFF/, '').trim();
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('ไฟล์ CSV ต้องมีแถวหัวตารางและรายการสินค้าอย่างน้อย 1 แถว');
  }
  const rows: Omit<CatalogProduct, 'id' | 'updatedAt'>[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCSVLine(lines[i]);
    if (cols.length < 2) continue;
    const name = cols[0] || '';
    const sellingPrice = Number((cols[1] || '').replace(/[,฿\s]/g, ''));
    const rawCost = (cols[2] || '').replace(/[,฿\s]/g, '');
    const costPrice = rawCost && Number.isFinite(Number(rawCost)) && Number(rawCost) >= 0 ? Number(rawCost) : undefined;
    const unit = cols[3] || 'ชิ้น';
    const category = cols[4] || 'เครื่องดื่ม';
    const barcode = cols[5] || undefined;
    if (!name || !Number.isFinite(sellingPrice) || sellingPrice <= 0) continue;
    rows.push({ name, sellingPrice, costPrice, unit, category, barcode });
  }
  if (rows.length === 0) {
    throw new Error('ไม่พบสินค้าที่อ่านได้ในไฟล์ CSV กรุณาใช้รูปแบบ [ชื่อสินค้า, ราคาขาย, ราคาทุน, หน่วย, หมวดหมู่, บาร์โค้ด]');
  }
  return rows;
}

export function parseTransactionsCSV(raw: string): Omit<Transaction, 'id'>[] {
  if (raw.length > 5_000_000) throw new Error('ไฟล์ CSV ใหญ่เกินกำหนด (สูงสุด 5 MB)');
  const clean = raw.replace(/^\uFEFF/, '').trim();
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('ไฟล์ CSV ต้องมีแถวหัวตารางและข้อมูลอย่างน้อย 1 รายการ');
  }
  const rows: Omit<Transaction, 'id'>[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCSVLine(lines[i]);
    if (cols.length < 4) continue;
    // Supports either exported format [วันที่, เวลา, ประเภท, รายการ, หมวดหมู่, จำนวนเงิน, หมายเหตุ]
    // or simple format [วันที่, ประเภท, รายการ, จำนวนเงิน]
    const isFullFormat = cols.length >= 6;
    const rawDate = cols[0] || getTodayISO();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getTodayISO();
    const time = isFullFormat && /^\d{2}:\d{2}/.test(cols[1]) ? cols[1].slice(0, 5) : getCurrentTimeHHMM();
    const rawType = (isFullFormat ? cols[2] : cols[1]) || '';
    const title = (isFullFormat ? cols[3] : cols[2]) || '';
    const category = isFullFormat ? cols[4] || 'ขายหน้าร้าน' : 'ขายหน้าร้าน';
    const rawAmount = Number((isFullFormat ? cols[5] : cols[3]).replace(/[,฿\s]/g, ''));
    const note = isFullFormat ? cols[6] || undefined : cols[4] || undefined;

    if (!title || !Number.isFinite(rawAmount) || rawAmount === 0) continue;
    const isExpense = rawType.includes('จ่าย') || rawType.toLowerCase() === 'expense' || rawAmount < 0;

    rows.push({
      type: isExpense ? 'expense' : 'income',
      title,
      category: category || (isExpense ? 'ค่าใช้จ่ายอื่นๆ' : 'ขายหน้าร้าน'),
      amount: Math.abs(rawAmount),
      date,
      time,
      note,
    });
  }
  if (rows.length === 0) {
    throw new Error('ไม่พบแถวรายการที่อ่านได้ในไฟล์ CSV กรุณาใช้รูปแบบเดียวกับไฟล์ส่งออก CSV ของระบบ');
  }
  return rows;
}

export function exportTransactionsCSV(transactions: Transaction[]): void {
  const headers = ['วันที่', 'เวลา', 'ประเภท', 'รายการ', 'หมวดหมู่', 'จำนวนเงิน (บาท)', 'หมายเหตุ'];
  const rows = transactions.map((t) => [
    t.date,
    t.time,
    t.type === 'income' ? 'รายรับ' : 'รายจ่าย',
    t.title,
    t.category,
    t.type === 'income' ? t.amount : -t.amount,
    t.note ?? '',
  ]);
  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCSVCell).join(',')).join('\r\n');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `shop1-ledger-${getTodayISO()}.csv`);
}

export function exportCreditsCSV(credits: CreditEntry[]): void {
  const headers = [
    'วันที่จด',
    'ชื่อลูกค้า',
    'ข้อมูลติดต่อ',
    'รายการของ',
    'จำนวน',
    'ราคาต่อหน่วย',
    'ยอดรวม',
    'จ่ายแล้ว',
    'คงเหลือค้างจ่าย',
    'สถานะ',
    'โน๊ต',
    'วันนัดจ่าย',
  ];
  const rows = credits.map((c) => [
    c.date,
    c.customerName,
    c.phoneOrTag ?? '',
    c.itemName,
    c.quantity,
    c.unitPrice,
    c.totalAmount,
    c.paidAmount,
    Math.max(0, c.totalAmount - c.paidAmount),
    c.status === 'paid' ? 'จ่ายครบแล้ว' : c.status === 'partial' ? 'จ่ายบางส่วน' : 'ยังไม่จ่าย',
    c.note,
    c.dueDate ?? '',
  ]);
  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCSVCell).join(',')).join('\r\n');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `shop1-credits-${getTodayISO()}.csv`);
}

export function exportShelfCSV(items: ShelfItem[]): void {
  const headers = [
    'วันที่เพิ่ม',
    'ชื่อสินค้า',
    'หมวดหมู่',
    'จำนวน',
    'หน่วย',
    'โซนที่วาง',
    'ความเร่งด่วน',
    'สถานะ',
    'โน๊ต',
    'วันที่นำไปวาง',
  ];
  const rows = items.map((s) => [
    s.addedDate,
    s.name,
    s.category,
    s.quantity,
    s.unit,
    s.shelfZone,
    s.priority === 'urgent' ? 'ด่วน' : 'ปกติ',
    s.status === 'on_shelf' ? 'วางหน้าร้านแล้ว' : 'ยังไม่เอาออกไปวาง',
    s.note ?? '',
    s.placedAt ?? '',
  ]);
  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCSVCell).join(',')).join('\r\n');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `shop1-shelf-${getTodayISO()}.csv`);
}
