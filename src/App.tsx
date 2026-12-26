import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  SHELF_CATEGORIES,
  SHELF_ZONES,
  type CreditEntry,
  type ShelfItem,
  type ShelfPriority,
  type TabId,
  type Transaction,
  type TransactionType,
} from './types/shop';
import { formatBaht, getCurrentTimeHHMM, getTodayISO } from './utils/format';
import { useShopStore } from './hooks/useShopStore';
import { AppShell } from './components/layout/AppShell';
import { OverviewView } from './components/views/OverviewView';
import { LedgerView } from './components/views/LedgerView';
import { CreditBookView } from './components/views/CreditBookView';
import { ShelfTrackerView } from './components/views/ShelfTrackerView';
import { BackupSettingsView } from './components/views/BackupSettingsView';
import { Button } from './components/ui/Button';
import { Modal } from './components/ui/Modal';
import { UndoToast } from './components/ui/UndoToast';
import { CommandPalette } from './components/ui/CommandPalette';

export function App() {
  const store = useShopStore();
  const { state, derived } = store;

  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [commandOpen, setCommandOpen] = useState(false);

  // Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // --- Transaction Modal ---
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

  // --- Credit Modal ---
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

  // --- Partial Pay Modal ---
  const [partialTarget, setPartialTarget] = useState<CreditEntry | null>(null);
  const [partialAmount, setPartialAmount] = useState('');
  const [partialAutoIncome, setPartialAutoIncome] = useState(true);
  const [partialError, setPartialError] = useState<string | null>(null);

  // --- Shelf Modal ---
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

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    if (!txTitle.trim()) {
      setTxError('กรุณากรอกชื่อรายการ');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setTxError('กรุณากรอกจำนวนเงินที่มากกว่า 0 บาท');
      return;
    }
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
    else store.addTransaction(payload);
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
    if (!crCustomer.trim()) {
      setCrError('กรุณากรอกชื่อลูกค้า');
      return;
    }
    if (!crItem.trim()) {
      setCrError('กรุณากรอกรายการของที่เซ็นไว้');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setCrError('กรุณากรอกราคาต่อหน่วยที่มากกว่า 0 บาท');
      return;
    }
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
    if (!Number.isFinite(pay) || pay <= 0) {
      setPartialError('กรุณากรอกจำนวนเงินที่รับชำระ');
      return;
    }
    if (pay > remain) {
      setPartialError(`ยอดค้างคงเหลือ ${formatBaht(remain)} กรุณากรอกไม่เกินยอดนี้`);
      return;
    }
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
    if (!shName.trim()) {
      setShError('กรุณากรอกชื่อสินค้า');
      return;
    }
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
    else store.addShelfItem({ ...payload, addedDate: getTodayISO() });
    setShModalOpen(false);
  };

  const handlePrimaryAdd = () => {
    if (activeTab === 'credits') openNewCredit();
    else if (activeTab === 'shelf') openNewShelf();
    else openNewTransaction('income');
  };

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        activeTab={activeTab}
        shopName={state.meta.shopName}
        unpaidCount={derived.unpaidCreditCount}
        backstockCount={derived.backstockItems.length}
        onSelectTab={handleSelectTab}
        onOpenCommand={() => setCommandOpen(true)}
        onOpenPrimaryAdd={handlePrimaryAdd}
      >
        <div className="print-only mb-4 pb-2 border-b border-[#0F172A]">
          <h1 className="text-xl font-semibold">{state.meta.shopName} — รายงานสรุปประจำวัน</h1>
          <p className="text-xs text-[#475569]">วันที่พิมพ์: {getTodayISO()}</p>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeTab === 'overview' && (
              <OverviewView
                dailyGoal={state.meta.dailyGoal}
                dailyGoalPct={derived.dailyGoalPct}
                todayIncome={derived.todayIncome}
                todayExpense={derived.todayExpense}
                todayNet={derived.todayNet}
                monthIncome={derived.monthIncome}
                monthExpense={derived.monthExpense}
                totalUnpaidCredit={derived.totalUnpaidCredit}
                unpaidCreditCount={derived.unpaidCreditCount}
                uniqueDebtorsCount={derived.uniqueDebtorsCount}
                backstockItems={derived.backstockItems}
                urgentBackstockCount={derived.urgentBackstockCount}
                activeCredits={derived.activeCredits}
                daily7ChartData={derived.daily7ChartData}
                daily30ChartData={derived.daily30ChartData}
                onSelectTab={handleSelectTab}
                onQuickAddTransaction={store.addTransaction}
                onQuickAddCredit={store.addCredit}
                onQuickAddShelf={store.addShelfItem}
                onOpenFullTransaction={openNewTransaction}
                onOpenFullCredit={openNewCredit}
                onOpenFullShelf={openNewShelf}
                onSettleCredit={(id) => store.settleCreditFull(id, true)}
                onPlaceShelfItem={store.toggleShelfStatus}
              />
            )}

            {activeTab === 'ledger' && (
              <LedgerView
                transactions={state.transactions}
                onQuickAdd={store.addTransaction}
                onOpenNew={openNewTransaction}
                onEdit={openEditTransaction}
                onDelete={store.deleteTransaction}
              />
            )}

            {activeTab === 'credits' && (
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
              />
            )}

            {activeTab === 'shelf' && (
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
            )}

            {activeTab === 'backup' && (
              <BackupSettingsView
                state={state}
                onUpdateMeta={store.updateMeta}
                onImportState={store.importState}
                onImportTransactionsCSV={store.importTransactionsBulk}
                onClearAll={store.clearAllData}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        transactions={state.transactions}
        credits={state.credits}
        shelfItems={state.shelfItems}
        onNavigate={handleSelectTab}
        onNewTransaction={openNewTransaction}
        onNewCredit={openNewCredit}
        onNewShelf={openNewShelf}
      />

      <UndoToast toast={store.toast} onUndo={store.undoLastAction} onDismiss={store.dismissToast} />

      {/* Modal: Transaction */}
      <Modal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        title={editingTx ? 'แก้ไขรายการบัญชี' : 'บันทึกรายรับ-รายจ่าย'}
      >
        <form onSubmit={submitTransaction} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => {
                setTxType('income');
                setTxCategory(INCOME_CATEGORIES[0]);
              }}
              className={[
                'py-2 rounded-md text-sm font-medium cursor-pointer transition-colors',
                txType === 'income' ? 'bg-[#059669] text-white' : 'text-[#475569]',
              ].join(' ')}
            >
              รายรับ (+)
            </button>
            <button
              type="button"
              onClick={() => {
                setTxType('expense');
                setTxCategory(EXPENSE_CATEGORIES[0]);
              }}
              className={[
                'py-2 rounded-md text-sm font-medium cursor-pointer transition-colors',
                txType === 'expense' ? 'bg-[#DC2626] text-white' : 'text-[#475569]',
              ].join(' ')}
            >
              รายจ่าย (-)
            </button>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#334155]">ชื่อรายการ</span>
            <input
              type="text"
              value={txTitle}
              onChange={(e) => {
                setTxTitle(e.target.value);
                setTxError(null);
              }}
              placeholder={txType === 'income' ? 'เช่น ขายหน้าร้านรอบเช้า' : 'เช่น ซื้อน้ำแข็งหลอด'}
              className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              autoFocus
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">จำนวนเงิน (บาท)</span>
              <input
                type="number"
                min="0.01"
                step="any"
                value={txAmount}
                onChange={(e) => {
                  setTxAmount(e.target.value);
                  setTxError(null);
                }}
                placeholder="0"
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">หมวดหมู่</span>
              <select
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
              >
                {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">วันที่</span>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">เวลา</span>
              <input
                type="time"
                value={txTime}
                onChange={(e) => setTxTime(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#334155]">หมายเหตุ</span>
            <input
              type="text"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder="รายละเอียดเพิ่มเติม (ถ้ามี)"
              className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </label>

          {txError && (
            <p className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
              {txError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setTxModalOpen(false)}>
              ยกเลิก
            </Button>
            <Button variant={txType === 'income' ? 'emerald' : 'danger'} type="submit">
              {editingTx ? 'บันทึกการแก้ไข' : 'บันทึกรายการ'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Credit */}
      <Modal
        open={crModalOpen}
        onClose={() => setCrModalOpen(false)}
        title={editingCr ? 'แก้ไขบิลเซ็นของ' : 'ลงบิลเซ็นของใหม่'}
        subtitle="ระบุชื่อลูกค้า ของที่เซ็นไว้ และโน๊ตติดตามยอดค้างจ่าย"
      >
        <form onSubmit={submitCredit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">ชื่อลูกค้า</span>
              <input
                type="text"
                value={crCustomer}
                onChange={(e) => {
                  setCrCustomer(e.target.value);
                  setCrError(null);
                }}
                placeholder="ชื่อลูกค้า"
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
                autoFocus
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">เบอร์โทร / ข้อมูลติดต่อ</span>
              <input
                type="text"
                value={crPhone}
                onChange={(e) => setCrPhone(e.target.value)}
                placeholder="ไม่บังคับ"
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#334155]">รายการของที่เซ็นไว้</span>
            <input
              type="text"
              value={crItem}
              onChange={(e) => {
                setCrItem(e.target.value);
                setCrError(null);
              }}
              placeholder="เช่น กาแฟกระป๋อง, น้ำอัดลม"
              className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">จำนวน</span>
              <input
                type="number"
                min="1"
                value={crQty}
                onChange={(e) => setCrQty(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
              />
            </label>
            <label className="block space-y-1 col-span-2">
              <span className="text-xs font-medium text-[#334155]">ราคาต่อหน่วย (บาท)</span>
              <input
                type="number"
                min="0.01"
                step="any"
                value={crUnitPrice}
                onChange={(e) => {
                  setCrUnitPrice(e.target.value);
                  setCrError(null);
                }}
                placeholder="0"
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
              />
            </label>
          </div>

          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 flex items-center justify-between text-sm">
            <span className="text-[#475569]">ยอดรวมบิลนี้</span>
            <span className="font-semibold text-[#0F172A] tabular-nums">
              {formatBaht(Math.max(1, Number(crQty) || 1) * (Number(crUnitPrice) || 0))}
            </span>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#334155]">โน๊ตค้างจ่าย</span>
            <textarea
              rows={2}
              value={crNote}
              onChange={(e) => setCrNote(e.target.value)}
              placeholder="ระบุว่ายังไม่จ่ายค่าอะไร หรือนัดชำระวันไหน..."
              className="w-full px-3 py-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">วันที่เซ็น</span>
              <input
                type="date"
                value={crDate}
                onChange={(e) => setCrDate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">วันนัดชำระ (ถ้ามี)</span>
              <input
                type="date"
                value={crDueDate}
                onChange={(e) => setCrDueDate(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </label>
          </div>

          {crError && (
            <p className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
              {crError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setCrModalOpen(false)}>
              ยกเลิก
            </Button>
            <Button variant="amber" type="submit">
              {editingCr ? 'บันทึกการแก้ไข' : 'บันทึกบิลเซ็นของ'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Partial Pay */}
      <Modal
        open={Boolean(partialTarget)}
        onClose={() => setPartialTarget(null)}
        title="บันทึกรับชำระบางส่วน"
        subtitle={partialTarget ? `${partialTarget.customerName} — ${partialTarget.itemName}` : undefined}
        maxWidthClass="max-w-md"
      >
        {partialTarget && (
          <form onSubmit={submitPartialPay} className="space-y-4">
            <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2.5 flex items-center justify-between text-sm">
              <span className="text-[#92400E]">ยอดค้างคงเหลือ</span>
              <span className="font-semibold text-[#92400E] tabular-nums">
                {formatBaht(Math.max(0, partialTarget.totalAmount - partialTarget.paidAmount))}
              </span>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">จำนวนเงินที่รับชำระ (บาท)</span>
              <input
                type="number"
                min="0.01"
                step="any"
                value={partialAmount}
                onChange={(e) => {
                  setPartialAmount(e.target.value);
                  setPartialError(null);
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#CBD5E1] text-base font-semibold tabular-nums focus:border-[#2563EB] focus:outline-none"
                autoFocus
              />
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={partialAutoIncome}
                onChange={(e) => setPartialAutoIncome(e.target.checked)}
                className="w-4 h-4 accent-[#059669]"
              />
              ลงบัญชีรายรับให้อัตโนมัติ
            </label>

            {partialError && (
              <p className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
                {partialError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPartialTarget(null)}>
                ยกเลิก
              </Button>
              <Button variant="emerald" type="submit">
                ยืนยันรับชำระ
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Shelf Item */}
      <Modal
        open={shModalOpen}
        onClose={() => setShModalOpen(false)}
        title={editingSh ? 'แก้ไขรายการสินค้า' : 'เพิ่มสินค้าเข้าหลังร้าน (รอวางขาย)'}
      >
        <form onSubmit={submitShelf} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#334155]">ชื่อสินค้า</span>
            <input
              type="text"
              value={shName}
              onChange={(e) => {
                setShName(e.target.value);
                setShError(null);
              }}
              placeholder="เช่น น้ำดื่มขวด 600 มล."
              className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              autoFocus
            />
          </label>

          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">จำนวน</span>
              <input
                type="number"
                min="1"
                value={shQty}
                onChange={(e) => setShQty(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">หน่วย</span>
              <input
                type="text"
                value={shUnit}
                onChange={(e) => setShUnit(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">หมวดหมู่</span>
              <select
                value={shCategory}
                onChange={(e) => setShCategory(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
              >
                {SHELF_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">โซนวางสินค้า</span>
              <select
                value={shZone}
                onChange={(e) => setShZone(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
              >
                {SHELF_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#334155]">ระดับความสำคัญ</span>
              <select
                value={shPriority}
                onChange={(e) => setShPriority(e.target.value as ShelfPriority)}
                className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
              >
                <option value="normal">ปกติ</option>
                <option value="urgent">ด่วน รีบวาง</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#334155]">หมายเหตุ</span>
            <input
              type="text"
              value={shNote}
              onChange={(e) => setShNote(e.target.value)}
              placeholder="ตำแหน่งเก็บหลังร้าน หรือข้อควรระวัง (ถ้ามี)"
              className="w-full h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </label>

          {shError && (
            <p className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-lg">
              {shError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setShModalOpen(false)}>
              ยกเลิก
            </Button>
            <Button variant="primary" type="submit">
              {editingSh ? 'บันทึกการแก้ไข' : 'เพิ่มรายการสินค้า'}
            </Button>
          </div>
        </form>
      </Modal>
    </MotionConfig>
  );
}

export default App;
