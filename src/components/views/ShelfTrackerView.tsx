import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  SHELF_CATEGORIES,
  SHELF_ZONES,
  type ShelfItem,
  type ShelfPriority,
  type ZoneSummary,
} from '../../types/shop';
import { formatThaiDate, getTodayISO } from '../../utils/format';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { ShelfZoneMatrix } from '../motion/ShelfZoneMatrix';

interface ShelfTrackerViewProps {
  items: ShelfItem[];
  zones: ZoneSummary[];
  completionPct: number;
  onQuickAdd: (payload: Omit<ShelfItem, 'id' | 'status' | 'placedAt'>) => void;
  onOpenNew: () => void;
  onEdit: (item: ShelfItem) => void;
  onToggleStatus: (id: string) => void;
  onDelete: (id: string) => void;
}

export const ShelfTrackerView: React.FC<ShelfTrackerViewProps> = ({
  items,
  zones,
  completionPct,
  onQuickAdd,
  onOpenNew,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  const [statusFilter, setStatusFilter] = useState<'backstock' | 'on_shelf' | 'all'>('backstock');
  const [zoneFilter, setZoneFilter] = useState<string>('all');
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [query, setQuery] = useState('');

  // Inline quick add
  const [qName, setQName] = useState('');
  const [qQty, setQQty] = useState('1');
  const [qUnit, setQUnit] = useState('แพ็ค');
  const [qZone, setQZone] = useState<string>(SHELF_ZONES[0]);
  const [qPriority, setQPriority] = useState<ShelfPriority>('normal');

  const backstockCount = useMemo(
    () => items.filter((s) => s.status === 'backstock').length,
    [items],
  );
  const urgentCount = useMemo(
    () => items.filter((s) => s.status === 'backstock' && s.priority === 'urgent').length,
    [items],
  );
  const onShelfCount = items.length - backstockCount;

  const zonesInUse = useMemo(
    () => Array.from(new Set([...SHELF_ZONES, ...items.map((i) => i.shelfZone)])),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((s) => (statusFilter === 'all' ? true : s.status === statusFilter))
      .filter((s) => (zoneFilter === 'all' ? true : s.shelfZone === zoneFilter))
      .filter((s) => (urgentOnly ? s.priority === 'urgent' : true))
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.shelfZone.toLowerCase().includes(q) ||
          (s.note ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'backstock' ? -1 : 1;
        if (a.priority !== b.priority) return a.priority === 'urgent' ? -1 : 1;
        return b.addedDate.localeCompare(a.addedDate);
      });
  }, [items, statusFilter, zoneFilter, urgentOnly, query]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qName.trim()) return;
    onQuickAdd({
      name: qName.trim(),
      category: SHELF_CATEGORIES[0],
      quantity: Math.max(1, Number(qQty) || 1),
      unit: qUnit.trim() || 'ชิ้น',
      shelfZone: qZone,
      priority: qPriority,
      addedDate: getTodayISO(),
    });
    setQName('');
    setQQty('1');
    setQPriority('normal');
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">รอเอาออกไปวาง</p>
          <p className="text-2xl font-semibold text-[#D97706] tabular-nums mt-1">
            <AnimatedNumber value={backstockCount} suffix=" รายการ" />
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">รายการเร่งด่วน</p>
          <p className="text-2xl font-semibold text-[#DC2626] tabular-nums mt-1">
            <AnimatedNumber value={urgentCount} suffix=" รายการ" />
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">วางหน้าร้านแล้ว</p>
          <p className="text-2xl font-semibold text-[#059669] tabular-nums mt-1">
            <AnimatedNumber value={onShelfCount} suffix=" รายการ" />
          </p>
        </Card>
        <Card padding="md">
          <p className="text-xs font-medium text-[#64748B]">ความพร้อมหน้าร้าน</p>
          <p className="text-2xl font-semibold text-[#0F172A] tabular-nums mt-1">
            {items.length === 0 ? '-' : `${completionPct}%`}
          </p>
        </Card>
      </section>

      {/* Inline Quick Add */}
      <Card padding="sm">
        <form onSubmit={handleQuickSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={qName}
            onChange={(e) => setQName(e.target.value)}
            placeholder="ชื่อสินค้าที่ยังอยู่หลังร้าน"
            className="md:col-span-3 h-9 px-3 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
            required
          />
          <input
            type="number"
            min="1"
            value={qQty}
            onChange={(e) => setQQty(e.target.value)}
            aria-label="จำนวน"
            className="md:col-span-1 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm tabular-nums focus:border-[#2563EB] focus:outline-none"
          />
          <input
            type="text"
            value={qUnit}
            onChange={(e) => setQUnit(e.target.value)}
            placeholder="หน่วย"
            className="md:col-span-1 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm focus:border-[#2563EB] focus:outline-none"
          />
          <select
            value={qZone}
            onChange={(e) => setQZone(e.target.value)}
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
            value={qPriority}
            onChange={(e) => setQPriority(e.target.value as ShelfPriority)}
            aria-label="ความเร่งด่วน"
            className="md:col-span-2 h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-sm bg-white focus:border-[#2563EB] focus:outline-none"
          >
            <option value="normal">ปกติ</option>
            <option value="urgent">ด่วน รีบวาง</option>
          </select>
          <Button variant="primary" size="md" type="submit" className="md:col-span-2">
            <Plus className="w-4 h-4" />
            เพิ่มรายการ
          </Button>
        </form>
      </Card>

      {/* Animated Zone Readiness Matrix */}
      <ShelfZoneMatrix
        totalItems={items.length}
        onShelfCount={onShelfCount}
        completionPct={completionPct}
        zones={zones}
        activeZone={zoneFilter}
        onSelectZone={(z) => setZoneFilter(z)}
      />

      {/* Filter Toolbar + Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
              {(
                [
                  ['backstock', `ยังไม่วาง (${backstockCount})`],
                  ['on_shelf', `วางแล้ว (${onShelfCount})`],
                  ['all', `ทั้งหมด (${items.length})`],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={[
                    'px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors tabular-nums',
                    statusFilter === val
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
                checked={urgentOnly}
                onChange={(e) => setUrgentOnly(e.target.checked)}
                className="w-4 h-4 accent-[#DC2626] rounded"
              />
              แสดงเฉพาะรายการด่วน
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาชื่อสินค้า โซนวาง หรือหมายเหตุ..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:border-[#2563EB] focus:outline-none text-sm"
              />
            </div>
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              aria-label="กรองตามโซนวาง"
              className="h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-sm text-[#334155] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="all">ทุกโซนชั้นวาง</option>
              {zonesInUse.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-2.5">
            <p className="text-sm font-medium text-[#334155]">
              {items.length === 0
                ? 'ยังไม่มีรายการสินค้าหลังร้าน'
                : 'ไม่พบรายการสินค้าตามเงื่อนไขที่เลือก'}
            </p>
            <div className="flex justify-center gap-2 pt-1">
              {items.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setStatusFilter('all');
                    setZoneFilter('all');
                    setUrgentOnly(false);
                    setQuery('');
                  }}
                >
                  แสดงทั้งหมด
                </Button>
              )}
              <Button variant="primary" size="sm" onClick={onOpenNew}>
                <Plus className="w-3.5 h-3.5" />
                เพิ่มสินค้าละเอียด
              </Button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {filtered.map((item) => {
              const onShelf = item.status === 'on_shelf';
              return (
                <div
                  key={item.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#0F172A]">{item.name}</span>
                      {item.priority === 'urgent' && !onShelf && (
                        <StatusBadge tone="rose">ด่วน รีบวาง</StatusBadge>
                      )}
                      <StatusBadge tone={onShelf ? 'emerald' : 'amber'}>
                        {onShelf ? 'วางหน้าร้านแล้ว' : 'ยังไม่เอาออกไปวาง'}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-[#475569] tabular-nums">
                      จำนวน {item.quantity} {item.unit} · {item.shelfZone} · {item.category}
                    </p>
                    {item.note && <p className="text-xs text-[#64748B]">{item.note}</p>}
                    <p className="text-[11px] text-[#64748B]">
                      เพิ่มเมื่อ {formatThaiDate(item.addedDate)}
                      {onShelf && item.placedAt ? ` · นำไปวางเมื่อ ${formatThaiDate(item.placedAt)}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEdit(item)}
                      aria-label={`แก้ไข ${item.name}`}
                      className="p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`ลบ ${item.name}`}
                      className="p-1.5 rounded-md text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    {onShelf ? (
                      <Button variant="secondary" size="sm" onClick={() => onToggleStatus(item.id)}>
                        <RotateCcw className="w-3.5 h-3.5" />
                        ย้ายกลับหลังร้าน
                      </Button>
                    ) : (
                      <Button variant="emerald" size="sm" onClick={() => onToggleStatus(item.id)}>
                        วางหน้าร้านแล้ว
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
