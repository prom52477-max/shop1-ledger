import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Boxes,
  Camera,
  Check,
  Plus,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  SHELF_CATEGORIES,
  SHELF_ZONES,
  type CreditEntry,
  type DailyChartPoint,
  type ShelfItem,
  type ShelfPriority,
  type TabId,
  type TransactionType,
} from '../../types/shop';
import { formatBaht, formatThaiDate, getCurrentTimeHHMM, getTodayISO } from '../../utils/format';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { CashflowMotionChart } from '../motion/CashflowMotionChart';

interface OverviewViewProps {
  dailyGoal: number;
  dailyGoalPct: number;
  todayIncome: number;
  todayExpense: number;
  todayNet: number;
  monthIncome: number;
  monthExpense: number;
  totalUnpaidCredit: number;
  unpaidCreditCount: number;
  uniqueDebtorsCount: number;
  backstockItems: ShelfItem[];
  urgentBackstockCount: number;
  activeCredits: CreditEntry[];
  daily7ChartData: DailyChartPoint[];
  daily30ChartData: DailyChartPoint[];
  onSelectTab: (tab: TabId) => void;
  onQuickAddTransaction: (payload: {
    type: TransactionType;
    title: string;
    category: string;
    amount: number;
    date: string;
    time: string;
  }) => void;
  onQuickAddCredit: (payload: {
    customerName: string;
    itemName: string;
    quantity: number;
    unitPrice: number;
    note: string;
    date: string;
  }) => void;
  onQuickAddShelf: (payload: {
    name: string;
    category: string;
    quantity: number;
    unit: string;
    shelfZone: string;
    priority: ShelfPriority;
    addedDate: string;
  }) => void;
  onOpenFullTransaction: (type: TransactionType) => void;
  onOpenFullCredit: () => void;
  onOpenFullShelf: () => void;
  onSettleCredit: (id: string) => void;
  onPlaceShelfItem: (id: string) => void;
}

type QuickTab = 'tx' | 'credit' | 'shelf';

