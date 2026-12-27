import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Moon,
  Printer,
  Search,
  Settings,
  Sparkles,
  Sun,
  Users,
  Wallet,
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
  exportCreditsCSV,
  exportShelfCSV,
  exportToJson,
  exportTransactionsCSV,
  formatBaht,
  getCurrentTimeHHMM,
  getTodayISO,
} from './utils/format';
import { STAGE_H, STAGE_W } from './utils/mountainScene';
import {
  appendAuditLog,
  getAutoLockMinutes,
  hasAdminPin,
} from './utils/security';
import { useShopStore } from './hooks/useShopStore';
import { LiquidGlassCanvas } from './components/webgl/LiquidGlassCanvas';
import { LIQUID_PAGE_META, type LiquidPageIndex } from './components/webgl/liquidLayouts';
import {
  AiAgentsLiquidPage,
  CustomersLiquidPage,
  FinanceLiquidPage,
  OverviewLiquidPage,
  ProductsLiquidPage,
  type AiActivityItem,
} from './components/liquid/LiquidPages';
import { LedgerView } from './components/views/LedgerView';
import { CreditBookView } from './components/views/CreditBookView';
import { ShelfTrackerView } from './components/views/ShelfTrackerView';
import { PhotoScannerView } from './components/views/PhotoScannerView';
import { BackupSettingsView } from './components/views/BackupSettingsView';
import { NoteSheetStudioModal } from './components/ui/NoteSheetStudioModal';
import { CommandPalette } from './components/ui/CommandPalette';
import { Modal } from './components/ui/Modal';
import { Button } from './components/ui/Button';
import { UndoToast } from './components/ui/UndoToast';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { SecurityLockOverlay } from './components/ui/SecurityLockOverlay';

const DATA_MODE_KEY = 'doidao_data_mode_v1';

