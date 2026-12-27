import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import {
  BookOpenCheck,
  Boxes,
  Calendar,
  Camera,
  Coffee,
  Download,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  Plus,
  Printer,
  Search,
  Settings,
  Sparkles,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  SHELF_CATEGORIES,
  SHELF_ZONES,
  type CreditDraft,
  type CreditEntry,
  type NoteSheetPayload,
  type ScanMode,
  type ShelfItem,
  type ShelfPriority,
  type TabId,
  type Transaction,
  type TransactionType,
} from './types/shop';
import {
  loadAiProvider,
  loadColabUrl,
  loadGeminiApiKey,
} from './utils/aiVision';
import {
  exportCreditsCSV,
  exportShelfCSV,
  exportToJson,
  exportTransactionsCSV,
  formatBaht,
  getCurrentTimeHHMM,
  getTodayISO,
} from './utils/format';
import {
  appendAuditLog,
  getAutoLockMinutes,
  hasAdminPin,
} from './utils/security';
import { useShopStore } from './hooks/useShopStore';
import { LiquidGlassCanvas } from './components/webgl/LiquidGlassCanvas';
import { ResponsiveBackdrop } from './components/webgl/ResponsiveBackdrop';
import {
  computeDesktopLiquidLayout,
  LIQUID_PAGE_META,
  type LiquidPageIndex,
} from './components/webgl/liquidLayouts';
import {
  AiAgentsLiquidPage,
  CustomersLiquidPage,
  FinanceLiquidPage,
  OverviewLiquidPage,
  ProductsLiquidPage,
  type AiActivityItem,
} from './components/liquid/LiquidPages';
import { CommandPalette } from './components/ui/CommandPalette';
import { Modal } from './components/ui/Modal';
import { Button } from './components/ui/Button';
import { UndoToast } from './components/ui/UndoToast';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { SecurityLockOverlay } from './components/ui/SecurityLockOverlay';

// Lazy-load heavy modal views (jsPDF, html2canvas, @google/genai) so phones boot fast
const LedgerView = lazy(() =>
  import('./components/views/LedgerView').then((m) => ({ default: m.LedgerView })),
);
const CreditBookView = lazy(() =>
  import('./components/views/CreditBookView').then((m) => ({ default: m.CreditBookView })),
);
const ShelfTrackerView = lazy(() =>
  import('./components/views/ShelfTrackerView').then((m) => ({ default: m.ShelfTrackerView })),
);
const PhotoScannerView = lazy(() =>
  import('./components/views/PhotoScannerView').then((m) => ({ default: m.PhotoScannerView })),
);
const BackupSettingsView = lazy(() =>
  import('./components/views/BackupSettingsView').then((m) => ({ default: m.BackupSettingsView })),
);
const NoteSheetStudioModal = lazy(() =>
  import('./components/ui/NoteSheetStudioModal').then((m) => ({ default: m.NoteSheetStudioModal })),
);

const DATA_MODE_KEY = 'doidao_data_mode_v2';
const REAL_AI_LOGS_KEY = 'shop1_real_ai_logs_v1';

const DEMO_AI_LOGS: AiActivityItem[] = [
  { time: '12:52', agent: 'น้องดาว', tone: 'blue', msg: 'ตอบแชทลูกค้า LINE OA และส่งโปรลดลาเต้ 10%' },
  { time: '12:41', agent: 'น้องคั่ว', tone: 'amber', msg: 'ตรวจพบเมล็ดกาแฟ ดอยดาว คั่วกลาง เหลือ 6 ถุง แนะนำสั่งเพิ่ม' },
  { time: '12:25', agent: 'น้องบัญชี', tone: 'green', msg: 'ออกใบแจ้งหนี้ B2B บจก. ล้านนาเทค จำนวน ฿18,500' },
  { time: '12:08', agent: 'น้องดาว', tone: 'blue', msg: 'รับออเดอร์ GrabFood #DD-4821 มูลค่า ฿385 เข้าคิวบาริสต้า' },
  { time: '11:47', agent: 'น้องบัญชี', tone: 'green', msg: 'สรุปสมุดเซ็นของรอบเช้าเป็นไฟล์ PDF สีพาสเทลเรียบร้อย' },
];

function loadRealAiLogs(): AiActivityItem[] {
  try {
    const raw = localStorage.getItem(REAL_AI_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is AiActivityItem =>
          Boolean(x && typeof x.time === 'string' && typeof x.agent === 'string' && typeof x.msg === 'string'),
      )
      .slice(0, 30);
  } catch {
    return [];
  }
}

function getAiStatusLabel(): string {
  const provider = loadAiProvider();
  if (provider === 'colab') {
    return loadColabUrl().trim() ? 'Google Colab พร้อมใช้' : 'รอตั้งค่า Colab';
  }
  return loadGeminiApiKey().trim() ? 'Gemini พร้อมใช้' : 'รอตั้งค่า Gemini';
}

const ModalFallback: React.FC = () => (
  <div className="py-12 text-center text-xs text-[#64748B]">กำลังโหลดเครื่องมือ...</div>
);

