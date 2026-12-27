export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  title: string;
  category: string;
  amount: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  note?: string;
  linkedCreditId?: string;
}

export type CreditStatus = 'unpaid' | 'partial' | 'paid';

export interface CreditEntry {
  id: string;
  customerName: string;
  phoneOrTag?: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  paidAmount: number;
  note: string;
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  status: CreditStatus;
  paidAt?: string;
}

export type ShelfStatus = 'backstock' | 'on_shelf';
export type ShelfPriority = 'urgent' | 'normal';

export interface ShelfItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  shelfZone: string;
  priority: ShelfPriority;
  status: ShelfStatus;
  note?: string;
  addedDate: string; // YYYY-MM-DD
  placedAt?: string;
}

export interface CatalogProduct {
  id: string;
  name: string;
  sellingPrice: number;
  costPrice?: number;
  unit: string;
  category: string;
  barcode?: string;
  updatedAt: string;
}

export type ScanMode = 'checkout' | 'credit_log' | 'receipt' | 'restock';
export type PriceSource = 'catalog' | 'image_label' | 'receipt' | 'suggested' | 'manual';

export interface ScanLineItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  costPrice?: number;
  category: string;
  priceSource: PriceSource;
  suggestedPrice?: number;
  matchedCatalogId?: string;
  confidence?: number;
  note?: string;
  saveToCatalog?: boolean;
}

export interface CreditScanItem {
  id: string;
  customerName: string;
  phoneOrTag?: string;
  itemName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  priceSource: PriceSource;
  suggestedPrice?: number;
  matchedCatalogId?: string;
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  note: string;
  confidence?: number;
}

export type NoteSheetTheme = 'pastel_notebook' | 'formal_receipt';

export interface NoteSheetLine {
  id: string;
  name: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  totalAmount: number;
  paidAmount: number;
  status: 'unpaid' | 'partial' | 'paid';
  date?: string;
  dueDate?: string;
  note?: string;
}

export interface NoteSheetGroup {
  groupTitle: string;
  subtitle?: string;
  totalAmount: number;
  totalPaid: number;
  totalOwed: number;
  items: NoteSheetLine[];
}

export interface NoteSheetPayload {
  title: string;
  subtitle: string;
  shopName: string;
  generatedDate: string; // YYYY-MM-DD
  kind: 'credit_summary' | 'customer_bill' | 'checkout_bill';
  groups: NoteSheetGroup[];
  grandTotal: number;
  grandOwed: number;
  grandPaid: number;
  discountAmount?: number;
  vatAmount?: number;
  footerNote?: string;
}

export interface ShopMeta {
  shopName: string;
  dailyGoal: number; // 0 means target disabled
  updatedAt: string;
}

export interface ShopState {
  version: 1;
  meta: ShopMeta;
  transactions: Transaction[];
  credits: CreditEntry[];
  shelfItems: ShelfItem[];
  catalog: CatalogProduct[];
}

export type TabId = 'overview' | 'scanner' | 'ledger' | 'credits' | 'shelf' | 'backup';

export interface ToastNotice {
  id: number;
  message: string;
  tone: 'emerald' | 'amber' | 'slate' | 'rose';
  canUndo: boolean;
}

export interface CustomerCreditSummary {
  customerName: string;
  phoneOrTag?: string;
  totalOwed: number;
  totalPaid: number;
  unpaidCount: number;
  items: CreditEntry[];
}

export interface DailyChartPoint {
  date: string;
  shortLabel: string;
  thaiDate: string;
  income: number;
  expense: number;
  net: number;
}

export interface ZoneSummary {
  zone: string;
  total: number;
  onShelf: number;
  backstock: number;
  urgent: number;
  pct: number;
}

export interface CreditDraft {
  itemName: string;
  quantity: number;
  unitPrice: number;
  note: string;
}

export const INCOME_CATEGORIES = [
  'ขายหน้าร้าน',
  'เครื่องดื่ม',
  'ของชำ / ขนม',
  'เก็บเงินเซ็นของ',
  'ขายส่ง / ออร์เดอร์',
  'รายรับอื่นๆ',
] as const;

export const EXPENSE_CATEGORIES = [
  'รับของเข้าร้าน',
  'น้ำแข็ง / ถุง / วัสดุ',
  'ค่าน้ำ / ค่าไฟ',
  'ค่าเดินทาง / ขนส่ง',
  'ค่าใช้จ่ายอื่นๆ',
] as const;

export const SHELF_ZONES = [
  'ตู้แช่เย็นชั้น 1 (บน)',
  'ตู้แช่เย็นชั้น 2 (กลาง)',
  'ชั้นวางขนม A',
  'ชั้นวางของชำ B',
  'หน้าเคาน์เตอร์คิดเงิน',
  'ชั้นวางเครื่องปรุง C',
] as const;

export const SHELF_CATEGORIES = [
  'เครื่องดื่ม',
  'บะหมี่ / อาหารแห้ง',
  'ขนมขบเคี้ยว',
  'ของใช้ในบ้าน',
  'เครื่องปรุง',
  'นม / กาแฟ',
] as const;