export const OverviewView: React.FC<OverviewViewProps> = ({
  dailyGoal,
  dailyGoalPct,
  todayIncome,
  todayExpense,
  todayNet,
  monthIncome,
  monthExpense,
  totalUnpaidCredit,
  unpaidCreditCount,
  uniqueDebtorsCount,
  backstockItems,
  urgentBackstockCount,
  activeCredits,
  daily7ChartData,
  daily30ChartData,
  onSelectTab,
  onQuickAddTransaction,
  onQuickAddCredit,
  onQuickAddShelf,
  onOpenFullTransaction,
  onOpenFullCredit,
  onOpenFullShelf,
  onSettleCredit,
  onPlaceShelfItem,
}) => {
  const [quickTab, setQuickTab] = useState<QuickTab>('tx');

  // Quick Tx
  const [txType, setTxType] = useState<TransactionType>('income');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCat, setTxCat] = useState<string>(INCOME_CATEGORIES[0]);

  // Quick Credit
  const [crCustomer, setCrCustomer] = useState('');
  const [crItem, setCrItem] = useState('');
  const [crPrice, setCrPrice] = useState('');
  const [crNote, setCrNote] = useState('');

  // Quick Shelf
  const [shName, setShName] = useState('');
  const [shQty, setShQty] = useState('1');
  const [shUnit, setShUnit] = useState('แพ็ค');
  const [shZone, setShZone] = useState<string>(SHELF_ZONES[0]);
  const [shPriority, setShPriority] = useState<ShelfPriority>('normal');

  const submitQuickTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(txAmount);
    if (!txTitle.trim() || !Number.isFinite(amount) || amount <= 0) return;
    onQuickAddTransaction({
      type: txType,
      title: txTitle.trim(),
      category: txCat,
      amount,
      date: getTodayISO(),
      time: getCurrentTimeHHMM(),
    });
    setTxTitle('');
    setTxAmount('');
  };

  const submitQuickCredit = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(crPrice);
    if (!crCustomer.trim() || !crItem.trim() || !Number.isFinite(price) || price <= 0) return;
    onQuickAddCredit({
      customerName: crCustomer.trim(),
      itemName: crItem.trim(),
      quantity: 1,
      unitPrice: price,
      note: crNote.trim(),
      date: getTodayISO(),
    });
    setCrCustomer('');
    setCrItem('');
    setCrPrice('');
    setCrNote('');
  };

  const submitQuickShelf = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shName.trim()) return;
    onQuickAddShelf({
      name: shName.trim(),
      category: SHELF_CATEGORIES[0],
      quantity: Math.max(1, Number(shQty) || 1),
      unit: shUnit.trim() || 'ชิ้น',
      shelfZone: shZone,
      priority: shPriority,
      addedDate: getTodayISO(),
    });
    setShName('');
    setShQty('1');
    setShPriority('normal');
  };

  const recentCredits = activeCredits.slice(0, 4);
  const topBackstock = [...backstockItems]
    .sort((a, b) => (a.priority === 'urgent' ? -1 : b.priority === 'urgent' ? 1 : 0))
    .slice(0, 4);

  return (
    <div className="space-y-5">
      {/* 4-Column Executive KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md" className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">รายรับวันนี้</span>
            <ArrowDownLeft className="w-4 h-4 text-[#059669]" />
          </div>
          <div>
            <p className="text-2xl font-semibold tracking-[-0.02em] text-[#0F172A] tabular-nums">
              <AnimatedNumber value={todayIncome} prefix="฿" />
            </p>
            <p className="text-xs text-[#64748B] mt-1 tabular-nums">
              สะสมเดือนนี้ {formatBaht(monthIncome)}
            </p>
          </div>
        </Card>

        <Card padding="md" className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">รายจ่ายวันนี้</span>
            <ArrowUpRight className="w-4 h-4 text-[#DC2626]" />
          </div>
          <div>
            <p className="text-2xl font-semibold tracking-[-0.02em] text-[#0F172A] tabular-nums">
              <AnimatedNumber value={todayExpense} prefix="฿" />
            </p>
            <p className="text-xs text-[#64748B] mt-1 tabular-nums">
              สุทธิวันนี้{' '}
              <span className={todayNet >= 0 ? 'text-[#059669] font-medium' : 'text-[#DC2626] font-medium'}>
                {formatBaht(todayNet, true)}
              </span>
              {' · '}เดือนนี้ {formatBaht(monthExpense)}
            </p>
          </div>
        </Card>

        <Card padding="md" className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">ยอดค้างเซ็นของ</span>
            <BookOpenCheck className="w-4 h-4 text-[#D97706]" />
          </div>
          <div>
            <p className="text-2xl font-semibold tracking-[-0.02em] text-[#0F172A] tabular-nums">
              <AnimatedNumber value={totalUnpaidCredit} prefix="฿" />
            </p>
            <div className="flex items-center justify-between gap-2 mt-1">
              <p className="text-xs text-[#64748B] tabular-nums">
                {unpaidCreditCount} รายการ · {uniqueDebtorsCount} ลูกค้า
              </p>
              <button
                type="button"
                onClick={() => onSelectTab('credits')}
                className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                จัดการ
              </button>
            </div>
          </div>
        </Card>

        <Card padding="md" className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#64748B]">ของรอเอาออกไปวาง</span>
            <Boxes className="w-4 h-4 text-[#475569]" />
          </div>
          <div>
            <p className="text-2xl font-semibold tracking-[-0.02em] text-[#0F172A] tabular-nums">
              <AnimatedNumber value={backstockItems.length} suffix=" รายการ" />
            </p>
            <div className="flex items-center justify-between gap-2 mt-1">
              <p className="text-xs text-[#64748B] tabular-nums">
                {urgentBackstockCount > 0 ? (
                  <span className="text-[#DC2626] font-medium">เร่งด่วน {urgentBackstockCount} รายการ</span>
                ) : (
                  'ไม่มีรายการเร่งด่วน'
                )}
              </p>
              <button
                type="button"
                onClick={() => onSelectTab('shelf')}
                className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                ดูรายการ
              </button>
            </div>
          </div>
        </Card>
      </section>

      {/* Optional Daily Target Bar (shown only if owner configured a real target > 0) */}
      {dailyGoal > 0 && (
        <Card padding="sm" className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-3 shrink-0">
            <span className="text-xs font-medium text-[#475569]">เป้าหมายยอดขายวันนี้</span>
            <span className="text-xs font-semibold text-[#0F172A] tabular-nums">
              {formatBaht(todayIncome)} / {formatBaht(dailyGoal)} ({dailyGoalPct}%)
            </span>
          </div>
          <div className="flex-1 h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
            <motion.div
              className="h-full bg-[#059669] rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${dailyGoalPct}%` }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </Card>
      )}

      {/* Fast Inline Real-Data Entry Workbench */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0]">
          <div className="inline-flex rounded-lg bg-[#E2E8F0]/60 p-0.5 gap-0.5">
            {(
              [
                ['tx', 'จดรายรับ-รายจ่าย'],
                ['credit', 'ลงบิลเซ็นของ'],
                ['shelf', 'เพิ่มของรอวาง'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setQuickTab(id)}
                className={[
                  'relative px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors',
                  quickTab === id ? 'text-[#0F172A]' : 'text-[#475569] hover:text-[#0F172A]',
                ].join(' ')}
              >
                {quickTab === id && (
                  <motion.span
                    layoutId="overview-quick-tab"
                    transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 bg-white rounded-md shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('scanner')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
            สแกนรูปคิดเงิน
          </button>
        </div>

        <div className="p-4">
          {quickTab === 'tx' && (
            <form onSubmit={submitQuickTx} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <div className="md:col-span-2 grid grid-cols-2 rounded-lg border border-[#CBD5E1] p-0.5 bg-[#F8FAFC]">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('income');
                    setTxCat(INCOME_CATEGORIES[0]);
                  }}
                  className={[
                    'text-xs font-medium rounded py-1.5 cursor-pointer transition-colors',
                    txType === 'income' ? 'bg-[#059669] text-white' : 'text-[#475569]',
                  ].join(' ')}
                >
                  รายรับ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('expense');
                    setTxCat(EXPENSE_CATEGORIES[0]);
                  }}
                  className={[
                    'text-xs font-medium rounded py-1.5 cursor-pointer transition-colors',
                    txType === 'expense' ? 'bg-[#DC2626] text-white' : 'text-[#475569]',
                  ].join(' ')}
                >
                  รายจ่าย
                </button>
              </div>
              <input
                type="text"
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
                placeholder={txType === 'income' ? 'เช่น ขายหน้าร้านรอบเช้า' : 'เช่น ซื้อน้ำแข็งเข้าร้าน'}
                className="md:col-span-4 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
                required
              />
              <select
                value={txCat}
                onChange={(e) => setTxCat(e.target.value)}
                aria-label="หมวดหมู่"
                className="md:col-span-2 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
              >
                {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0.01"
                step="any"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="จำนวนเงิน (฿)"
                className="md:col-span-2 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
                required
              />
              <Button variant="primary" size="md" type="submit" className="md:col-span-2">
                <Plus className="w-4 h-4" />
                บันทึก
              </Button>
            </form>
          )}

          {quickTab === 'credit' && (
            <form onSubmit={submitQuickCredit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={crCustomer}
                onChange={(e) => setCrCustomer(e.target.value)}
                placeholder="ชื่อลูกค้า"
                className="md:col-span-2 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
                required
              />
              <input
                type="text"
                value={crItem}
                onChange={(e) => setCrItem(e.target.value)}
                placeholder="รายการของที่เซ็นไว้"
                className="md:col-span-3 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
                required
              />
              <input
                type="number"
                min="0.01"
                step="any"
                value={crPrice}
                onChange={(e) => setCrPrice(e.target.value)}
                placeholder="ยอดรวม (฿)"
                className="md:col-span-2 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
                required
              />
              <input
                type="text"
                value={crNote}
                onChange={(e) => setCrNote(e.target.value)}
                placeholder="โน๊ตว่ายังไม่จ่ายอะไร / นัดจ่าย"
                className="md:col-span-3 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              />
              <Button variant="amber" size="md" type="submit" className="md:col-span-2">
                <Plus className="w-4 h-4" />
                บันทึกเซ็น
              </Button>
            </form>
          )}

          {quickTab === 'shelf' && (
            <form onSubmit={submitQuickShelf} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={shName}
                onChange={(e) => setShName(e.target.value)}
                placeholder="ชื่อสินค้าที่ยังอยู่หลังร้าน"
                className="md:col-span-3 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
                required
              />
              <input
                type="number"
                min="1"
                value={shQty}
                onChange={(e) => setShQty(e.target.value)}
                aria-label="จำนวน"
                className="md:col-span-1 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
              />
              <input
                type="text"
                value={shUnit}
                onChange={(e) => setShUnit(e.target.value)}
                placeholder="หน่วย"
                className="md:col-span-1 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
              />
              <select
                value={shZone}
                onChange={(e) => setShZone(e.target.value)}
                aria-label="โซนวาง"
                className="md:col-span-3 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
              >
                {SHELF_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
              <select
                value={shPriority}
                onChange={(e) => setShPriority(e.target.value as ShelfPriority)}
                aria-label="ความเร่งด่วน"
                className="md:col-span-2 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
              >
                <option value="normal">ปกติ</option>
                <option value="urgent">ด่วน รีบวาง</option>
              </select>
              <Button variant="primary" size="md" type="submit" className="md:col-span-2">
                <Plus className="w-4 h-4" />
                เพิ่ม
              </Button>
            </form>
          )}
        </div>
      </Card>

      {/* Cashflow Motion Chart */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">กระแสเงินสด (รายรับ-รายจ่าย และกำไรสุทธิ)</h2>
          <button
            type="button"
            onClick={() => onSelectTab('ledger')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
          >
            ดูบัญชีทั้งหมด
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <CashflowMotionChart
          data7={daily7ChartData}
          data30={daily30ChartData}
          onQuickAddIncome={() => onOpenFullTransaction('income')}
        />
      </Card>

      {/* Two Operational Action Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Unpaid Credit Notes */}
        <Card padding="none" className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-[#E2E8F0]">
            <h2 className="text-sm font-semibold text-[#0F172A]">รายการเซ็นของค้างจ่ายล่าสุด</h2>
            <button
              type="button"
              onClick={() => onSelectTab('credits')}
              className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              ทั้งหมด ({unpaidCreditCount})
            </button>
          </div>
          {recentCredits.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-2.5">
              <p className="text-sm font-medium text-[#334155]">ยังไม่มีรายการเซ็นของค้างจ่าย</p>
              <p className="text-xs text-[#64748B]">เมื่อมีลูกค้าเซ็นของไว้ สามารถลงบิลพร้อมโน๊ตติดตามได้ที่นี่</p>
              <Button variant="secondary" size="sm" onClick={onOpenFullCredit}>
                <Plus className="w-3.5 h-3.5" />
                ลงบิลเซ็นของ
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {recentCredits.map((c) => {
                const remain = Math.max(0, c.totalAmount - c.paidAmount);
                return (
                  <div key={c.id} className="px-5 py-3.5 space-y-2 hover:bg-[#F8FAFC] transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0F172A] truncate">{c.customerName}</p>
                        <p className="text-xs text-[#64748B] truncate">
                          {c.itemName} · {formatThaiDate(c.date)}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-[#DC2626] tabular-nums shrink-0">
                        {formatBaht(remain)}
                      </span>
                    </div>
                    {c.note && (
                      <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-md px-2.5 py-1.5 leading-snug">
                        {c.note}
                      </p>
                    )}
                    <div className="flex justify-end">
                      <Button variant="secondary" size="sm" onClick={() => onSettleCredit(c.id)}>
                        <Check className="w-3.5 h-3.5 text-[#059669]" />
                        รับชำระครบ
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Backstock Waiting for Shelf */}
        <Card padding="none" className="flex flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-[#E2E8F0]">
            <h2 className="text-sm font-semibold text-[#0F172A]">สินค้าที่ยังไม่ได้เอาออกไปวาง</h2>
            <button
              type="button"
              onClick={() => onSelectTab('shelf')}
              className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              ทั้งหมด ({backstockItems.length})
            </button>
          </div>
          {topBackstock.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-2.5">
              <p className="text-sm font-medium text-[#334155]">ไม่มีสินค้าค้างรอวางหน้าร้าน</p>
              <p className="text-xs text-[#64748B]">เพิ่มรายการของหลังร้านที่ยังไม่เอาขึ้นชั้นเพื่อกันลืมเติมสต็อก</p>
              <Button variant="secondary" size="sm" onClick={onOpenFullShelf}>
                <Plus className="w-3.5 h-3.5" />
                เพิ่มของรอวาง
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {topBackstock.map((s) => (
                <div
                  key={s.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-[#0F172A] truncate">{s.name}</p>
                      {s.priority === 'urgent' && <StatusBadge tone="rose">ด่วน</StatusBadge>}
                    </div>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {s.quantity} {s.unit} · {s.shelfZone}
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => onPlaceShelfItem(s.id)} className="shrink-0">
                    วางแล้ว
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