export function App() {
  const store = useShopStore();
  const { state, derived } = store;

  // Liquid Glass stage & transitions
  const [page, setPage] = useState<LiquidPageIndex>(0);
  const [renderedPage, setRenderedPage] = useState<LiquidPageIndex>(0);
  const [cardsVisible, setCardsVisible] = useState(true);
  const [isNight, setIsNight] = useState(false);
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [stageScale, setStageScale] = useState(1);
  const [dataMode, setDataMode] = useState<'demo' | 'real'>(() => {
    try {
      return localStorage.getItem(DATA_MODE_KEY) === 'real' ? 'real' : 'demo';
    } catch {
      return 'demo';
    }
  });
  const [exportOpen, setExportOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  // Active Shop 1 feature modal drawer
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

  const [aiLogs, setAiLogs] = useState<AiActivityItem[]>([
    { time: '12:52', agent: 'น้องดาว', tone: 'blue', msg: 'ตอบแชทลูกค้า LINE OA และส่งโปรลดลาเต้ 10%' },
    { time: '12:41', agent: 'น้องคั่ว', tone: 'amber', msg: 'ตรวจพบเมล็ดกาแฟ ดอยดาว คั่วกลาง เหลือ 6 ถุง แนะนำสั่งเพิ่ม' },
    { time: '12:25', agent: 'น้องบัญชี', tone: 'green', msg: 'ออกใบแจ้งหนี้ B2B บจก. ล้านนาเทค จำนวน ฿18,500' },
    { time: '12:08', agent: 'น้องดาว', tone: 'blue', msg: 'รับออเดอร์ GrabFood #DD-4821 มูลค่า ฿385 เข้าคิวบาริสต้า' },
    { time: '11:47', agent: 'น้องบัญชี', tone: 'green', msg: 'สรุปสมุดเซ็นของรอบเช้าเป็นไฟล์ PDF สีพาสเทลเรียบร้อย' },
  ]);

  const pushAiLog = useCallback((agent: string, tone: AiActivityItem['tone'], msg: string) => {
    setAiLogs((prev) => [{ time: getCurrentTimeHHMM(), agent, tone, msg }, ...prev].slice(0, 24));
  }, []);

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

  const handleWebglFallback = useCallback((fallback: boolean) => {
    document.body.classList.toggle('no-webgl', fallback);
  }, []);

  // Scale 1440x900 stage proportionally to fit any viewport cleanly
  useEffect(() => {
    const fit = () => {
      setStageScale(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // Sync night class to <body>
  useEffect(() => {
    document.body.classList.toggle('night', isNight);
  }, [isNight]);

  // Idle auto-lock checker
  useEffect(() => {
    if (!pinConfigured || locked) return undefined;
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('mousemove', bump);
    window.addEventListener('keydown', bump);
    window.addEventListener('pointerdown', bump);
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

  // Melt page switch (1.1s WebGL SDF morph + orchestrated content fade)
  const meltTimerRef = useRef<number | null>(null);
  const lastNightKeyRef = useRef(0);
  const switchPage = useCallback(
    (next: LiquidPageIndex) => {
      if (next === page) return;
      setPage(next);
      setCardsVisible(false);
      if (meltTimerRef.current) window.clearTimeout(meltTimerRef.current);
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      meltTimerRef.current = window.setTimeout(
        () => {
          setRenderedPage(next);
          window.requestAnimationFrame(() => setCardsVisible(true));
        },
        reduced ? 120 : 620,
      );
    },
    [page],
  );

  // Keyboard shortcuts: 1-5 pages, n day/night, Ctrl+K palette, Escape close dropdowns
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

  const openModalTarget = (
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
  };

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

  const openNewTransaction = (defaultType: TransactionType = 'income') => {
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
  };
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
      pushAiLog('น้องบัญชี', txType === 'income' ? 'green' : 'amber', `${txType === 'income' ? 'รายรับ' : 'รายจ่าย'} ${txTitle.trim()} ${formatBaht(amount)}`);
    }
    setTxModalOpen(false);
  };

  const openNewCredit = () => {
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
  };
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
      pushAiLog('น้องบัญชี', 'amber', `ลงบิลเซ็นของ ${crCustomer.trim()} (${crItem.trim()} ${formatBaht(totalAmount)})`);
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
    setPartialTarget(null);
  };

  const openNewShelf = () => {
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
  };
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
      pushAiLog('น้องคั่ว', 'amber', `รับของเข้าหลังร้าน: ${payload.name}`);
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
    visible: cardsVisible,
    rangeDays,
    dataMode,
    dailyGoal: state.meta.dailyGoal,
    transactions: state.transactions,
    credits: state.credits,
    shelfItems: state.shelfItems,
    aiLogs,
    onOpenModal: openModalTarget,
  };

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-[var(--lg-outer)]">
          <div
            id="stage"
            className="relative w-[1440px] h-[900px] shrink-0 overflow-hidden"
            style={{ transform: `scale(${stageScale})`, transformOrigin: 'center center' }}
          >
            {/* Fullscreen WebGL1 SDF Liquid Glass Shader Backdrop */}
            <LiquidGlassCanvas page={page} isNight={isNight} onWebglFallback={handleWebglFallback} />

            {/* Glass Sidebar */}
            <aside
              aria-label="เมนูหลัก"
              className="no-print lg-sidebar absolute left-[20px] top-[20px] w-[232px] h-[860px] z-10 flex flex-col px-3.5 py-4 rounded-[24px] text-[var(--lg-ink)]"
            >
              <div className="flex items-center gap-2.5 px-1.5 pb-3.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0f3a4d] to-[#1f6f78] text-white flex items-center justify-center shrink-0 shadow-md">
                  <Coffee className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[15px] font-bold leading-tight truncate">{activeShopName}</div>
                  <div className="text-[11px] text-[var(--lg-ink-muted)] leading-tight">
                    {dataMode === 'real' ? 'Shop 1 Real Ledger' : 'Doi Dao Admin Suite'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="flex items-center gap-2 h-9 px-3 mb-3 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] text-xs text-[var(--lg-ink-muted)] hover:bg-[var(--lg-pill-hover)] cursor-pointer transition-colors"
              >
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="flex-1 text-left">ค้นหาเมนู / สินค้า</span>
                <kbd className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/5">⌘K</kbd>
              </button>

              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--lg-ink-faint)] px-2.5 py-1">
                แดชบอร์ดหลัก
              </div>

              <nav className="relative flex flex-col gap-0.5 mb-2.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[40px] rounded-[13px] bg-[var(--lg-nav-active)] border border-[var(--lg-nav-border)] shadow-sm transition-transform duration-[440ms]"
                  style={{
                    transform: `translateY(${page * 42}px)`,
                    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
                {mainNavItems.map(({ idx, label, icon: Icon }) => {
                  const active = page === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => switchPage(idx)}
                      className={[
                        'relative z-10 h-[40px] px-3 rounded-[13px] flex items-center gap-2.5 text-[13.5px] cursor-pointer transition-colors',
                        active ? 'font-semibold text-[var(--lg-ink)]' : 'font-medium text-[var(--lg-ink-2)] hover:bg-white/15',
                      ].join(' ')}
                    >
                      <Icon className={active ? 'w-[17px] h-[17px] text-[var(--lg-accent)]' : 'w-[17px] h-[17px] opacity-80'} />
                      <span className="flex-1 text-left">{label}</span>
                      <span className="text-[10px] font-semibold text-[var(--lg-ink-faint)] border border-[var(--lg-line)] rounded px-1.5 py-0.5">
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
                  <span className="lg-pill blue">12</span>
                </button>
                <button type="button" onClick={() => openModalTarget('pdf_studio')} className="h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-medium text-[var(--lg-ink-2)] hover:bg-white/15 cursor-pointer">
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="flex-1 text-left truncate">สร้าง PDF สีพาสเทล</span>
                </button>
                <button type="button" onClick={() => openModalTarget('settings')} className="h-[38px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-medium text-[var(--lg-ink-2)] hover:bg-white/15 cursor-pointer">
                  <Settings className="w-4 h-4 shrink-0" />
                  <span className="flex-1 text-left truncate">ตั้งค่า</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => openModalTarget('settings')}
                className="mt-auto flex items-center gap-2.5 p-2.5 rounded-2xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] hover:bg-[var(--lg-pill-hover)] cursor-pointer transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2b6cb0] to-[#0d9488] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  ดด
                </div>
                <div className="min-w-0 text-left">
                  <div className="text-[12.5px] font-semibold leading-tight truncate">ผู้ดูแลร้าน ดอยดาว</div>
                  <div className="text-[10.5px] text-[var(--lg-ink-muted)] leading-tight">เชียงใหม่ · Admin</div>
                </div>
              </button>
            </aside>

            {/* Header Title & Greeting */}
            <header className="no-print absolute left-[274px] top-[22px] w-[560px] h-[62px] z-10 flex flex-col justify-center">
              <div className="lg-header-shadow text-xs font-semibold text-[var(--lg-ink-2)]">
                {isNight ? 'สวัสดีตอนค่ำ' : 'สวัสดีตอนเช้า'} · {dataMode === 'real' ? 'ข้อมูลจริง ร้านค้า 1' : 'ร้านกาแฟตัวอย่าง ดอยดาว'}
              </div>
              <div className="flex items-baseline gap-3">
                <h1 className="lg-header-shadow text-[28px] font-bold tracking-tight leading-tight text-[var(--lg-ink)]">
                  {meta.title}
                </h1>
                <span className="lg-header-shadow text-[12.5px] text-[var(--lg-ink-2)] truncate">{meta.desc}</span>
              </div>
            </header>

            {/* Top-Right Glass Control Bar */}
            <div className="no-print lg-topbar absolute left-[852px] top-[24px] w-[568px] h-[52px] z-20 flex items-center justify-between gap-2 px-2.5 rounded-[26px] text-[var(--lg-ink)]">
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
                onClick={() => setRangeDays((d) => (d === 7 ? 30 : d === 30 ? 90 : 7))}
                className="h-[34px] px-3 rounded-full bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] hover:bg-[var(--lg-pill-hover)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" />
                {rangeDays} วันล่าสุด
              </button>

              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className="h-[34px] px-3 rounded-full bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] hover:bg-[var(--lg-pill-hover)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>

              <button
                type="button"
                onClick={() => setIsNight((v) => !v)}
                title="สลับเช้า/ค่ำ (กดปุ่ม n)"
                className="h-[34px] px-3 rounded-full bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] hover:bg-[var(--lg-pill-hover)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isNight ? <Moon className="w-3.5 h-3.5 text-amber-200" /> : <Sun className="w-3.5 h-3.5 text-amber-600" />}
                {isNight ? 'ค่ำ' : 'เช้า'}
              </button>

              {pinConfigured && (
                <button
                  type="button"
                  onClick={() => setLocked(true)}
                  aria-label="ล็อกหน้าจอ"
                  className="h-[34px] w-[34px] rounded-full bg-[var(--lg-emerald-bg)] text-[var(--lg-emerald)] flex items-center justify-center cursor-pointer"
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
                ดด
              </button>
            </div>

            {exportOpen && (
              <div className="no-print absolute right-[104px] top-[84px] w-[248px] z-40 rounded-2xl p-2 bg-[var(--lg-modal-bg)] border border-[var(--lg-line-strong)] shadow-2xl text-[var(--lg-ink)] space-y-0.5">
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
            )}

            {/* Active Liquid Glass Dashboard Page */}
            <main className="pointer-events-none absolute inset-0 z-[6]">
              {renderedPage === 0 && <OverviewLiquidPage {...sharedPageProps} />}
              {renderedPage === 1 && <CustomersLiquidPage {...sharedPageProps} />}
              {renderedPage === 2 && <FinanceLiquidPage {...sharedPageProps} />}
              {renderedPage === 3 && <ProductsLiquidPage {...sharedPageProps} />}
              {renderedPage === 4 && <AiAgentsLiquidPage {...sharedPageProps} />}
            </main>
          </div>
        </div>

        {/* Preserved Shop 1 Full React Views in Frosted Modals */}
        <Modal
          open={featureModal === 'credits'}
          onClose={() => setFeatureModal(null)}
          title="สมุดเซ็นของ (Credit Book)"
          subtitle="จดรายการเซ็นของ โน๊ตค้างจ่ายรายชิ้น ถ่ายรูปบันทึกอัตโนมัติ และสร้างไฟล์ PDF สีพาสเทล"
          maxWidthClass="max-w-5xl"
        >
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
        </Modal>

        <Modal
          open={featureModal === 'shelf'}
          onClose={() => setFeatureModal(null)}
          title="ของรอวางขาย (Backstock Tracker)"
          subtitle="ติดตามสินค้าหลังร้านที่ยังไม่ได้นำออกไปวางหน้าร้าน"
          maxWidthClass="max-w-5xl"
        >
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
        </Modal>

        <Modal
          open={featureModal === 'ledger'}
          onClose={() => setFeatureModal(null)}
          title="สมุดบัญชีรายรับ-รายจ่าย (Real Ledger)"
          subtitle="บันทึกรายรับและรายจ่ายจริง เก็บในเครื่องของคุณ 100%"
          maxWidthClass="max-w-5xl"
        >
          <LedgerView
            transactions={state.transactions}
            onQuickAdd={store.addTransaction}
            onOpenNew={openNewTransaction}
            onEdit={openEditTransaction}
            onDelete={store.deleteTransaction}
          />
        </Modal>

        <Modal
          open={featureModal === 'scanner'}
          onClose={() => setFeatureModal(null)}
          title="สแกนรูป AI / คิดเงิน / บันทึกเซ็นของ (ฟรี)"
          subtitle="รองรับ Google Colab T4 GPU ฟรี (฿0 ค่า API) และ Gemini AI Studio พร้อมคลังราคาสินค้า"
          maxWidthClass="max-w-6xl"
        >
          <PhotoScannerView
            shopName={activeShopName}
            catalog={state.catalog}
            existingCustomers={existingCustomers}
            initialMode={scannerModeReq.mode}
            modeSignal={scannerModeReq.nonce}
            onAddTransaction={(tx) => {
              store.addTransaction(tx);
              pushAiLog('น้องดาว', 'green', `บันทึกยอดขาย ${formatBaht(tx.amount)} จากเครื่องคิดเงิน AI`);
            }}
            onOpenCreditWithDraft={openNewCreditWithDraft}
            onAddCreditsBulk={(entries) => {
              store.addCreditsBulk(entries);
              pushAiLog('น้องบัญชี', 'amber', `บันทึกบิลเซ็นของชุดใหญ่ ${entries.length} รายการ`);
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
        </Modal>

        <Modal
          open={featureModal === 'backup'}
          onClose={() => setFeatureModal(null)}
          title="ตั้งค่า ความปลอดภัย และสำรองข้อมูล"
          subtitle="สลับโหมดตัวอย่าง/จริง ตั้งค่า Google Colab ฟรี ล็อกรหัส PIN (PBKDF2) และตรวจสอบ Audit Log"
          maxWidthClass="max-w-5xl"
        >
          <BackupSettingsView
            state={state}
            dataMode={dataMode}
            onChangeDataMode={handleChangeDataMode}
            onUpdateMeta={store.updateMeta}
            onImportState={store.importState}
            onImportTransactionsCSV={store.importTransactionsBulk}
            onClearAll={store.clearAllData}
            onOpenCreditNoteStudio={() =>
              setNoteStudioState({ open: true, initialScope: 'unpaid', customPayload: null })
            }
            onPinConfigChange={() => setPinConfigured(hasAdminPin())}
            onLockNow={() => {
              setFeatureModal(null);
              setLocked(true);
            }}
          />
        </Modal>

        {/* Pastel Spiral Notebook PDF / PNG / Share Studio */}
        <NoteSheetStudioModal
          open={noteStudioState.open}
          onClose={() => setNoteStudioState((s) => ({ ...s, open: false }))}
          shopName={activeShopName}
          credits={state.credits}
          customerSummaries={derived.customerCreditSummaries}
          initialScope={noteStudioState.initialScope}
          customPayload={noteStudioState.customPayload}
        />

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
            <input type="text" value={txTitle} onChange={(e) => { setTxTitle(e.target.value); setTxError(null); }} placeholder="ชื่อรายการ" className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" autoFocus />
            <div className="grid grid-cols-2 gap-3">
              <input type="number" min="0.01" step="any" value={txAmount} onChange={(e) => { setTxAmount(e.target.value); setTxError(null); }} placeholder="จำนวนเงิน" className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
              <select value={txCategory} onChange={(e) => setTxCategory(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white">
                {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
              <input type="time" value={txTime} onChange={(e) => setTxTime(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
            </div>
            <input type="text" value={txNote} onChange={(e) => setTxNote(e.target.value)} placeholder="หมายเหตุ" className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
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
            <div className="grid grid-cols-2 gap-3">
              <input type="text" value={crCustomer} onChange={(e) => { setCrCustomer(e.target.value); setCrError(null); }} placeholder="ชื่อลูกค้า" className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" autoFocus />
              <input type="text" value={crPhone} onChange={(e) => setCrPhone(e.target.value)} placeholder="เบอร์โทร / ติดต่อ" className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
            </div>
            <input type="text" value={crItem} onChange={(e) => { setCrItem(e.target.value); setCrError(null); }} placeholder="รายการของที่เซ็นไว้" className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
            <div className="grid grid-cols-3 gap-3">
              <input type="number" min="1" value={crQty} onChange={(e) => setCrQty(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
              <input type="number" min="0.01" step="any" value={crUnitPrice} onChange={(e) => { setCrUnitPrice(e.target.value); setCrError(null); }} placeholder="ราคา/หน่วย" className="col-span-2 w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
            </div>
            <textarea rows={2} value={crNote} onChange={(e) => setCrNote(e.target.value)} placeholder="โน๊ตค้างจ่าย..." className="w-full px-3 py-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input type="date" value={crDate} onChange={(e) => setCrDate(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
              <input type="date" value={crDueDate} onChange={(e) => setCrDueDate(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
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
            <input type="text" value={shName} onChange={(e) => { setShName(e.target.value); setShError(null); }} placeholder="ชื่อสินค้า" className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" autoFocus />
            <div className="grid grid-cols-3 gap-3">
              <input type="number" min="1" value={shQty} onChange={(e) => setShQty(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums" />
              <input type="text" value={shUnit} onChange={(e) => setShUnit(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
              <select value={shCategory} onChange={(e) => setShCategory(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-[#CBD5E1] text-sm bg-white">
                {SHELF_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select value={shZone} onChange={(e) => setShZone(e.target.value)} className="w-full h-9 px-2 rounded-lg border border-[#CBD5E1] text-sm bg-white">
                {SHELF_ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
              </select>
              <select value={shPriority} onChange={(e) => setShPriority(e.target.value as ShelfPriority)} className="w-full h-9 px-2 rounded-lg border border-[#CBD5E1] text-sm bg-white">
                <option value="normal">ปกติ</option>
                <option value="urgent">ด่วน รีบวาง</option>
              </select>
            </div>
            <input type="text" value={shNote} onChange={(e) => setShNote(e.target.value)} placeholder="หมายเหตุ" className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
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
