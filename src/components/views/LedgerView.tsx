import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type Transaction,
  type TransactionType,
} from '../../types/shop';
import { formatBaht, formatThaiDate, getCurrentTimeHHMM, getTodayISO } from '../../utils/format';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface LedgerViewProps {
  transactions: Transaction[];
  onQuickAdd: (payload: Omit<Transaction, 'id'>) => void;
  onOpenNew: (defaultType: TransactionType) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

type PeriodFilter = 'today' | '7d' | 'month' | 'all';

export const LedgerView: React.FC<LedgerViewProps> = ({
  transactions,
  onQuickAdd,
  onOpenNew,
  onEdit,
  onDelete,
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  // Inline quick add state
  const [qType, setQType] = useState<TransactionType>('income');
  const [qTitle, setQTitle] = useState('');
  const [qCat, setQCat] = useState<string>(INCOME_CATEGORIES[0]);
  const [qAmount, setQAmount] = useState('');

  const today = getTodayISO();
  const monthPrefix = today.slice(0, 7);
  const cutoff7d = useMemo(() => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - 6);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const periodFiltered = useMemo(
    () =>
      transactions.filter((t) => {
        if (period === 'today') return t.date === today;
        if (period === '7d') return t.date >= cutoff7d;
        if (period === 'month') return t.date.startsWith(monthPrefix);
        return true;
      }),
    [transactions, period, today, cutoff7d, monthPrefix],
  );

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of periodFiltered) {
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    }
    return { income, expense, net: income - expense };
  }, [periodFiltered]);

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return periodFiltered
      .filter((t) => (typeFilter === 'all' ? true : t.type === typeFilter))
      .filter((t) => (categoryFilter === 'all' ? true : t.category === categoryFilter))
      .filter((t) => {
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          (t.note ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [periodFiltered, typeFilter, categoryFilter, query]);

  const allCategories = useMemo(
    () => Array.from(new Set([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES])),
    [],
  );

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(qAmount);
    if (!qTitle.trim() || !Number.isFinite(amount) || amount <= 0) return;
    onQuickAdd({
      type: qType,
      title: qTitle.trim(),
      category: qCat,
      amount,
      date: getTodayISO(),
      time: getCurrentTimeHHMM(),
    });
    setQTitle('');
    setQAmount('');
  };

  return (
    <div className="space-y-5">
      {/* Period Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">รายรับรวม</p>
          <p className="text-2xl font-semibold text-[#059669] tabular-nums mt-1">
            <AnimatedNumber value={summary.income} prefix="฿" />
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">รายจ่ายรวม</p>
          <p className="text-2xl font-semibold text-[#DC2626] tabular-nums mt-1">
            <AnimatedNumber value={summary.expense} prefix="฿" />
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">คงเหลือสุทธิ</p>
          <p
            className={[
              'text-2xl font-semibold tabular-nums mt-1',
              summary.net >= 0 ? 'text-[#0F172A]' : 'text-[#DC2626]',
            ].join(' ')}
          >
            <AnimatedNumber value={summary.net} prefix="฿" />
          </p>
        </Card>
      </section>

      {/* Inline Quick Entry Bar */}
      <Card padding="sm">
        <form onSubmit={handleQuickSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div className="md:col-span-2 grid grid-cols-2 rounded-lg border border-[#CBD5E1] p-0.5 bg-[#F8FAFC]">
            <button
              type="button"
              onClick={() => {
                setQType('income');
                setQCat(INCOME_CATEGORIES[0]);
              }}
              className={[
                'text-xs font-medium rounded py-1.5 cursor-pointer transition-colors',
                qType === 'income' ? 'bg-[#059669] text-white' : 'text-[#475569]',
              ].join(' ')}
            >
              รายรับ
            </button>
            <button
              type="button"
              onClick={() => {
                setQType('expense');
                setQCat(EXPENSE_CATEGORIES[0]);
              }}
              className={[
                'text-xs font-medium rounded py-1.5 cursor-pointer transition-colors',
                qType === 'expense' ? 'bg-[#DC2626] text-white' : 'text-[#475569]',
              ].join(' ')}
            >
              รายจ่าย
            </button>
          </div>
          <input
            type="text"
            value={qTitle}
            onChange={(e) => setQTitle(e.target.value)}
            placeholder={qType === 'income' ? 'รายการรายรับ เช่น ขายเครื่องดื่ม' : 'รายการรายจ่าย เช่น ซื้อน้ำแข็ง'}
            className="md:col-span-4 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
            required
          />
          <select
            value={qCat}
            onChange={(e) => setQCat(e.target.value)}
            aria-label="เลือกหมวดหมู่"
            className="md:col-span-2 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
          >
            {(qType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0.01"
            step="any"
            value={qAmount}
            onChange={(e) => setQAmount(e.target.value)}
            placeholder="จำนวนเงิน (฿)"
            className="md:col-span-2 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
            required
          />
          <Button variant="primary" size="md" type="submit" className="md:col-span-2">
            <Plus className="w-4 h-4" />
            บันทึกรายการ
          </Button>
        </form>
      </Card>

      {/* Filter Toolbar + Data Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
              {(
                [
                  ['today', 'วันนี้'],
                  ['7d', '7 วัน'],
                  ['month', 'เดือนนี้'],
                  ['all', 'ทั้งหมด'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setPeriod(val)}
                  className={[
                    'px-3 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors',
                    period === val
                      ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                      : 'text-[#64748B] hover:text-[#0F172A]',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
                {(
                  [
                    ['all', 'ทุกประเภท'],
                    ['income', 'รายรับ'],
                    ['expense', 'รายจ่าย'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTypeFilter(val)}
                    className={[
                      'px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors',
                      typeFilter === val
                        ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                        : 'text-[#64748B] hover:text-[#0F172A]',
                    ].join(' ')}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-[#64748B] tabular-nums">{filteredList.length} รายการ</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหารายการ หมวดหมู่ หรือหมายเหตุ..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-sm"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="กรองตามหมวดหมู่"
              className="h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#334155] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="all">ทุกหมวดหมู่</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredList.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-2.5">
            <p className="text-sm font-medium text-[#334155]">
              {transactions.length === 0
                ? 'ยังไม่มีรายการรายรับ-รายจ่ายในระบบ'
                : 'ไม่พบรายการบัญชีที่ตรงกับตัวกรอง'}
            </p>
            <p className="text-xs text-[#64748B]">
              {transactions.length === 0
                ? 'เริ่มกรอกรายการจริงด้านบน หรือเปิดหน้าต่างบันทึกแบบละเอียดพร้อมวันที่และหมายเหตุ'
                : 'ลองล้างตัวกรองหรือค้นหาด้วยคำอื่น'}
            </p>
            <div className="flex justify-center gap-2 pt-1">
              {transactions.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setPeriod('all');
                    setTypeFilter('all');
                    setCategoryFilter('all');
                    setQuery('');
                  }}
                >
                  ล้างตัวกรอง
                </Button>
              )}
              <Button variant="primary" size="sm" onClick={() => onOpenNew('income')}>
                <Plus className="w-3.5 h-3.5" />
                เพิ่มรายการละเอียด
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                    <th className="px-5 py-3">วันที่ / เวลา</th>
                    <th className="px-4 py-3">รายการ</th>
                    <th className="px-4 py-3">หมวดหมู่</th>
                    <th className="px-4 py-3">ประเภท</th>
                    <th className="px-4 py-3 text-right">จำนวนเงิน</th>
                    <th className="px-5 py-3 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-sm">
                  {filteredList.map((tx) => {
                    const isIncome = tx.type === 'income';
                    return (
                      <tr key={tx.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="px-5 py-3.5 text-xs text-[#64748B] whitespace-nowrap tabular-nums">
                          {formatThaiDate(tx.date)} · {tx.time}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-[#0F172A]">{tx.title}</span>
                            {tx.linkedCreditId && (
                              <StatusBadge tone="amber" dot={false}>
                                จากสมุดเซ็นของ
                              </StatusBadge>
                            )}
                          </div>
                          {tx.note && <p className="text-xs text-[#64748B] mt-0.5">{tx.note}</p>}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#475569] whitespace-nowrap">
                          {tx.category}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StatusBadge tone={isIncome ? 'emerald' : 'rose'}>
                            {isIncome ? 'รายรับ' : 'รายจ่าย'}
                          </StatusBadge>
                        </td>
                        <td
                          className={[
                            'px-4 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap',
                            isIncome ? 'text-[#059669]' : 'text-[#DC2626]',
                          ].join(' ')}
                        >
                          {isIncome ? `+${formatBaht(tx.amount)}` : `-${formatBaht(tx.amount)}`}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              aria-label={`แก้ไข ${tx.title}`}
                              className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(tx.id)}
                              aria-label={`ลบ ${tx.title}`}
                              className="p-1.5 rounded-md text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Rows */}
            <div className="md:hidden divide-y divide-[#F1F5F9]">
              {filteredList.map((tx) => {
                const isIncome = tx.type === 'income';
                return (
                  <div key={tx.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-medium text-[#0F172A] break-words">{tx.title}</p>
                      <p className="text-xs text-[#64748B] tabular-nums">
                        {tx.category} · {formatThaiDate(tx.date)} {tx.time}
                      </p>
                      {tx.note && <p className="text-xs text-[#475569]">{tx.note}</p>}
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <p
                        className={[
                          'text-sm font-semibold tabular-nums',
                          isIncome ? 'text-[#059669]' : 'text-[#DC2626]',
                        ].join(' ')}
                      >
                        {isIncome ? `+${formatBaht(tx.amount)}` : `-${formatBaht(tx.amount)}`}
                      </p>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`แก้ไข ${tx.title}`}
                          className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx.id)}
                          aria-label={`ลบ ${tx.title}`}
                          className="p-1 text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>
    </div>
  );
};
