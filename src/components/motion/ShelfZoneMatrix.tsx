import React from 'react';
import { motion } from 'framer-motion';
import { Boxes } from 'lucide-react';
import type { ZoneSummary } from '../../types/shop';
import { StatusBadge } from '../ui/StatusBadge';

interface ShelfZoneMatrixProps {
  totalItems: number;
  onShelfCount: number;
  completionPct: number;
  zones: ZoneSummary[];
  onSelectZone?: (zone: string) => void;
  activeZone?: string;
}

export const ShelfZoneMatrix: React.FC<ShelfZoneMatrixProps> = ({
  totalItems,
  onShelfCount,
  completionPct,
  zones,
  onSelectZone,
  activeZone,
}) => {
  if (totalItems === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-6 text-center">
        <Boxes className="w-7 h-7 text-[#94A3B8] mx-auto mb-2" strokeWidth={1.75} />
        <p className="text-sm font-medium text-[#334155]">ยังไม่มีข้อมูลสินค้าและโซนวางขาย</p>
        <p className="text-xs text-[#64748B] mt-1">
          เพิ่มสินค้าจริงด้านบนเพื่อดูความคืบหน้าการเติมของแยกตามแต่ละโซนหน้าร้าน
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">ความพร้อมสินค้าแยกตามโซนหน้าร้าน</h2>
          <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
            วางหน้าร้านแล้ว {onShelfCount} จากทั้งหมด {totalItems} รายการ
          </p>
        </div>
        <span className="text-lg font-semibold text-[#0F172A] tabular-nums">{completionPct}%</span>
      </div>

      {/* Overall Readiness Track */}
      <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
        <motion.div
          className="h-full rounded-full bg-[#059669]"
          initial={{ width: 0 }}
          animate={{ width: `${completionPct}%` }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      {/* Per-Zone Animated Bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        {zones.map((z, idx) => {
          const isSelected = activeZone === z.zone;
          return (
            <button
              key={z.zone}
              type="button"
              onClick={() => onSelectZone?.(isSelected ? 'all' : z.zone)}
              className={[
                'text-left rounded-lg border px-3.5 py-2.5 space-y-2 cursor-pointer transition-colors',
                isSelected
                  ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9]/70',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#0F172A] truncate">{z.zone}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {z.urgent > 0 && <StatusBadge tone="rose" dot={false}>ด่วน {z.urgent}</StatusBadge>}
                  <span className="text-xs text-[#475569] tabular-nums font-medium">
                    {z.onShelf}/{z.total}
                  </span>
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                <motion.div
                  className={z.pct === 100 ? 'h-full bg-[#059669] rounded-full' : z.urgent > 0 ? 'h-full bg-[#DC2626] rounded-full' : 'h-full bg-[#D97706] rounded-full'}
                  initial={{ width: 0 }}
                  animate={{ width: `${z.pct}%` }}
                  transition={{ duration: 0.35, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
