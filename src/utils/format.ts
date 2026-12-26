import type { CreditEntry, ShelfItem, ShopState, Transaction } from '../types/shop';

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
  const str = String(value ?? '');
  const escaped = str.replace(/"/g, '""');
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

export function parseImportedJson(raw: string): ShopState {
  const parsed = JSON.parse(raw) as Partial<ShopState>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('โครงสร้างไฟล์ไม่ถูกต้อง');
  }
  if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.credits) || !Array.isArray(parsed.shelfItems)) {
    throw new Error('ไม่พบข้อมูลบัญชี สมุดเซ็นของ หรือรายการของวางขายในไฟล์นี้');
  }
  const meta = parsed.meta as Partial<ShopState['meta']> | undefined;
  return {
    version: 1,
    meta: {
      shopName:
        typeof meta?.shopName === 'string' && meta.shopName.trim() ? meta.shopName.trim() : 'ร้านค้า 1',
      dailyGoal:
        Number.isFinite(Number(meta?.dailyGoal)) && Number(meta?.dailyGoal) >= 0
          ? Number(meta?.dailyGoal)
          : 0,
      updatedAt: new Date().toISOString(),
    },
    transactions: parsed.transactions as Transaction[],
    credits: parsed.credits as CreditEntry[],
    shelfItems: parsed.shelfItems as ShelfItem[],
  };
}

export function parseTransactionsCSV(raw: string): Omit<Transaction, 'id'>[] {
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
