import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import type { DailyChartPoint } from '../../types/shop';
import { formatBaht } from '../../utils/format';
import { Button } from '../ui/Button';

interface CashflowMotionChartProps {
  data7: DailyChartPoint[];
  data30: DailyChartPoint[];
  onQuickAddIncome?: () => void;
}

export const CashflowMotionChart: React.FC<CashflowMotionChartProps> = ({
  data7,
  data30,
  onQuickAddIncome,
}) => {
  const [range, setRange] = useState<7 | 30>(7);
  const data = range === 7 ? data7 : data30;
  const [activeIndex, setActiveIndex] = useState<number>(data.length - 1);

  const safeIndex = Math.min(activeIndex, Math.max(0, data.length - 1));
  const hasAnyValue = useMemo(
    () => data.some((d) => d.income > 0 || d.expense > 0),
    [data],
  );

  const chart = useMemo(() => {
    const W = 720;
    const H = 240;
    const padLeft = 50;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 34;
    const plotW = W - padLeft - padRight;
    const plotH = H - padTop - padBottom;
    const maxVal = Math.max(
      1000,
      ...data.flatMap((d) => [d.income, d.expense, Math.max(0, d.net)]),
    );
    const roundedMax = Math.ceil(maxVal / 500) * 500;
    const slotW = plotW / Math.max(1, data.length);
    const barW = range === 7 ? Math.min(20, slotW * 0.24) : Math.max(3, Math.min(7, slotW * 0.34));
    const baseY = padTop + plotH;

    const points = data.map((d, i) => {
      const cx = padLeft + slotW * i + slotW / 2;
      const incomeH = (d.income / roundedMax) * plotH;
      const expenseH = (d.expense / roundedMax) * plotH;
      const netClamped = Math.max(0, d.net);
      const netY = baseY - (netClamped / roundedMax) * plotH;
      return {
        ...d,
        cx,
        incomeH,
        expenseH,
        incomeY: baseY - incomeH,
        expenseY: baseY - expenseH,
        netY,
      };
    });

    const netLinePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.netY.toFixed(1)}`)
      .join(' ');
    const areaPath =
      points.length > 0
        ? `${netLinePath} L ${points[points.length - 1].cx.toFixed(1)} ${baseY} L ${points[0].cx.toFixed(1)} ${baseY} Z`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      val: roundedMax * t,
      y: baseY - plotH * t,
    }));

    return { W, H, padLeft, padRight, padTop, plotH, baseY, slotW, barW, points, netLinePath, areaPath, yTicks };
  }, [data, range]);

  const active = chart.points[safeIndex];
  const labelStride = range === 30 ? 5 : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#475569] font-medium">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[#10B981]" />
            รายรับ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[#F43F5E]" />
            รายจ่าย
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-[#2563EB] rounded-full" />
            กระแสเงินสดสุทธิ
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
            {([7, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => {
                  setRange(days);
                  setActiveIndex(days - 1);
                }}
                className={[
                  'relative px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors',
                  range === days ? 'text-[#0F172A]' : 'text-[#64748B] hover:text-[#0F172A]',
                ].join(' ')}
              >
                {range === days && (
                  <motion.span
                    layoutId="chart-range-pill"
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 bg-white rounded-md shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                  />
                )}
                <span className="relative z-10">{days} วัน</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Day Metrics Readout */}
      {hasAnyValue && active && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums border-b border-[#F1F5F9] pb-2.5">
          <span className="font-semibold text-[#0F172A]">{active.thaiDate}</span>
          <span className="text-[#059669] font-medium">รายรับ {formatBaht(active.income)}</span>
          <span className="text-[#DC2626] font-medium">รายจ่าย {formatBaht(active.expense)}</span>
          <span className="text-[#2563EB] font-semibold">สุทธิ {formatBaht(active.net, true)}</span>
        </div>
      )}

      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chart.W} ${chart.H}`}
          className="w-full min-w-[480px] h-auto select-none"
          role="img"
          aria-label={`กราฟกระแสเงินสดย้อนหลัง ${range} วัน`}
        >
          <defs>
            <linearGradient id="netCashArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
            </linearGradient>
          </defs>

          {chart.yTicks.map((t) => (
            <g key={t.val}>
              <line
                x1={chart.padLeft}
                y1={t.y}
                x2={chart.W - chart.padRight}
                y2={t.y}
                stroke={t.val === 0 ? '#CBD5E1' : '#F1F5F9'}
                strokeWidth="1"
              />
              <text
                x={chart.padLeft - 8}
                y={t.y + 4}
                textAnchor="end"
                fill="#64748B"
                fontSize="11"
                fontWeight="500"
              >
                {t.val === 0 ? '0' : t.val >= 1000 ? `${(t.val / 1000).toFixed(t.val % 1000 === 0 ? 0 : 1)}k` : t.val}
              </text>
            </g>
          ))}

          {hasAnyValue && active && (
            <line
              x1={active.cx}
              y1={chart.padTop}
              x2={active.cx}
              y2={chart.baseY}
              stroke="#CBD5E1"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {hasAnyValue && (
            <motion.path
              d={chart.areaPath}
              fill="url(#netCashArea)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35 }}
            />
          )}

          {hasAnyValue &&
            chart.points.map((p, i) => {
              const isSelected = i === safeIndex;
              return (
                <g
                  key={p.date}
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => setActiveIndex(i)}
                  className="cursor-pointer"
                >
                  <rect
                    x={p.cx - chart.slotW / 2}
                    y={chart.padTop}
                    width={chart.slotW}
                    height={chart.plotH + 28}
                    fill="transparent"
                  />
                  {p.income > 0 && (
                    <motion.rect
                      x={p.cx - chart.barW - 1}
                      width={chart.barW}
                      rx={Math.min(4, chart.barW / 2)}
                      fill={isSelected ? '#059669' : '#10B981'}
                      opacity={isSelected ? 1 : 0.85}
                      initial={{ y: chart.baseY, height: 0 }}
                      animate={{ y: Math.min(chart.baseY - 2, p.incomeY), height: Math.max(2, p.incomeH) }}
                      transition={{ duration: 0.32, delay: Math.min(i * 0.012, 0.2), ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                  {p.expense > 0 && (
                    <motion.rect
                      x={p.cx + 1}
                      width={chart.barW}
                      rx={Math.min(4, chart.barW / 2)}
                      fill={isSelected ? '#DC2626' : '#F43F5E'}
                      opacity={isSelected ? 1 : 0.85}
                      initial={{ y: chart.baseY, height: 0 }}
                      animate={{ y: Math.min(chart.baseY - 2, p.expenseY), height: Math.max(2, p.expenseH) }}
                      transition={{ duration: 0.32, delay: Math.min(i * 0.012 + 0.02, 0.22), ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                </g>
              );
            })}

          {chart.points.map((p, i) => {
            const showLabel = i % labelStride === 0 || i === chart.points.length - 1;
            if (!showLabel) return null;
            return (
              <text
                key={`lbl-${p.date}`}
                x={p.cx}
                y={chart.baseY + 20}
                textAnchor="middle"
                fill={hasAnyValue && i === safeIndex ? '#0F172A' : '#64748B'}
                fontSize="11"
                fontWeight={hasAnyValue && i === safeIndex ? '600' : '500'}
              >
                {p.shortLabel}
              </text>
            );
          })}

          {hasAnyValue && (
            <>
              <motion.path
                d={chart.netLinePath}
                fill="none"
                stroke="#2563EB"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              />
              {active && (
                <circle
                  cx={active.cx}
                  cy={active.netY}
                  r="4.5"
                  fill="#FFFFFF"
                  stroke="#2563EB"
                  strokeWidth="2.5"
                />
              )}
            </>
          )}
        </svg>

        {!hasAnyValue && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/75 backdrop-blur-[1px] px-4 text-center pb-6">
            <p className="text-sm font-medium text-[#334155]">
              ยังไม่มีข้อมูลรายรับ-รายจ่ายในช่วง {range} วันนี้
            </p>
            <p className="text-xs text-[#64748B] mt-1 mb-3">
              เมื่อเริ่มบันทึกรายการจริง กราฟกระแสเงินสดจะอัปเดตให้โดยอัตโนมัติ
            </p>
            {onQuickAddIncome && (
              <Button variant="primary" size="sm" onClick={onQuickAddIncome}>
                <Plus className="w-3.5 h-3.5" />
                บันทึกรายการแรก
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
