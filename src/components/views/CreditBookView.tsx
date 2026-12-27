import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  FilePenLine,
  FileText,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { CreditEntry, CreditStatus, CustomerCreditSummary } from '../../types/shop';
import { formatBaht, formatThaiDate, getTodayISO } from '../../utils/format';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';

interface CreditBookViewProps {
  credits: CreditEntry[];
  customerSummaries: CustomerCreditSummary[];
  totalUnpaidCredit: number;
  unpaidCreditCount: number;
  uniqueDebtorsCount: number;
  onQuickAdd: (payload: {
    customerName: string;
    itemName: string;
    quantity: number;
    unitPrice: number;
    note: string;
    date: string;
  }) => void;
  onOpenNew: () => void;
  onEdit: (entry: CreditEntry) => void;
  onUpdateNote: (id: string, note: string) => void;
  onOpenPartialPay: (entry: CreditEntry) => void;
  onSettleFull: (id: string, logToIncome: boolean) => void;
  onSettleCustomerAll: (customerName: string, logToIncome: boolean) => void;
  onDelete: (id: string) => void;
  onOpenPhotoCreditScan?: () => void;
  onOpenNoteStudio?: (scope: string) => void;
}

export const CreditBookView: React.FC<CreditBookViewProps> = ({
  credits,
  customerSummaries,
  totalUnpaidCredit,
  unpaidCreditCount,
  uniqueDebtorsCount,
  onQuickAdd,
  onOpenNew,
  onEdit,
  onUpdateNote,
  onOpenPartialPay,
  onSettleFull,
  onSettleCustomerAll,
  onDelete,
  onOpenPhotoCreditScan,
  onOpenNoteStudio,
}) => {
  const [viewMode, setViewMode] = useState<'items' | 'customers'>('items');
  const [statusFilter, setStatusFilter] = useState<'active' | CreditStatus | 'all'>('active');
  const [query, setQuery] = useState('');
  const [autoIncome, setAutoIncome] = useState(true);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [collapsedCustomers, setCollapsedCustomers] = useState<Set<string>>(() => new Set());

  // Inline quick add
  const [qCustomer, setQCustomer] = useState('');
  const [qItem, setQItem] = useState('');
  const [qQty, setQQty] = useState('1');
  const [qUnitPrice, setQUnitPrice] = useState('');
  const [qNote, setQNote] = useState('');

  const toggleCustomerAccordion = (customerName: string) => {
    setCollapsedCustomers((prev) => {
      const next = new Set(prev);
      if (next.has(customerName)) next.delete(customerName);
      else next.add(customerName);
      return next;
    });
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(1, Number(qQty) || 1);
    const price = Number(qUnitPrice);
    if (!qCustomer.trim() || !qItem.trim() || !Number.isFinite(price) || price <= 0) return;
    onQuickAdd({
      customerName: qCustomer.trim(),
      itemName: qItem.trim(),
      quantity: qty,
      unitPrice: price,
      note: qNote.trim(),
      date: getTodayISO(),
    });
    setQCustomer('');
    setQItem('');
    setQQty('1');
    setQUnitPrice('');
    setQNote('');
  };

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return credits
      .filter((c) => {
        if (statusFilter === 'active') return c.status !== 'paid';
        if (statusFilter === 'all') return true;
        return c.status === statusFilter;
      })
      .filter((c) => {
        if (!q) return true;
        return (
          c.customerName.toLowerCase().includes(q) ||
          c.itemName.toLowerCase().includes(q) ||
          c.note.toLowerCase().includes(q) ||
          (c.phoneOrTag ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.status === 'paid' && b.status !== 'paid') return 1;
        if (a.status !== 'paid' && b.status === 'paid') return -1;
        return b.date.localeCompare(a.date);
      });
  }, [credits, statusFilter, query]);

  const filteredCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return customerSummaries.filter((cs) => {
      if (statusFilter === 'active' && cs.unpaidCount === 0) return false;
      if (statusFilter === 'paid' && cs.items.every((i) => i.status !== 'paid')) return false;
      if (!q) return true;
      return (
        cs.customerName.toLowerCase().includes(q) ||
        (cs.phoneOrTag ?? '').toLowerCase().includes(q) ||
        cs.items.some(
          (i) => i.itemName.toLowerCase().includes(q) || i.note.toLowerCase().includes(q),
        )
      );
    });
  }, [customerSummaries, statusFilter, query]);

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">ยอดค้างจ่ายรวม</p>
          <p className="text-2xl font-semibold text-[#DC2626] tabular-nums mt-1">
            <AnimatedNumber value={totalUnpaidCredit} prefix="฿" />
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">รายการที่ยังไม่ชำระครบ</p>
          <p className="text-2xl font-semibold text-[#0F172A] tabular-nums mt-1">
            {unpaidCreditCount} รายการ
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">จำนวนลูกค้าที่ค้างจ่าย</p>
          <p className="text-2xl font-semibold text-[#0F172A] tabular-nums mt-1">
            {uniqueDebtorsCount} คน
          </p>
        </Card>
      </section>

      {(onOpenPhotoCreditScan || onOpenNoteStudio) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5">
          <p className="text-xs text-[#475569]">
            ถ่ายรูปสมุดจดหนี้เพื่อบันทึกอัตโนมัติ (ฟรีด้วย Google Colab) หรือสร้างใบสรุป PDF สีพาสเทลส่งลูกค้า
          </p>
          <div className="flex flex-wrap gap-2">
            {onOpenPhotoCreditScan && (
              <Button variant="primary" size="sm" onClick={onOpenPhotoCreditScan}>
                <Camera className="w-3.5 h-3.5" />
                ถ่ายรูปบันทึกเซ็นของ
              </Button>
            )}
            {onOpenNoteStudio && (
              <Button variant="emerald" size="sm" onClick={() => onOpenNoteStudio('unpaid')}>
                <FileText className="w-3.5 h-3.5" />
                สร้างไฟล์ PDF สีพาสเทล
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Inline Quick Add Credit Strip */}
      <Card padding="sm">
        <form onSubmit={handleQuickSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={qCustomer}
            onChange={(e) => setQCustomer(e.target.value)}
            placeholder="ชื่อลูกค้า"
            className="md:col-span-2 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
            required
          />
          <input
            type="text"
            value={qItem}
            onChange={(e) => setQItem(e.target.value)}
            placeholder="ของที่เซ็นไว้"
            className="md:col-span-3 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
            required
          />
          <input
            type="number"
            min="1"
            value={qQty}
            onChange={(e) => setQQty(e.target.value)}
            aria-label="จำนวน"
            className="md:col-span-1 h-9 px-2 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
          />
          <input
            type="number"
            min="0.01"
            step="any"
            value={qUnitPrice}
            onChange={(e) => setQUnitPrice(e.target.value)}
            placeholder="ราคา/หน่วย"
            className="md:col-span-2 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
            required
          />
          <input
            type="text"
            value={qNote}
            onChange={(e) => setQNote(e.target.value)}
            placeholder="โน๊ตว่ายังไม่จ่ายอะไร..."
            className="md:col-span-2 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
          />
          <Button variant="amber" size="md" type="submit" className="md:col-span-2">
            <Plus className="w-4 h-4" />
            บันทึกเซ็นของ
          </Button>
        </form>
      </Card>

      {/* Toolbar & List */}
      <Card padding="none" className="overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
              {(
                [
                  ['items', 'รายการรายชิ้น (พร้อมโน๊ต)'],
                  ['customers', 'สรุปรายลูกค้า'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={[
                    'px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors',
                    viewMode === mode
                      ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                      : 'text-[#64748B] hover:text-[#0F172A]',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoIncome}
                onChange={(e) => setAutoIncome(e.target.checked)}
                className="w-4 h-4 accent-[#059669] rounded"
              />
              ลงบัญชีรายรับอัตโนมัติเมื่อรับชำระ
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาชื่อลูกค้า รายการสินค้า หรือคำในโน๊ต..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-sm"
              />
            </div>

            <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0] overflow-x-auto">
              {(
                [
                  ['active', 'ค้างจ่าย'],
                  ['partial', 'จ่ายบางส่วน'],
                  ['paid', 'ชำระแล้ว'],
                  ['all', 'ทั้งหมด'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={[
                    'px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap transition-colors',
                    statusFilter === val
                      ? 'bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                      : 'text-[#64748B] hover:text-[#0F172A]',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {viewMode === 'items' ? (
          filteredItems.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-2.5">
              <p className="text-sm font-medium text-[#334155]">
                {credits.length === 0
                  ? 'ยังไม่มีรายการเซ็นของในสมุด'
                  : 'ไม่พบรายการเซ็นของตามตัวกรอง'}
              </p>
              <p className="text-xs text-[#64748B]">
                จดได้ว่าใครเซ็นของชิ้นไหน พร้อมโน๊ตติดตามการจ่ายเงินแบบรายชิ้น
              </p>
              <div className="flex justify-center gap-2 pt-1">
                {credits.length > 0 && statusFilter !== 'all' && (
                  <Button variant="secondary" size="sm" onClick={() => setStatusFilter('all')}>
                    ดูทั้งหมด
                  </Button>
                )}
                <Button variant="primary" size="sm" onClick={onOpenNew}>
                  <Plus className="w-3.5 h-3.5" />
                  ลงบิลละเอียด
                </Button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {filteredItems.map((entry) => {
                const remain = Math.max(0, entry.totalAmount - entry.paidAmount);
                const pct =
                  entry.totalAmount > 0
                    ? Math.round((entry.paidAmount / entry.totalAmount) * 100)
                    : 0;
                const isPaid = entry.status === 'paid';
                const isEditingNote = editingNoteId === entry.id;

                return (
                  <div key={entry.id} className="p-4 sm:p-5 space-y-3 hover:bg-[#F8FAFC]/60 transition-colors">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[#0F172A]">
                            {entry.customerName}
                          </h3>
                          <StatusBadge
                            tone={isPaid ? 'emerald' : entry.status === 'partial' ? 'blue' : 'amber'}
                          >
                            {isPaid ? 'ชำระครบแล้ว' : entry.status === 'partial' ? 'จ่ายบางส่วน' : 'ค้างจ่าย'}
                          </StatusBadge>
                        </div>
                        <p className="text-sm text-[#334155]">
                          {entry.itemName}{' '}
                          <span className="text-xs text-[#64748B] tabular-nums">
                            ({entry.quantity} × {formatBaht(entry.unitPrice)})
                          </span>
                        </p>
                        <p className="text-xs text-[#64748B]">
                          จดเมื่อ {formatThaiDate(entry.date)}
                          {entry.phoneOrTag ? ` · ${entry.phoneOrTag}` : ''}
                          {entry.dueDate && !isPaid ? ` · นัดชำระ ${formatThaiDate(entry.dueDate)}` : ''}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-[11px] text-[#64748B]">
                          {isPaid ? 'ยอดชำระแล้ว' : 'คงเหลือค้างจ่าย'}
                        </p>
                        <p
                          className={[
                            'text-lg font-semibold tabular-nums',
                            isPaid ? 'text-[#059669]' : 'text-[#DC2626]',
                          ].join(' ')}
                        >
                          {isPaid ? formatBaht(entry.totalAmount) : formatBaht(remain)}
                        </p>
                        {entry.paidAmount > 0 && !isPaid && (
                          <p className="text-[11px] text-[#475569] tabular-nums">
                            ชำระแล้ว {formatBaht(entry.paidAmount)} / {formatBaht(entry.totalAmount)} ({pct}%)
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Per-Item Unpaid Note */}
                    <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2">
                      {isEditingNote ? (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            placeholder="ระบุโน๊ต เช่น ยังไม่จ่ายค่าอะไร หรือนัดจ่ายวันไหน..."
                            className="w-full rounded-md bg-white border border-[#2563EB] px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none"
                            autoFocus
                          />
                          <div className="flex justify-end gap-2">
                            <Button variant="secondary" size="sm" onClick={() => setEditingNoteId(null)}>
                              ยกเลิก
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                onUpdateNote(entry.id, draftNote);
                                setEditingNoteId(null);
                              }}
                            >
                              บันทึกโน๊ต
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-xs text-[#78350F] leading-relaxed flex-1">
                            <span className="font-semibold">โน๊ต: </span>
                            {entry.note || 'ยังไม่มีรายละเอียดโน๊ต'}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(entry.id);
                              setDraftNote(entry.note);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#92400E] hover:text-[#451A03] cursor-pointer shrink-0"
                          >
                            <FilePenLine className="w-3.5 h-3.5" />
                            แก้โน๊ต
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(entry)}
                          className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                        >
                          แก้ไขบิล
                        </button>
                        {onOpenNoteStudio && (
                          <button
                            type="button"
                            onClick={() => onOpenNoteStudio(entry.customerName)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                          >
                            <FileText className="w-3 h-3" />
                            ใบสรุป PDF
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(entry.id)}
                          aria-label={`ลบรายการของ ${entry.customerName}`}
                          className="p-1 rounded text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {!isPaid && (
                        <div className="flex items-center gap-2">
                          <Button variant="secondary" size="sm" onClick={() => onOpenPartialPay(entry)}>
                            <Coins className="w-3.5 h-3.5" />
                            จ่ายบางส่วน
                          </Button>
                          <Button variant="emerald" size="sm" onClick={() => onSettleFull(entry.id, autoIncome)}>
                            <Check className="w-3.5 h-3.5" />
                            รับชำระครบ
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : filteredCustomers.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-[#64748B]">
            ไม่พบรายชื่อลูกค้าในหมวดนี้
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {filteredCustomers.map((cs) => {
              const isOpen = !collapsedCustomers.has(cs.customerName);
              return (
                <div key={cs.customerName} className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleCustomerAccordion(cs.customerName)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] font-semibold text-sm flex items-center justify-center shrink-0">
                        {cs.customerName.slice(0, 1)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          {cs.customerName}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {cs.unpaidCount > 0 ? `ค้างจ่าย ${cs.unpaidCount} รายการ` : 'ชำระครบทุกรายการ'}
                          {cs.phoneOrTag ? ` · ${cs.phoneOrTag}` : ''}
                        </p>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#64748B] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#64748B] shrink-0" />
                      )}
                    </button>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="text-[11px] text-[#64748B]">ยอดรวมค้าง</p>
                        <p
                          className={[
                            'text-base font-semibold tabular-nums',
                            cs.totalOwed > 0 ? 'text-[#DC2626]' : 'text-[#059669]',
                          ].join(' ')}
                        >
                          {formatBaht(cs.totalOwed)}
                        </p>
                      </div>
                      {onOpenNoteStudio && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onOpenNoteStudio(cs.customerName)}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          ใบแจ้งยอด PDF
                        </Button>
                      )}
                      {cs.unpaidCount > 0 && (
                        <Button
                          variant="emerald"
                          size="sm"
                          onClick={() => onSettleCustomerAll(cs.customerName, autoIncome)}
                        >
                          เคลียร์ทั้งหมด
                        </Button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="rounded-lg border border-[#E2E8F0] divide-y divide-[#F1F5F9] overflow-hidden">
                      {cs.items.map((item) => {
                        const remain = Math.max(0, item.totalAmount - item.paidAmount);
                        return (
                          <div
                            key={item.id}
                            className="px-3.5 py-2.5 bg-[#F8FAFC]/60 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-[#0F172A]">
                                {item.itemName}{' '}
                                <span className="text-[#64748B] font-normal">
                                  ({formatThaiDate(item.date)})
                                </span>
                              </p>
                              {item.note && <p className="text-xs text-[#92400E] mt-0.5">{item.note}</p>}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={[
                                  'text-xs font-semibold tabular-nums',
                                  item.status === 'paid' ? 'text-[#059669]' : 'text-[#DC2626]',
                                ].join(' ')}
                              >
                                {item.status === 'paid' ? 'ชำระแล้ว' : formatBaht(remain)}
                              </span>
                              {item.status !== 'paid' && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => onSettleFull(item.id, autoIncome)}
                                >
                                  รับชำระ
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