export function App() {
  const store = useShopStore();
  const { state, derived } = store;

  // Live viewport dimensions for 4-breakpoint responsive engine
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    let rafId = 0;
    const onResize = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setViewport({ w: window.innerWidth, h: window.innerHeight });
      });
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Desktop WebGL mode activates cleanly when viewport comfortably holds the full glass stage
  const isWebglDesktop = viewport.w >= 1100 && viewport.h >= 740;
  const desktopLayout = useMemo(
    () => computeDesktopLiquidLayout(viewport.w, viewport.h),
    [viewport.w, viewport.h],
  );

  // Liquid Glass stage & transitions
  const [page, setPage] = useState<LiquidPageIndex>(0);
  const [renderedPage, setRenderedPage] = useState<LiquidPageIndex>(0);
  const [cardsVisible, setCardsVisible] = useState(true);
  const [isNight, setIsNight] = useState(false);
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [aiStatusLabel, setAiStatusLabel] = useState<string>(() => getAiStatusLabel());

  // Default strictly to Real Data mode so user immediately sees & enters their own shop records
  const [dataMode, setDataMode] = useState<'demo' | 'real'>(() => {
    try {
      return localStorage.getItem(DATA_MODE_KEY) === 'demo' ? 'demo' : 'real';
    } catch {
      return 'real';
    }
  });

  // Active Shop 1 feature modal
  const [featureModal, setFeatureModal] = useState<
    null | 'credits' | 'shelf' | 'ledger' | 'scanner' | 'backup'
  >(null);
  const [scannerModeReq, setScannerModeReq] = useState<{ mode: ScanMode; nonce: number }>({
    mode: 'checkout',
    nonce: 0,
  });
  const [noteStudioState, setNoteStudioState] = useState<{
    open: boolean;
    initialScope: string;
    customPayload: NoteSheetPayload | null;
  }>({ open: false, initialScope: 'unpaid', customPayload: null });

  // Security PIN Lock + Idle Auto-Lock
  const [pinConfigured, setPinConfigured] = useState(() => hasAdminPin());
  const [locked, setLocked] = useState(() => hasAdminPin());
  const lastActivityRef = useRef<number>(Date.now());

  const [realAiLogs, setRealAiLogs] = useState<AiActivityItem[]>(() => loadRealAiLogs());

  const pushRealLog = useCallback((agent: string, tone: AiActivityItem['tone'], msg: string) => {
    setRealAiLogs((prev) => {
      const next = [{ time: getCurrentTimeHHMM(), agent, tone, msg }, ...prev].slice(0, 30);
      try {
        localStorage.setItem(REAL_AI_LOGS_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const activeAiLogs = dataMode === 'real' ? realAiLogs : DEMO_AI_LOGS;

  // Sub-modals (Transaction / Credit / Partial Pay / Shelf)
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txType, setTxType] = useState<TransactionType>('income');
  const [txTitle, setTxTitle] = useState('');
  const [txCategory, setTxCategory] = useState<string>(INCOME_CATEGORIES[0]);
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(getTodayISO());
  const [txTime, setTxTime] = useState(getCurrentTimeHHMM());
  const [txNote, setTxNote] = useState('');
  const [txError, setTxError] = useState<string | null>(null);

  const [crModalOpen, setCrModalOpen] = useState(false);
  const [editingCr, setEditingCr] = useState<CreditEntry | null>(null);
  const [crCustomer, setCrCustomer] = useState('');
  const [crPhone, setCrPhone] = useState('');
  const [crItem, setCrItem] = useState('');
  const [crQty, setCrQty] = useState('1');
  const [crUnitPrice, setCrUnitPrice] = useState('');
  const [crDate, setCrDate] = useState(getTodayISO());
  const [crDueDate, setCrDueDate] = useState('');
  const [crNote, setCrNote] = useState('');
  const [crError, setCrError] = useState<string | null>(null);

  const [partialTarget, setPartialTarget] = useState<CreditEntry | null>(null);
  const [partialAmount, setPartialAmount] = useState('');
  const [partialAutoIncome, setPartialAutoIncome] = useState(true);
  const [partialError, setPartialError] = useState<string | null>(null);

  const [shModalOpen, setShModalOpen] = useState(false);
  const [editingSh, setEditingSh] = useState<ShelfItem | null>(null);
  const [shName, setShName] = useState('');
  const [shCategory, setShCategory] = useState<string>(SHELF_CATEGORIES[0]);
  const [shQty, setShQty] = useState('1');
  const [shUnit, setShUnit] = useState('แพ็ค');
  const [shZone, setShZone] = useState<string>(SHELF_ZONES[0]);
  const [shPriority, setShPriority] = useState<ShelfPriority>('normal');
  const [shNote, setShNote] = useState('');
  const [shError, setShError] = useState<string | null>(null);

  const anyModalOpen = Boolean(
    featureModal ||
      noteStudioState.open ||
      commandOpen ||
      txModalOpen ||
      crModalOpen ||
      shModalOpen ||
      partialTarget ||
      locked ||
      drawerOpen,
  );

  const handleWebglFallback = useCallback((fallback: boolean) => {
    document.body.classList.toggle('no-webgl', fallback);
  }, []);

  // Sync mode classes to <body>
  useEffect(() => {
    document.body.classList.toggle('night', isNight);
  }, [isNight]);

  useEffect(() => {
    document.body.classList.toggle('webgl-desktop', isWebglDesktop);
    document.body.classList.toggle('responsive-scroll', !isWebglDesktop);
    if (isWebglDesktop) setDrawerOpen(false);
  }, [isWebglDesktop]);

  // Refresh AI connection badge after closing settings or scanner modals
  useEffect(() => {
    if (!featureModal) {
      setAiStatusLabel(getAiStatusLabel());
    }
  }, [featureModal]);

  // Idle auto-lock checker
  useEffect(() => {
    if (!pinConfigured || locked) return undefined;
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('mousemove', bump, { passive: true });
    window.addEventListener('keydown', bump);
    window.addEventListener('pointerdown', bump, { passive: true });
    const timer = window.setInterval(() => {
      const mins = getAutoLockMinutes();
      if (mins > 0 && Date.now() - lastActivityRef.current > mins * 60_000) {
        setLocked(true);
        appendAuditLog('ล็อกหน้าจออัตโนมัติ', `ไม่ได้ใช้งานเกิน ${mins} นาที`, 'secure');
      }
    }, 10_000);
    return () => {
      window.removeEventListener('mousemove', bump);
      window.removeEventListener('keydown', bump);
      window.removeEventListener('pointerdown', bump);
      window.clearInterval(timer);
    };
  }, [pinConfigured, locked]);

  // Melt page switch (instant on mobile/scroll mode; 1.05s WebGL SDF morph on desktop)
  const meltTimerRef = useRef<number | null>(null);
  const lastNightKeyRef = useRef(0);
  const switchPage = useCallback(
    (next: LiquidPageIndex) => {
      setDrawerOpen(false);
      setQuickAddOpen(false);
      setExportOpen(false);
      if (next === page) return;
      setPage(next);
      if (!isWebglDesktop) {
        setRenderedPage(next);
        setCardsVisible(true);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      setCardsVisible(false);
      if (meltTimerRef.current) window.clearTimeout(meltTimerRef.current);
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      meltTimerRef.current = window.setTimeout(
        () => {
          setRenderedPage(next);
          window.requestAnimationFrame(() => setCardsVisible(true));
        },
        reduced ? 120 : 580,
      );
    },
    [page, isWebglDesktop],
  );

  // Keyboard shortcuts: 1-5 pages, n day/night, Ctrl+K palette, Escape close menus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (locked) return;
      if (e.repeat || e.isComposing) return;
      const key = e.key ?? '';
      const code = e.code ?? '';
      if ((e.metaKey || e.ctrlKey) && key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
        return;
      }
      if (key === 'Escape') {
        setExportOpen(false);
        setQuickAddOpen(false);
        setDrawerOpen(false);
        return;
      }
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || targetEl?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((key >= '1' && key <= '5') || /^Digit[1-5]$/.test(code)) {
        e.preventDefault();
        setFeatureModal(null);
        const digit = Number(code.startsWith('Digit') ? code.slice(5) : key) - 1;
        switchPage(digit as LiquidPageIndex);
      } else if (key.toLowerCase() === 'n' || code === 'KeyN') {
        e.preventDefault();
        const now = Date.now();
        if (now - lastNightKeyRef.current < 150) return;
        lastNightKeyRef.current = now;
        setIsNight((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, switchPage]);

  const handleChangeDataMode = (next: 'demo' | 'real') => {
    setDataMode(next);
    try {
      localStorage.setItem(DATA_MODE_KEY, next);
    } catch {
      // Ignore
    }
  };

  const openModalTarget = useCallback(
    (
      target:
        | 'credits'
        | 'shelf'
        | 'ledger'
        | 'scanner'
        | 'scanner_credit'
        | 'scanner_catalog'
        | 'pdf_studio'
        | 'settings',
    ) => {
      setExportOpen(false);
      setQuickAddOpen(false);
      setDrawerOpen(false);
      if (target === 'credits') setFeatureModal('credits');
      else if (target === 'shelf') setFeatureModal('shelf');
      else if (target === 'ledger') setFeatureModal('ledger');
      else if (target === 'scanner') {
        setScannerModeReq((p) => ({ mode: 'checkout', nonce: p.nonce + 1 }));
        setFeatureModal('scanner');
      } else if (target === 'scanner_credit') {
        setScannerModeReq((p) => ({ mode: 'credit_log', nonce: p.nonce + 1 }));
        setFeatureModal('scanner');
      } else if (target === 'scanner_catalog') {
        setScannerModeReq((p) => ({ mode: 'checkout', nonce: p.nonce + 1 }));
        setFeatureModal('scanner');
      } else if (target === 'pdf_studio') {
        setNoteStudioState({ open: true, initialScope: 'unpaid', customPayload: null });
      } else if (target === 'settings') {
        setFeatureModal('backup');
      }
    },
    [],
  );

  const handleNavigateTab = (tab: TabId) => {
    if (tab === 'overview') {
      setFeatureModal(null);
      switchPage(0);
    } else if (tab === 'scanner') openModalTarget('scanner');
    else if (tab === 'ledger') setFeatureModal('ledger');
    else if (tab === 'credits') setFeatureModal('credits');
    else if (tab === 'shelf') setFeatureModal('shelf');
    else if (tab === 'backup') setFeatureModal('backup');
  };

  const openNewTransaction = useCallback((defaultType: TransactionType = 'income') => {
    setQuickAddOpen(false);
    setDrawerOpen(false);
    setEditingTx(null);
    setTxType(defaultType);
    setTxTitle('');
    setTxCategory(defaultType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    setTxAmount('');
    setTxDate(getTodayISO());
    setTxTime(getCurrentTimeHHMM());
    setTxNote('');
    setTxError(null);
    setTxModalOpen(true);
  }, []);

  const openEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setTxType(tx.type);
    setTxTitle(tx.title);
    setTxCategory(tx.category);
    setTxAmount(String(tx.amount));
    setTxDate(tx.date);
    setTxTime(tx.time);
    setTxNote(tx.note ?? '');
    setTxError(null);
    setTxModalOpen(true);
  };

  const submitTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(txAmount);
    if (!txTitle.trim()) return setTxError('กรุณากรอกชื่อรายการ');
    if (!Number.isFinite(amount) || amount <= 0) return setTxError('กรุณากรอกจำนวนเงินมากกว่า 0 บาท');
    const payload = {
      type: txType,
      title: txTitle.trim(),
      category: txCategory,
      amount,
      date: txDate || getTodayISO(),
      time: txTime || getCurrentTimeHHMM(),
      note: txNote.trim() || undefined,
    };
    if (editingTx) store.updateTransaction(editingTx.id, payload);
    else {
      store.addTransaction(payload);
      pushRealLog(
        'น้องบัญชี',
        txType === 'income' ? 'green' : 'amber',
        `${txType === 'income' ? 'รายรับ' : 'รายจ่าย'} ${txTitle.trim()} ${formatBaht(amount)}`,
      );
    }
    setTxModalOpen(false);
  };

  const openNewCredit = useCallback(() => {
    setQuickAddOpen(false);
    setDrawerOpen(false);
    setEditingCr(null);
    setCrCustomer('');
    setCrPhone('');
    setCrItem('');
    setCrQty('1');
    setCrUnitPrice('');
    setCrDate(getTodayISO());
    setCrDueDate('');
    setCrNote('');
    setCrError(null);
    setCrModalOpen(true);
  }, []);

  const openNewCreditWithDraft = (draft: CreditDraft) => {
    setEditingCr(null);
    setCrCustomer('');
    setCrPhone('');
    setCrItem(draft.itemName);
    setCrQty(String(draft.quantity));
    setCrUnitPrice(String(draft.unitPrice));
    setCrDate(getTodayISO());
    setCrDueDate('');
    setCrNote(draft.note);
    setCrError(null);
    setCrModalOpen(true);
  };

  const openEditCredit = (entry: CreditEntry) => {
    setEditingCr(entry);
    setCrCustomer(entry.customerName);
    setCrPhone(entry.phoneOrTag ?? '');
    setCrItem(entry.itemName);
    setCrQty(String(entry.quantity));
    setCrUnitPrice(String(entry.unitPrice));
    setCrDate(entry.date);
    setCrDueDate(entry.dueDate ?? '');
    setCrNote(entry.note);
    setCrError(null);
    setCrModalOpen(true);
  };

  const submitCredit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(1, Number(crQty) || 1);
    const price = Number(crUnitPrice);
    if (!crCustomer.trim()) return setCrError('กรุณากรอกชื่อลูกค้า');
    if (!crItem.trim()) return setCrError('กรุณากรอกรายการของที่เซ็นไว้');
    if (!Number.isFinite(price) || price <= 0) return setCrError('กรุณากรอกราคาต่อหน่วยมากกว่า 0 บาท');
    const totalAmount = qty * price;
    if (editingCr) {
      store.updateCredit(editingCr.id, {
        customerName: crCustomer.trim(),
        phoneOrTag: crPhone.trim() || undefined,
        itemName: crItem.trim(),
        quantity: qty,
        unitPrice: price,
        totalAmount,
        date: crDate || getTodayISO(),
        dueDate: crDueDate || undefined,
        note: crNote.trim(),
      });
    } else {
      store.addCredit({
        customerName: crCustomer.trim(),
        phoneOrTag: crPhone.trim() || undefined,
        itemName: crItem.trim(),
        quantity: qty,
        unitPrice: price,
        totalAmount,
        date: crDate || getTodayISO(),
        dueDate: crDueDate || undefined,
        note: crNote.trim(),
      });
      pushRealLog('น้องบัญชี', 'amber', `ลงบิลเซ็นของ ${crCustomer.trim()} (${crItem.trim()} ${formatBaht(totalAmount)})`);
    }
    setCrModalOpen(false);
  };

  const openPartialPay = (entry: CreditEntry) => {
    setPartialTarget(entry);
    const remain = Math.max(0, entry.totalAmount - entry.paidAmount);
    setPartialAmount(String(Math.min(remain, Math.ceil(remain / 2))));
    setPartialAutoIncome(true);
    setPartialError(null);
  };

  const submitPartialPay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partialTarget) return;
    const remain = Math.max(0, partialTarget.totalAmount - partialTarget.paidAmount);
    const pay = Number(partialAmount);
    if (!Number.isFinite(pay) || pay <= 0) return setPartialError('กรุณากรอกจำนวนเงินที่รับชำระ');
    if (pay > remain) return setPartialError(`กรุณากรอกไม่เกินยอดคงเหลือ ${formatBaht(remain)}`);
    store.recordCreditPayment(partialTarget.id, pay, partialAutoIncome);
    pushRealLog('น้องบัญชี', 'green', `รับชำระเงินเซ็นของ ${partialTarget.customerName} ${formatBaht(pay)}`);
    setPartialTarget(null);
  };

  const openNewShelf = useCallback(() => {
    setQuickAddOpen(false);
    setDrawerOpen(false);
    setEditingSh(null);
    setShName('');
    setShCategory(SHELF_CATEGORIES[0]);
    setShQty('1');
    setShUnit('แพ็ค');
    setShZone(SHELF_ZONES[0]);
    setShPriority('normal');
    setShNote('');
    setShError(null);
    setShModalOpen(true);
  }, []);

  const openEditShelf = (item: ShelfItem) => {
    setEditingSh(item);
    setShName(item.name);
    setShCategory(item.category);
    setShQty(String(item.quantity));
    setShUnit(item.unit);
    setShZone(item.shelfZone);
    setShPriority(item.priority);
    setShNote(item.note ?? '');
    setShError(null);
    setShModalOpen(true);
  };

  const submitShelf = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shName.trim()) return setShError('กรุณากรอกชื่อสินค้า');
    const payload = {
      name: shName.trim(),
      category: shCategory,
      quantity: Math.max(1, Number(shQty) || 1),
      unit: shUnit.trim() || 'ชิ้น',
      shelfZone: shZone,
      priority: shPriority,
      note: shNote.trim() || undefined,
    };
    if (editingSh) store.updateShelfItem(editingSh.id, payload);
    else {
      store.addShelfItem({ ...payload, addedDate: getTodayISO() });
      pushRealLog('น้องคั่ว', 'amber', `รับของเข้าหลังร้าน: ${payload.name}`);
    }
    setShModalOpen(false);
  };

  const existingCustomers = useMemo(
    () => derived.customerCreditSummaries.map((cs) => cs.customerName),
    [derived.customerCreditSummaries],
  );

  const activeShopName = dataMode === 'real' ? state.meta.shopName || 'ร้านค้า 1' : 'ดอยดาว คอฟฟี่';
  const meta = LIQUID_PAGE_META[page];

  const mainNavItems: Array<{ idx: LiquidPageIndex; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { idx: 0, label: 'ภาพรวม', icon: LayoutDashboard },
    { idx: 1, label: 'ลูกค้า', icon: Users },
    { idx: 2, label: 'การเงิน', icon: Wallet },
    { idx: 3, label: 'สินค้า', icon: Boxes },
    { idx: 4, label: 'ผู้ช่วย AI', icon: Sparkles },
  ];

  const sharedPageProps = {
    layoutMode: (isWebglDesktop ? 'webgl-desktop' : 'responsive-scroll') as 'webgl-desktop' | 'responsive-scroll',
    cardRects: desktopLayout.pages[renderedPage],
    visible: isWebglDesktop ? cardsVisible : true,
    rangeDays,
    dataMode,
    dailyGoal: state.meta.dailyGoal,
    transactions: state.transactions,
    credits: state.credits,
    shelfItems: state.shelfItems,
    catalog: state.catalog,
    aiLogs: activeAiLogs,
    aiStatusLabel,
    onOpenModal: openModalTarget,
    onNewTransaction: openNewTransaction,
    onNewCredit: openNewCredit,
    onNewShelf: openNewShelf,
  };

  const renderSidebarInner = (compact = false) => (
    <>
      <div className="flex items-center justify-between gap-2 px-1.5 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0f3a4d] to-[#1f6f78] text-white flex items-center justify-center shrink-0 shadow-md">
            <Coffee className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-bold leading-tight truncate">{activeShopName}</div>
            <div className="text-[11px] text-[var(--lg-ink-muted)] leading-tight truncate">
              {dataMode === 'real' ? 'Shop 1 Real Ledger' : 'Doi Dao Demo Mode'}
            </div>
          </div>
        </div>
        {compact && (
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="ปิดเมนู"
            className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          setDrawerOpen(false);
          setCommandOpen(true);
        }}
        className="flex items-center gap-2 h-9 px-3 mb-3 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] text-xs text-[var(--lg-ink-muted)] hover:bg-[var(--lg-pill-hover)] cursor-pointer transition-colors"
      >
        <Search className="w-3.5 h-3.5 shrink-0" />
        <span className="flex-1 text-left truncate">ค้นหาเมนู / สินค้า</span>
        <kbd className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/5">Ctrl+K</kbd>
      </button>

      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--lg-ink-faint)] px-2.5 py-1">
        แดชบอร์ดหลัก
      </div>

      <nav className="relative flex flex-col gap-0.5 mb-2.5">
        {isWebglDesktop && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[40px] rounded-[13px] bg-[var(--lg-nav-active)] border border-[var(--lg-nav-border)] shadow-sm transition-transform duration-[420ms]"
            style={{
              transform: `translateY(${page * 42}px)`,
              transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        )}
        {mainNavItems.map(({ idx, label, icon: Icon }) => {
          const active = page === idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => switchPage(idx)}
              className={[
                'relative z-10 h-[40px] px-3 rounded-[13px] flex items-center gap-2.5 text-[13.5px] cursor-pointer transition-colors',
                active
                  ? isWebglDesktop
                    ? 'font-semibold text-[var(--lg-ink)]'
                    : 'font-semibold text-[var(--lg-ink)] bg-[var(--lg-nav-active)] border border-[var(--lg-nav-border)]'
                  : 'font-medium text-[var(--lg-ink-2)] hover:bg-white/15',
              ].join(' ')}
            >
              <Icon className={active ? 'w-[17px] h-[17px] text-[var(--lg-accent)]' : 'w-[17px] h-[17px] opacity-80'} />
              <span className="flex-1 text-left">{label}</span>
              <span className="hidden sm:inline text-[10px] font-semibold text-[var(--lg-ink-faint)] border border-[var(--lg-line)] rounded px-1.5 py-0.5">
                {idx + 1}
              </span>
            </button>
          );
        })}
      </nav>

      <div className="h-px bg-[var(--lg-line)] mx-2 my-2" />
      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--lg-ink-faint)] px-2.5 py-1">
        เครื่องมือร้านค้า 1
      </div>

      <div className="flex flex-col gap-0.5">
        <button type="button" onClick={() => openModalTarget('ledger')} className="h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-medium text-[var(--lg-ink-2)] hover:bg-white/15 cursor-pointer">
          <Wallet className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left truncate">บัญชีรายรับ-รายจ่าย</span>
          <span className="lg-pill green">{state.transactions.length}</span>
        </button>
        <button type="button" onClick={() => openModalTarget('credits')} className="h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-medium text-[var(--lg-ink-2)] hover:bg-white/15 cursor-pointer">
          <BookOpenCheck className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left truncate">ออเดอร์ / เซ็นของ</span>
          <span className="lg-pill amber">{derived.unpaidCreditCount}</span>
        </button>
        <button type="button" onClick={() => openModalTarget('shelf')} className="h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-medium text-[var(--lg-ink-2)] hover:bg-white/15 cursor-pointer">
          <Boxes className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left truncate">รายงาน / ของรอวาง</span>
          <span className="lg-pill blue">{derived.backstockItems.length}</span>
        </button>
        <button type="button" onClick={() => openModalTarget('scanner')} className="h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-medium text-[var(--lg-ink-2)] hover:bg-white/15 cursor-pointer">
          <Camera className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left truncate">ข้อความ / สแกน AI</span>
        </button>
        <button type="button" onClick={() => openModalTarget('pdf_studio')} className="h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-medium text-[var(--lg-ink-2)] hover:bg-white/15 cursor-pointer">
          <FileText className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left truncate">สร้าง PDF สีพาสเทล</span>
        </button>
        <button type="button" onClick={() => openModalTarget('settings')} className="h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-medium text-[var(--lg-ink-2)] hover:bg-white/15 cursor-pointer">
          <Settings className="w-4 h-4 shrink-0" />
          <span className="flex-1 text-left truncate">ตั้งค่า / ความปลอดภัย</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => openModalTarget('settings')}
        className="mt-auto flex items-center gap-2.5 p-2.5 rounded-2xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] hover:bg-[var(--lg-pill-hover)] cursor-pointer transition-colors"
      >
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2b6cb0] to-[#0d9488] text-white text-xs font-bold flex items-center justify-center shrink-0">
          {dataMode === 'real' ? 'ร1' : 'ดด'}
        </div>
        <div className="min-w-0 text-left">
          <div className="text-[12.5px] font-semibold leading-tight truncate">
            {dataMode === 'real' ? `เจ้าของ${activeShopName}` : 'ผู้ดูแลร้าน ดอยดาว'}
          </div>
          <div className="text-[10.5px] text-[var(--lg-ink-muted)] leading-tight truncate">
            {dataMode === 'real'
              ? store.cloudStatus.signedIn
                ? `ซิงก์ Firebase แล้ว${store.cloudStatus.userEmail ? ` · ${store.cloudStatus.userEmail}` : ''}`
                : 'เก็บจริงในเครื่องนี้'
              : 'โหมดตัวอย่าง · Admin'}
          </div>
        </div>
      </button>
    </>
  );

  const quickAddMenu = quickAddOpen && (
    <div className="no-print absolute right-2 sm:right-4 top-full mt-2 w-[224px] z-50 rounded-2xl p-2 bg-[var(--lg-modal-bg)] border border-[var(--lg-line-strong)] shadow-2xl text-[var(--lg-ink)] space-y-0.5">
      <button type="button" onClick={() => openNewTransaction('income')} className="w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <Plus className="w-4 h-4 text-[#059669]" /> เพิ่มรายรับ (+)
      </button>
      <button type="button" onClick={() => openNewTransaction('expense')} className="w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <Plus className="w-4 h-4 text-[#dc2626]" /> เพิ่มรายจ่าย (-)
      </button>
      <button type="button" onClick={openNewCredit} className="w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <BookOpenCheck className="w-4 h-4 text-[#d97706]" /> จดลูกค้าเซ็นของ
      </button>
      <button type="button" onClick={openNewShelf} className="w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <Boxes className="w-4 h-4 text-[#2563eb]" /> เพิ่มของรอวางขาย
      </button>
      <div className="h-px bg-[var(--lg-line)] my-1" />
      <button type="button" onClick={() => openModalTarget('scanner')} className="w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <Camera className="w-4 h-4 text-[#0284c7]" /> สแกนรูป AI / คิดเงิน
      </button>
      <button type="button" onClick={() => openModalTarget('pdf_studio')} className="w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <FileText className="w-4 h-4 text-[#7c3aed]" /> สร้าง PDF สีพาสเทล
      </button>
    </div>
  );

  const exportMenu = exportOpen && (
    <div className="no-print absolute right-2 sm:right-[76px] top-full mt-2 w-[248px] z-50 rounded-2xl p-2 bg-[var(--lg-modal-bg)] border border-[var(--lg-line-strong)] shadow-2xl text-[var(--lg-ink)] space-y-0.5">
      <button type="button" onClick={() => openModalTarget('pdf_studio')} className="w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <FileText className="w-4 h-4 text-[#059669]" /> สร้างไฟล์ PDF สมุดโน๊ตสีพาสเทล
      </button>
      <button type="button" onClick={() => { setExportOpen(false); exportTransactionsCSV(state.transactions); }} className="w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <FileSpreadsheet className="w-4 h-4 text-[#0284c7]" /> ส่งออกบัญชี CSV
      </button>
      <button type="button" onClick={() => { setExportOpen(false); exportCreditsCSV(state.credits); }} className="w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <FileSpreadsheet className="w-4 h-4 text-[#d97706]" /> ส่งออกสมุดเซ็นของ CSV
      </button>
      <button type="button" onClick={() => { setExportOpen(false); exportShelfCSV(state.shelfItems); }} className="w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <FileSpreadsheet className="w-4 h-4 text-[#2563eb]" /> ส่งออกของรอวางขาย CSV
      </button>
      <button type="button" onClick={() => { setExportOpen(false); exportToJson(state); }} className="w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <Download className="w-4 h-4" /> สำรองข้อมูลทั้งหมด (.JSON)
      </button>
      <button type="button" onClick={() => { setExportOpen(false); window.print(); }} className="w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 hover:bg-black/5 cursor-pointer text-left">
        <Printer className="w-4 h-4" /> พิมพ์หน้าปัจจุบัน
      </button>
    </div>
  );

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        {isWebglDesktop ? (
          /* Desktop / Laptop / Ultrawide / 4K — Full-bleed edge-to-edge WebGL Liquid Glass */
          <div className="relative w-screen h-screen overflow-hidden bg-[var(--lg-outer)]">
            <LiquidGlassCanvas
              page={page}
              isNight={isNight}
              layout={desktopLayout}
              paused={anyModalOpen}
              onWebglFallback={handleWebglFallback}
            />

            <aside
              aria-label="เมนูหลัก"
              className="no-print lg-sidebar absolute z-10 flex flex-col px-3.5 py-4 rounded-[24px] text-[var(--lg-ink)]"
              style={{
                left: desktopLayout.sidebarRect.x,
                top: desktopLayout.sidebarRect.y,
                width: desktopLayout.sidebarRect.w,
                height: desktopLayout.sidebarRect.h,
              }}
            >
              {renderSidebarInner(false)}
            </aside>

            <header
              className="no-print absolute z-10 flex flex-col justify-center"
              style={{
                left: desktopLayout.headerRect.x,
                top: desktopLayout.headerRect.y,
                width: desktopLayout.headerRect.w,
                height: desktopLayout.headerRect.h,
              }}
            >
              <div className="lg-header-shadow text-xs font-semibold text-[var(--lg-ink-2)] truncate">
                {isNight ? 'สวัสดีตอนค่ำ' : 'สวัสดีตอนเช้า'} · {dataMode === 'real' ? `ข้อมูลจริง ${activeShopName}` : 'ร้านกาแฟตัวอย่าง ดอยดาว'}
              </div>
              <div className="flex items-baseline gap-3 min-w-0">
                <h1 className="lg-header-shadow text-[26px] font-bold tracking-tight leading-tight text-[var(--lg-ink)] shrink-0">
                  {meta.title}
                </h1>
                <span className="lg-header-shadow text-[12px] text-[var(--lg-ink-2)] truncate">{meta.desc}</span>
              </div>
            </header>

            <div
              className="no-print lg-topbar absolute z-20 flex items-center justify-between gap-1.5 px-2.5 rounded-[26px] text-[var(--lg-ink)]"
              style={{
                left: desktopLayout.topbarRect.x,
                top: desktopLayout.topbarRect.y,
                width: desktopLayout.topbarRect.w,
                height: desktopLayout.topbarRect.h,
              }}
            >
              <button
                type="button"
                onClick={() => handleChangeDataMode(dataMode === 'demo' ? 'real' : 'demo')}
                className={[
                  'px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap',
                  dataMode === 'real'
                    ? 'bg-[var(--lg-blue-bg)] text-[var(--lg-blue)]'
                    : 'bg-[var(--lg-emerald-bg)] text-[var(--lg-emerald)]',
                ].join(' ')}
              >
                {dataMode === 'real' ? 'ข้อมูลจริง' : 'โหมดตัวอย่าง'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  setQuickAddOpen((v) => !v);
                }}
                className="h-[34px] px-3 rounded-full bg-[var(--lg-btn-solid)] text-[var(--lg-btn-solid-ink)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                เพิ่มข้อมูล
              </button>

              <button
                type="button"
                onClick={() => setRangeDays((d) => (d === 7 ? 30 : d === 30 ? 90 : 7))}
                className="h-[34px] px-2.5 rounded-full bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] hover:bg-[var(--lg-pill-hover)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" />
                {rangeDays} วัน
              </button>

              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen(false);
                  setExportOpen((v) => !v);
                }}
                className="h-[34px] px-2.5 rounded-full bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] hover:bg-[var(--lg-pill-hover)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>

              <button
                type="button"
                onClick={() => setIsNight((v) => !v)}
                title="สลับเช้า/ค่ำ (กดปุ่ม n)"
                className="h-[34px] px-2.5 rounded-full bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] hover:bg-[var(--lg-pill-hover)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {isNight ? <Moon className="w-3.5 h-3.5 text-amber-200" /> : <Sun className="w-3.5 h-3.5 text-amber-600" />}
                {isNight ? 'ค่ำ' : 'เช้า'}
              </button>

              {pinConfigured && (
                <button
                  type="button"
                  onClick={() => setLocked(true)}
                  aria-label="ล็อกหน้าจอ"
                  className="h-[32px] w-[32px] rounded-full bg-[var(--lg-emerald-bg)] text-[var(--lg-emerald)] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Lock className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => openModalTarget('settings')}
                aria-label="ตั้งค่าและโปรไฟล์"
                className="w-[34px] h-[34px] rounded-full bg-gradient-to-br from-[#0f5f73] to-[#2563eb] text-white text-xs font-bold flex items-center justify-center border-2 border-white/75 cursor-pointer shrink-0"
              >
                {dataMode === 'real' ? 'ร1' : 'ดด'}
              </button>

              {quickAddMenu}
              {exportMenu}
            </div>

            <main className="pointer-events-none absolute inset-0 z-[6]">
              {renderedPage === 0 && <OverviewLiquidPage {...sharedPageProps} />}
              {renderedPage === 1 && <CustomersLiquidPage {...sharedPageProps} />}
              {renderedPage === 2 && <FinanceLiquidPage {...sharedPageProps} />}
              {renderedPage === 3 && <ProductsLiquidPage {...sharedPageProps} />}
              {renderedPage === 4 && <AiAgentsLiquidPage {...sharedPageProps} />}
            </main>
          </div>
        ) : (
          /* Mobile (<640px), Tablet (640-1023px), & Compact/Short Laptop — Zero-lag Scroll Shell */
          <div className="relative min-h-[100dvh] w-full flex flex-col">
            <ResponsiveBackdrop isNight={isNight} />

            {/* Sticky Frosted Header */}
            <header className="no-print sticky top-0 z-30 px-2.5 sm:px-4 pt-2">
              <div className="lg-bar-fluid relative rounded-2xl px-2.5 sm:px-3.5 h-[56px] flex items-center justify-between gap-2 max-w-[1440px] mx-auto">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    aria-label="เปิดเมนู"
                    className="lg:hidden w-9 h-9 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Menu className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-medium text-[var(--lg-ink-muted)] truncate leading-tight">
                      {isNight ? 'สวัสดีตอนค่ำ' : 'สวัสดีตอนเช้า'} · {activeShopName}
                    </div>
                    <h1 className="text-[15.5px] sm:text-[18px] font-bold leading-tight truncate text-[var(--lg-ink)]">
                      {meta.title}
                    </h1>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleChangeDataMode(dataMode === 'demo' ? 'real' : 'demo')}
                    className={[
                      'px-2 py-1 rounded-full text-[10.5px] font-bold cursor-pointer whitespace-nowrap',
                      dataMode === 'real'
                        ? 'bg-[var(--lg-blue-bg)] text-[var(--lg-blue)]'
                        : 'bg-[var(--lg-emerald-bg)] text-[var(--lg-emerald)]',
                    ].join(' ')}
                  >
                    {dataMode === 'real' ? 'จริง' : 'ตัวอย่าง'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setExportOpen(false);
                      setQuickAddOpen((v) => !v);
                    }}
                    className="h-9 px-2.5 sm:px-3 rounded-xl bg-[var(--lg-btn-solid)] text-[var(--lg-btn-solid-ink)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">เพิ่มข้อมูล</span>
                    <span className="sm:hidden">เพิ่ม</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsNight((v) => !v)}
                    aria-label="สลับเช้าค่ำ"
                    className="w-9 h-9 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] flex items-center justify-center cursor-pointer"
                  >
                    {isNight ? <Moon className="w-4 h-4 text-amber-200" /> : <Sun className="w-4 h-4 text-amber-600" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setCommandOpen(true)}
                    aria-label="ค้นหา"
                    className="hidden sm:flex w-9 h-9 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] items-center justify-center cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </div>

                {quickAddMenu}
                {exportMenu}
              </div>
            </header>

            <div className="relative z-10 flex-1 flex max-w-[1440px] w-full mx-auto">
              {/* Docked Sidebar on Compact/Short Laptop (>=1024px) */}
              {viewport.w >= 1024 && (
                <aside
                  aria-label="เมนูหลัก"
                  className="no-print flex flex-col w-[228px] shrink-0 sticky top-[72px] self-start h-[calc(100dvh-88px)] ml-4 mt-3 p-3.5 rounded-[22px] lg-card-fluid overflow-y-auto"
                >
                  {renderSidebarInner(false)}
                </aside>
              )}

              <main className="flex-1 min-w-0 px-2.5 sm:px-4 pt-2.5 pb-24 lg:pb-8">
                {/* 1-Tap Quick-Add Strip for Phones & Tablets */}
                <div className="no-print lg:hidden flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto sm:overflow-visible lg-no-scrollbar pb-2.5 -mx-0.5 px-0.5">
                  <button type="button" onClick={() => openNewTransaction('income')} className="lg-btn-solid shrink-0 text-[11px] px-3">
                    <Plus className="w-3.5 h-3.5" /> รายรับ
                  </button>
                  <button type="button" onClick={() => openNewTransaction('expense')} className="lg-btn-soft shrink-0 text-[11px] px-3">
                    <Plus className="w-3.5 h-3.5" /> รายจ่าย
                  </button>
                  <button type="button" onClick={openNewCredit} className="lg-btn-soft shrink-0 text-[11px] px-3">
                    <BookOpenCheck className="w-3.5 h-3.5" /> เซ็นของ
                  </button>
                  <button type="button" onClick={openNewShelf} className="lg-btn-soft shrink-0 text-[11px] px-3">
                    <Boxes className="w-3.5 h-3.5" /> ของรอวาง
                  </button>
                  <button type="button" onClick={() => openModalTarget('scanner')} className="lg-btn-soft shrink-0 text-[11px] px-3">
                    <Camera className="w-3.5 h-3.5" /> สแกน AI
                  </button>
                  <button type="button" onClick={() => openModalTarget('pdf_studio')} className="lg-btn-soft shrink-0 text-[11px] px-3">
                    <FileText className="w-3.5 h-3.5" /> PDF พาสเทล
                  </button>
                </div>

                {/* Compact range switcher strip on Mobile/Tablet */}
                <div className="no-print flex items-center justify-between gap-2 mb-2.5 px-0.5">
                  <span className="text-[11px] font-medium text-[var(--lg-ink-2)] lg-header-shadow truncate">
                    {meta.desc}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setRangeDays((d) => (d === 7 ? 30 : d === 30 ? 90 : 7))}
                      className="lg-action-btn"
                    >
                      <Calendar className="w-3 h-3" /> {rangeDays} วัน
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickAddOpen(false);
                        setExportOpen((v) => !v);
                      }}
                      className="lg-action-btn"
                    >
                      <Download className="w-3 h-3" /> Export
                    </button>
                  </div>
                </div>

                {renderedPage === 0 && <OverviewLiquidPage {...sharedPageProps} />}
                {renderedPage === 1 && <CustomersLiquidPage {...sharedPageProps} />}
                {renderedPage === 2 && <FinanceLiquidPage {...sharedPageProps} />}
                {renderedPage === 3 && <ProductsLiquidPage {...sharedPageProps} />}
                {renderedPage === 4 && <AiAgentsLiquidPage {...sharedPageProps} />}
              </main>
            </div>

            {/* Slide-Over Mobile/Tablet Glass Drawer */}
            {drawerOpen && (
              <div className="no-print lg:hidden fixed inset-0 z-40 flex">
                <div
                  className="fixed inset-0 bg-[#0F172A]/45"
                  onClick={() => setDrawerOpen(false)}
                />
                <aside
                  aria-label="เมนูนำทางมือถือ"
                  className="relative z-10 w-[272px] max-w-[84vw] h-full p-3.5 flex flex-col overflow-y-auto lg-card-fluid rounded-none rounded-r-[24px]"
                >
                  {renderSidebarInner(true)}
                </aside>
              </div>
            )}

            {/* Fixed Bottom 5-Tab Navigation Bar (Mobile & Tablet) */}
            <nav
              aria-label="แท็บหลักมือถือ"
              className="no-print lg:hidden fixed bottom-2 inset-x-2.5 z-30 lg-bar-fluid rounded-2xl px-1 py-1 grid grid-cols-5 gap-0.5"
              style={{ paddingBottom: 'max(0.25rem, env(safe-area-inset-bottom))' }}
            >
              {mainNavItems.map(({ idx, label, icon: Icon }) => {
                const active = page === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => switchPage(idx)}
                    className={[
                      'min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer transition-colors',
                      active
                        ? 'bg-[var(--lg-blue-bg)] text-[var(--lg-blue)]'
                        : 'text-[var(--lg-ink-2)]',
                    ].join(' ')}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate max-w-full px-0.5">{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        {/* Lazy-Loaded Shop 1 Full React Views in Modals */}
        <Modal
          open={featureModal === 'credits'}
          onClose={() => setFeatureModal(null)}
          title="สมุดเซ็นของ (Credit Book)"
          subtitle="จดรายการเซ็นของ โน๊ตค้างจ่ายรายชิ้น ถ่ายรูปบันทึกอัตโนมัติ และสร้างไฟล์ PDF สีพาสเทล"
          maxWidthClass="max-w-5xl"
        >
          <Suspense fallback={<ModalFallback />}>
            <CreditBookView
              credits={state.credits}
              customerSummaries={derived.customerCreditSummaries}
              totalUnpaidCredit={derived.totalUnpaidCredit}
              unpaidCreditCount={derived.unpaidCreditCount}
              uniqueDebtorsCount={derived.uniqueDebtorsCount}
              onQuickAdd={store.addCredit}
              onOpenNew={openNewCredit}
              onEdit={openEditCredit}
              onUpdateNote={store.updateCreditNote}
              onOpenPartialPay={openPartialPay}
              onSettleFull={(id, auto) => store.settleCreditFull(id, auto)}
              onSettleCustomerAll={(name, auto) => store.settleAllCustomerCredits(name, auto)}
              onDelete={store.deleteCredit}
              onOpenPhotoCreditScan={() => openModalTarget('scanner_credit')}
              onOpenNoteStudio={(scope) =>
                setNoteStudioState({ open: true, initialScope: scope, customPayload: null })
              }
            />
          </Suspense>
        </Modal>

        <Modal
          open={featureModal === 'shelf'}
          onClose={() => setFeatureModal(null)}
          title="ของรอวางขาย (Backstock Tracker)"
          subtitle="ติดตามสินค้าหลังร้านที่ยังไม่ได้นำออกไปวางหน้าร้าน"
          maxWidthClass="max-w-5xl"
        >
          <Suspense fallback={<ModalFallback />}>
            <ShelfTrackerView
              items={state.shelfItems}
              zones={derived.zoneSummaries}
              completionPct={derived.shelfCompletionPct}
              onQuickAdd={store.addShelfItem}
              onOpenNew={openNewShelf}
              onEdit={openEditShelf}
              onToggleStatus={store.toggleShelfStatus}
              onDelete={store.deleteShelfItem}
            />
          </Suspense>
        </Modal>

        <Modal
          open={featureModal === 'ledger'}
          onClose={() => setFeatureModal(null)}
          title="สมุดบัญชีรายรับ-รายจ่าย (Real Ledger)"
          subtitle="บันทึกรายรับและรายจ่ายจริง เก็บในเครื่องของคุณ 100%"
          maxWidthClass="max-w-5xl"
        >
          <Suspense fallback={<ModalFallback />}>
            <LedgerView
              transactions={state.transactions}
              onQuickAdd={store.addTransaction}
              onOpenNew={openNewTransaction}
              onEdit={openEditTransaction}
              onDelete={store.deleteTransaction}
            />
          </Suspense>
        </Modal>

        <Modal
          open={featureModal === 'scanner'}
          onClose={() => setFeatureModal(null)}
          title="สแกนรูป AI / คิดเงิน / บันทึกเซ็นของ (ฟรี)"
          subtitle="รองรับ Google Colab T4 GPU ฟรี (฿0 ค่า API) และ Gemini AI Studio พร้อมคลังราคาสินค้า"
          maxWidthClass="max-w-6xl"
        >
          <Suspense fallback={<ModalFallback />}>
            <PhotoScannerView
              shopName={activeShopName}
              catalog={state.catalog}
              existingCustomers={existingCustomers}
              initialMode={scannerModeReq.mode}
              modeSignal={scannerModeReq.nonce}
              onAddTransaction={(tx) => {
                store.addTransaction(tx);
                pushRealLog('น้องดาว', 'green', `บันทึกยอดขาย ${formatBaht(tx.amount)} จากเครื่องคิดเงิน AI`);
              }}
              onOpenCreditWithDraft={openNewCreditWithDraft}
              onAddCreditsBulk={(entries) => {
                store.addCreditsBulk(entries);
                pushRealLog('น้องบัญชี', 'amber', `บันทึกบิลเซ็นของชุดใหญ่ ${entries.length} รายการ`);
              }}
              onAddShelfItemsBulk={store.addShelfItemsBulk}
              onAddCatalogProduct={store.addCatalogProduct}
              onUpsertCatalogProducts={store.upsertCatalogProducts}
              onImportCatalogBulk={store.importCatalogBulk}
              onUpdateCatalogProduct={store.updateCatalogProduct}
              onDeleteCatalogProduct={store.deleteCatalogProduct}
              onOpenNoteStudio={(payload) =>
                setNoteStudioState({ open: true, initialScope: 'unpaid', customPayload: payload })
              }
            />
          </Suspense>
        </Modal>

        <Modal
          open={featureModal === 'backup'}
          onClose={() => setFeatureModal(null)}
          title="ตั้งค่า ความปลอดภัย และสำรองข้อมูล"
          subtitle="สลับโหมดข้อมูลจริง/ตัวอย่าง ตั้งค่า Google Colab ฟรี ล็อกรหัส PIN (PBKDF2) และตรวจสอบ Audit Log"
          maxWidthClass="max-w-5xl"
        >
          <Suspense fallback={<ModalFallback />}>
            <BackupSettingsView
              state={state}
              dataMode={dataMode}
              onChangeDataMode={handleChangeDataMode}
              onUpdateMeta={store.updateMeta}
              onImportState={store.importState}
              onImportTransactionsCSV={store.importTransactionsBulk}
              onClearAll={() => {
                store.clearAllData();
                setRealAiLogs([]);
                try {
                  localStorage.removeItem(REAL_AI_LOGS_KEY);
                } catch {
                  // Ignore
                }
              }}
              onOpenCreditNoteStudio={() =>
                setNoteStudioState({ open: true, initialScope: 'unpaid', customPayload: null })
              }
              onPinConfigChange={() => setPinConfigured(hasAdminPin())}
              onLockNow={() => {
                setFeatureModal(null);
                setLocked(true);
              }}
              cloudStatus={store.cloudStatus}
              savedFirebaseConfig={store.firebaseConfig}
              onConnectFirebase={store.connectFirebaseSpark}
              onSyncCloudNow={store.syncCloudNow}
              onDisconnectFirebase={store.disconnectFirebaseSpark}
            />
          </Suspense>
        </Modal>

        {/* Lazy-Loaded Pastel Spiral Notebook PDF / PNG / Share Studio */}
        {noteStudioState.open && (
          <Suspense fallback={null}>
            <NoteSheetStudioModal
              open={noteStudioState.open}
              onClose={() => setNoteStudioState((s) => ({ ...s, open: false }))}
              shopName={activeShopName}
              credits={state.credits}
              customerSummaries={derived.customerCreditSummaries}
              initialScope={noteStudioState.initialScope}
              customPayload={noteStudioState.customPayload}
            />
          </Suspense>
        )}

        {/* Command Palette */}
        <CommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          transactions={state.transactions}
          credits={state.credits}
          shelfItems={state.shelfItems}
          catalog={state.catalog}
          onNavigate={handleNavigateTab}
          onNewTransaction={openNewTransaction}
          onNewCredit={openNewCredit}
          onNewShelf={openNewShelf}
          onSelectLiquidPage={(idx) => {
            setFeatureModal(null);
            switchPage(idx);
          }}
          onToggleNight={() => setIsNight((v) => !v)}
          onOpenPhotoCreditScan={() => openModalTarget('scanner_credit')}
          onOpenCreditNoteStudio={() => openModalTarget('pdf_studio')}
          onLockScreen={pinConfigured ? () => setLocked(true) : undefined}
        />

        <UndoToast toast={store.toast} onUndo={store.undoLastAction} onDismiss={store.dismissToast} />

        {/* Transaction Modal */}
        <Modal open={txModalOpen} onClose={() => setTxModalOpen(false)} title={editingTx ? 'แก้ไขรายการบัญชี' : 'บันทึกรายรับ-รายจ่าย'}>
          <form onSubmit={submitTransaction} className="space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F1F5F9]">
              <button type="button" onClick={() => { setTxType('income'); setTxCategory(INCOME_CATEGORIES[0]); }} className={['py-2 rounded-md text-sm font-medium cursor-pointer', txType === 'income' ? 'bg-[#059669] text-white' : 'text-[#475569]'].join(' ')}>รายรับ (+)</button>
              <button type="button" onClick={() => { setTxType('expense'); setTxCategory(EXPENSE_CATEGORIES[0]); }} className={['py-2 rounded-md text-sm font-medium cursor-pointer', txType === 'expense' ? 'bg-[#DC2626] text-white' : 'text-[#475569]'].join(' ')}>รายจ่าย (-)</button>
            </div>
            <input type="text" value={txTitle} onChange={(e) => { setTxTitle(e.target.value); setTxError(null); }} placeholder="ชื่อรายการ" className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" autoFocus />
            <div className="grid grid-cols-2 gap-3">
              <input type="number" min="0.01" step="any" value={txAmount} onChange={(e) => { setTxAmount(e.target.value); setTxError(null); }} placeholder="จำนวนเงิน" className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
              <select value={txCategory} onChange={(e) => setTxCategory(e.target.value)} className="w-full h-10 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white">
                {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
              <input type="time" value={txTime} onChange={(e) => setTxTime(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
            </div>
            <input type="text" value={txNote} onChange={(e) => setTxNote(e.target.value)} placeholder="หมายเหตุ" className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
            {txError && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] px-3 py-2 rounded-lg">{txError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setTxModalOpen(false)}>ยกเลิก</Button>
              <Button variant={txType === 'income' ? 'emerald' : 'danger'} type="submit">บันทึก</Button>
            </div>
          </form>
        </Modal>

        {/* Credit Modal */}
        <Modal open={crModalOpen} onClose={() => setCrModalOpen(false)} title={editingCr ? 'แก้ไขบิลเซ็นของ' : 'ลงบิลเซ็นของใหม่'}>
          <form onSubmit={submitCredit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input type="text" value={crCustomer} onChange={(e) => { setCrCustomer(e.target.value); setCrError(null); }} placeholder="ชื่อลูกค้า" className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" autoFocus />
              <input type="text" value={crPhone} onChange={(e) => setCrPhone(e.target.value)} placeholder="เบอร์โทร / ติดต่อ" className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
            </div>
            <input type="text" value={crItem} onChange={(e) => { setCrItem(e.target.value); setCrError(null); }} placeholder="รายการของที่เซ็นไว้" className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
            <div className="grid grid-cols-3 gap-3">
              <input type="number" min="1" value={crQty} onChange={(e) => setCrQty(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
              <input type="number" min="0.01" step="any" value={crUnitPrice} onChange={(e) => { setCrUnitPrice(e.target.value); setCrError(null); }} placeholder="ราคา/หน่วย" className="col-span-2 w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
            </div>
            <textarea rows={2} value={crNote} onChange={(e) => setCrNote(e.target.value)} placeholder="โน๊ตค้างจ่าย..." className="w-full px-3 py-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input type="date" value={crDate} onChange={(e) => setCrDate(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
              <input type="date" value={crDueDate} onChange={(e) => setCrDueDate(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
            </div>
            {crError && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] px-3 py-2 rounded-lg">{crError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCrModalOpen(false)}>ยกเลิก</Button>
              <Button variant="amber" type="submit">บันทึกบิลเซ็นของ</Button>
            </div>
          </form>
        </Modal>

        {/* Partial Pay Modal */}
        <Modal open={Boolean(partialTarget)} onClose={() => setPartialTarget(null)} title="บันทึกรับชำระบางส่วน" maxWidthClass="max-w-md">
          {partialTarget && (
            <form onSubmit={submitPartialPay} className="space-y-4">
              <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 flex justify-between text-sm">
                <span>คงเหลือ</span>
                <strong className="tabular-nums">{formatBaht(Math.max(0, partialTarget.totalAmount - partialTarget.paidAmount))}</strong>
              </div>
              <input type="number" min="0.01" step="any" value={partialAmount} onChange={(e) => { setPartialAmount(e.target.value); setPartialError(null); }} className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-base font-semibold tabular-nums" autoFocus />
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={partialAutoIncome} onChange={(e) => setPartialAutoIncome(e.target.checked)} className="w-4 h-4 accent-[#059669]" />
                ลงบัญชีรายรับอัตโนมัติ
              </label>
              {partialError && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] px-3 py-2 rounded-lg">{partialError}</p>}
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setPartialTarget(null)}>ยกเลิก</Button>
                <Button variant="emerald" type="submit">ยืนยันรับชำระ</Button>
              </div>
            </form>
          )}
        </Modal>

        {/* Shelf Modal */}
        <Modal open={shModalOpen} onClose={() => setShModalOpen(false)} title={editingSh ? 'แก้ไขรายการสินค้า' : 'เพิ่มสินค้าเข้าหลังร้าน'}>
          <form onSubmit={submitShelf} className="space-y-3.5">
            <input type="text" value={shName} onChange={(e) => { setShName(e.target.value); setShError(null); }} placeholder="ชื่อสินค้า" className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" autoFocus />
            <div className="grid grid-cols-3 gap-3">
              <input type="number" min="1" value={shQty} onChange={(e) => setShQty(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
              <input type="text" value={shUnit} onChange={(e) => setShUnit(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
              <select value={shCategory} onChange={(e) => setShCategory(e.target.value)} className="w-full h-10 px-2 rounded-lg border border-[#CBD5E1] text-sm bg-white">
                {SHELF_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select value={shZone} onChange={(e) => setShZone(e.target.value)} className="w-full h-10 px-2 rounded-lg border border-[#CBD5E1] text-sm bg-white">
                {SHELF_ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
              <select value={shPriority} onChange={(e) => setShPriority(e.target.value as ShelfPriority)} className="w-full h-10 px-2 rounded-lg border border-[#CBD5E1] text-sm bg-white">
                <option value="normal">ปกติ</option>
                <option value="urgent">ด่วน รีบวาง</option>
              </select>
            </div>
            <input type="text" value={shNote} onChange={(e) => setShNote(e.target.value)} placeholder="หมายเหตุ" className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
            {shError && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] px-3 py-2 rounded-lg">{shError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setShModalOpen(false)}>ยกเลิก</Button>
              <Button variant="primary" type="submit">บันทึก</Button>
            </div>
          </form>
        </Modal>

        {/* PBKDF2 Admin PIN Lock Overlay */}
        <SecurityLockOverlay
          open={locked && pinConfigured}
          shopName={activeShopName}
          onUnlock={() => {
            lastActivityRef.current = Date.now();
            setLocked(false);
          }}
        />
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
