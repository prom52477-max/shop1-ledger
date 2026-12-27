import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Bot,
  Boxes,
  Camera,
  Clock,
  FileText,
  MapPin,
  Plus,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  CatalogProduct,
  CreditEntry,
  ShelfItem,
  Transaction,
  TransactionType,
} from '../../types/shop';
import { COLAB_NOTEBOOK_URL } from '../../utils/aiVision';
import { formatBaht, getTodayISO } from '../../utils/format';
import type { GlassRect } from '../webgl/liquidLayouts';
import {
  CountUpNumber,
  DonutSvg,
  DottedThailandMapSvg,
  ProductSvgArt,
  SparklineSvg,
} from './LiquidCharts';

export interface AiActivityItem {
  time: string;
  agent: string;
  tone: 'blue' | 'amber' | 'green';
  msg: string;
}

export interface LiquidSharedProps {
  layoutMode: 'webgl-desktop' | 'responsive-scroll';
  cardRects: readonly GlassRect[];
  visible: boolean;
  rangeDays: 7 | 30 | 90;
  dataMode: 'demo' | 'real';
  dailyGoal: number;
  transactions: Transaction[];
  credits: CreditEntry[];
  shelfItems: ShelfItem[];
  catalog: CatalogProduct[];
  aiLogs: AiActivityItem[];
  aiStatusLabel: string;
  onOpenModal: (
    target:
      | 'credits'
      | 'shelf'
      | 'ledger'
      | 'scanner'
      | 'scanner_credit'
      | 'scanner_catalog'
      | 'pdf_studio'
      | 'settings',
  ) => void;
  onNewTransaction: (type?: TransactionType) => void;
  onNewCredit: () => void;
  onNewShelf: () => void;
}

const DEMO_PRODUCTS: Array<{
  id: string;
  name: string;
  sellingPrice: number;
  stock: number;
  unit: string;
  status: 'พอ' | 'สั่งเพิ่ม';
  sales: number;
  rating: number;
  art: 'bag' | 'bottle' | 'cup' | 'drip';
}> = [
  { id: 'd1', name: 'เมล็ดกาแฟ ดอยดาว คั่วกลาง 250g', sellingPrice: 280, stock: 6, unit: 'ถุง', status: 'สั่งเพิ่ม', sales: 412, rating: 4.9, art: 'bag' },
  { id: 'd2', name: 'Cold Brew สูตรเข้ม 250ml', sellingPrice: 95, stock: 42, unit: 'ขวด', status: 'พอ', sales: 628, rating: 4.8, art: 'bottle' },
  { id: 'd3', name: 'ไอซ์ลาเต้ ดอยดาว ซิกเนเจอร์', sellingPrice: 75, stock: 120, unit: 'แก้ว', status: 'พอ', sales: 984, rating: 4.9, art: 'cup' },
  { id: 'd4', name: 'ชุดดริปกาแฟ Ceramic V60', sellingPrice: 690, stock: 9, unit: 'ชุด', status: 'สั่งเพิ่ม', sales: 146, rating: 4.7, art: 'drip' },
];

const DEMO_ORDERS = [
  { id: '#DD-4821', customer: 'คุณพิมลวรรณ', channel: 'GrabFood', total: 385, status: 'กำลังจัดส่ง' },
  { id: '#DD-4820', customer: 'คุณธีรพงศ์', channel: 'หน้าร้าน', total: 560, status: 'สำเร็จ' },
  { id: '#DD-4819', customer: 'ร้านบ้านไม้ เชียงใหม่', channel: 'LINE MAN', total: 570, status: 'สำเร็จ' },
  { id: '#DD-4818', customer: 'คุณณัฐิดา', channel: 'เว็บไซต์', total: 690, status: 'รอชง' },
  { id: '#DD-4817', customer: 'พี่สมชาย (เซ็นไว้)', channel: 'หน้าร้าน', total: 150, status: 'เซ็นบิล' },
];

const DEMO_B2B = [
  { id: 'INV-2026-114', company: 'บจก. ล้านนาเทค', due: '05 ม.ค. 70', amount: 18500, status: 'รอชำระ' },
  { id: 'INV-2026-113', company: 'โรงแรมนิมมานเฮ้าส์', due: '02 ม.ค. 70', amount: 34200, status: 'ชำระแล้ว' },
  { id: 'INV-2026-112', company: 'โคเวิร์กกิ้งสเปซ ดอยสเปซ', due: '28 ธ.ค. 69', amount: 12900, status: 'เกินกำหนด' },
  { id: 'INV-2026-111', company: 'คลินิกฟ้าใส เชียงใหม่', due: '10 ม.ค. 70', amount: 9800, status: 'ชำระแล้ว' },
];

const SERIES_COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#f43f5e', '#64748b'];

function getIsoDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getLastNDates(n: number): string[] {
  return Array.from({ length: n }, (_, i) => getIsoDaysAgo(n - 1 - i));
}

function shortDateLabel(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${Number(parts[2])}/${Number(parts[1])}`;
}

function guessProductArt(cat: string, name: string): 'bag' | 'bottle' | 'cup' | 'drip' {
  const txt = `${cat} ${name}`.toLowerCase();
  if (txt.includes('ดริป') || txt.includes('v60') || txt.includes('ชุด')) return 'drip';
  if (txt.includes('ขวด') || txt.includes('cold') || txt.includes('น้ำ') || txt.includes('เครื่องดื่ม')) return 'bottle';
  if (txt.includes('เมล็ด') || txt.includes('ถุง') || txt.includes('แพ็ค') || txt.includes('ของใช้')) return 'bag';
  return 'cup';
}

function useAnimatedMount(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 45);
    return () => window.clearTimeout(id);
  }, []);
  return ready;
}

function getCardProps(
  layoutMode: 'webgl-desktop' | 'responsive-scroll',
  visible: boolean,
  rect: GlassRect | undefined,
  extraFluidClass = '',
): { className: string; style?: React.CSSProperties } {
  if (layoutMode === 'webgl-desktop' && rect) {
    return {
      className: `lg-card ${visible ? '' : 'hidden-content'}`,
      style: {
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        borderRadius: rect.r,
      },
    };
  }
  return {
    className: `lg-card-fluid ${extraFluidClass}`,
  };
}

const Pill: React.FC<{ tone: 'green' | 'red' | 'amber' | 'blue' | 'slate'; children: React.ReactNode }> = ({
  tone,
  children,
}) => <span className={`lg-pill ${tone}`}>{children}</span>;

const AnimatedBar: React.FC<{ pct: number; color: string; ready: boolean }> = ({ pct, color, ready }) => (
  <div className="lg-bar-track">
    <div
      className="lg-bar-fill"
      style={{
        width: ready ? `${Math.max(0, Math.min(100, pct))}%` : '0%',
        background: color,
      }}
    />
  </div>
);

export const OverviewLiquidPage: React.FC<LiquidSharedProps> = React.memo(({
  layoutMode,
  cardRects,
  visible,
  rangeDays,
  dataMode,
  dailyGoal,
  transactions,
  credits,
  shelfItems,
  aiLogs,
  onOpenModal,
  onNewTransaction,
  onNewCredit,
  onNewShelf,
}) => {
  const ready = useAnimatedMount();
  const [hoverTip, setHoverTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const isReal = dataMode === 'real';
  const todayIso = getTodayISO();
  const f = rangeDays === 7 ? 0.25 : rangeDays === 90 ? 2.85 : 1;

  const realStats = useMemo(() => {
    const startIso = getIsoDaysAgo(rangeDays - 1);
    const inRange = transactions.filter((t) => t.date >= startIso && t.date <= todayIso);
    const income = inRange.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = inRange.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const todayIncome = transactions
      .filter((t) => t.type === 'income' && t.date === todayIso)
      .reduce((s, t) => s + t.amount, 0);

    const unpaidCredits = credits.filter((c) => c.status !== 'paid');
    const unpaidSum = unpaidCredits.reduce((s, c) => s + Math.max(0, c.totalAmount - c.paidAmount), 0);

    const backstock = shelfItems.filter((s) => s.status === 'backstock');
    const urgentBackstock = backstock.filter((s) => s.priority === 'urgent').length;

    const bucketCount = rangeDays === 7 ? 7 : rangeDays === 90 ? 15 : 14;
    const dates = getLastNDates(rangeDays === 90 ? 90 : bucketCount);
    const incByDate = new Map<string, number>();
    inRange
      .filter((t) => t.type === 'income')
      .forEach((t) => incByDate.set(t.date, (incByDate.get(t.date) ?? 0) + t.amount));

    let seriesPts: number[] = [];
    let seriesLabels: string[] = [];
    if (rangeDays === 90) {
      for (let b = 0; b < 15; b += 1) {
        const slice = dates.slice(b * 6, b * 6 + 6);
        seriesPts.push(slice.reduce((s, d) => s + (incByDate.get(d) ?? 0), 0));
        seriesLabels.push(shortDateLabel(slice[slice.length - 1] ?? todayIso));
      }
    } else {
      seriesPts = dates.map((d) => incByDate.get(d) ?? 0);
      seriesLabels = dates.map(shortDateLabel);
    }

    const last10Dates = getLastNDates(10);
    const sparkIncome = last10Dates.map((d) =>
      transactions
        .filter((t) => t.type === 'income' && t.date === d)
        .reduce((s, t) => s + t.amount, 0),
    );
    const sparkProfit = last10Dates.map((d) => {
      const i = transactions.filter((t) => t.type === 'income' && t.date === d).reduce((s, t) => s + t.amount, 0);
      const e = transactions.filter((t) => t.type === 'expense' && t.date === d).reduce((s, t) => s + t.amount, 0);
      return Math.max(0, i - e);
    });

    // Real category breakdown (income first; fallback to all)
    const catMap = new Map<string, number>();
    inRange
      .filter((t) => t.type === 'income')
      .forEach((t) => catMap.set(t.category, (catMap.get(t.category) ?? 0) + t.amount));
    const incomeCats = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1]);

    // Real hourly sales buckets (08:00..20:00 across 9 bars)
    const hourly = Array.from({ length: 9 }, () => 0);
    transactions
      .filter((t) => t.type === 'income')
      .forEach((t) => {
        const hh = Number((t.time || '00:00').split(':')[0]);
        const idx = Math.max(0, Math.min(8, Math.floor((hh - 6) / 2)));
        hourly[idx] += t.amount;
      });

    // Combined categories (for bottom-mid breakdown card)
    const allCatMap = new Map<string, { amount: number; type: TransactionType }>();
    inRange.forEach((t) => {
      const prev = allCatMap.get(t.category);
      allCatMap.set(t.category, { amount: (prev?.amount ?? 0) + t.amount, type: t.type });
    });
    const topCategories = Array.from(allCatMap.entries())
      .map(([name, info]) => ({ name, amount: info.amount, type: info.type }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const totalTodayActions =
      transactions.filter((t) => t.date === todayIso).length +
      credits.filter((c) => c.date === todayIso).length +
      shelfItems.filter((s) => s.addedDate === todayIso).length;

    return {
      income,
      expense,
      profit: income - expense,
      todayIncome,
      unpaidSum,
      unpaidCount: unpaidCredits.length,
      backstockCount: backstock.length,
      urgentBackstock,
      seriesPts,
      seriesLabels,
      sparkIncome,
      sparkProfit,
      incomeCats,
      hourly,
      topCategories,
      totalTodayActions,
    };
  }, [transactions, credits, shelfItems, rangeDays, todayIso]);

  const kpis = isReal
    ? [
        {
          label: `ยอดขายจริง (${rangeDays} วัน)`,
          val: realStats.income,
          pre: '฿',
          suf: '',
          delta: `วันนี้ ${formatBaht(realStats.todayIncome)}`,
          tone: 'green' as const,
          spark: realStats.sparkIncome,
          col: '#0ea5e9',
        },
        {
          label: 'ยอดค้างเซ็นของ',
          val: realStats.unpaidSum,
          pre: '฿',
          suf: '',
          delta: `${realStats.unpaidCount} รายการ`,
          tone: realStats.unpaidSum > 0 ? ('amber' as const) : ('green' as const),
          spark: realStats.unpaidSum > 0 ? [2, 3, 2, 4, 3, realStats.unpaidCount] : [0, 0, 0, 0, 0],
          col: '#f59e0b',
        },
        {
          label: 'ของรอวางขาย',
          val: realStats.backstockCount,
          pre: '',
          suf: ' ชิ้น',
          delta: realStats.urgentBackstock > 0 ? `ด่วน ${realStats.urgentBackstock}` : 'ปกติ',
          tone: realStats.urgentBackstock > 0 ? ('red' as const) : ('blue' as const),
          spark: realStats.backstockCount > 0 ? [1, 2, realStats.backstockCount] : [0, 0, 0, 0, 0],
          col: '#10b981',
        },
        {
          label: `กำไรสุทธิจริง (${rangeDays} วัน)`,
          val: realStats.profit,
          pre: '฿',
          suf: '',
          delta: realStats.income > 0 ? `${Math.round((realStats.profit / realStats.income) * 100)}%` : 'รอกรอกข้อมูล',
          tone: realStats.profit >= 0 ? ('green' as const) : ('red' as const),
          spark: realStats.sparkProfit,
          col: '#8b5cf6',
        },
      ]
    : [
        { label: `ยอดขาย (${rangeDays} วัน)`, val: Math.round(428600 * f), pre: '฿', suf: '', delta: '+14.2%', tone: 'green' as const, spark: [12, 16, 14, 19, 18, 24, 23, 29, 27, 33], col: '#0ea5e9' },
        { label: 'ลูกค้าใหม่', val: Math.round(312 * f), pre: '', suf: ' คน', delta: '+8.6%', tone: 'green' as const, spark: [8, 10, 9, 13, 12, 16, 15, 19, 21, 24], col: '#10b981' },
        { label: 'ออเดอร์ทั้งหมด', val: Math.round(2840 * f), pre: '', suf: ' บิล', delta: '+11.4%', tone: 'green' as const, spark: [40, 46, 44, 52, 55, 51, 63, 60, 71, 74], col: '#f59e0b' },
        { label: 'กำไรสุทธิ', val: Math.round(146200 * f), pre: '฿', suf: '', delta: '+18.1%', tone: 'green' as const, spark: [6, 8, 9, 7, 11, 13, 12, 16, 17, 21], col: '#8b5cf6' },
      ];

  const pts = isReal
    ? realStats.seriesPts
    : [11.2, 12.8, 10.9, 13.4, 14.1, 16.5, 15.2, 12.4, 13.8, 14.9, 15.6, 17.8, 16.1, 13.2, 14.6, 15.9, 18.2, 19.4, 17.1, 14.8, 16.2, 23.6, 18.9, 17.4, 16.8, 18.5, 19.9, 20.4, 18.7, 21.8];
  const cw = 696;
  const ch = 224;
  const pl = 48;
  const pr = 18;
  const pt = 30;
  const pb = 28;
  const iw = cw - pl - pr;
  const ih = ch - pt - pb;
  const rawMax = Math.max(...pts, 0);
  const maxV = rawMax > 0 ? rawMax * 1.18 : 100;
  const xy = pts.map((v, i) => [
    pl + (i / Math.max(1, pts.length - 1)) * iw,
    pt + ih - (v / maxV) * ih,
  ]);
  let peakIdx = 0;
  pts.forEach((v, i) => {
    if (v > pts[peakIdx]) peakIdx = i;
  });
  const lineD = xy.map((p, i) => (i === 0 ? `M${p[0].toFixed(1)} ${p[1].toFixed(1)}` : `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`)).join(' ');
  const areaD = `${lineD} L${xy[xy.length - 1][0].toFixed(1)} ${(pt + ih).toFixed(1)} L${xy[0][0].toFixed(1)} ${(pt + ih).toFixed(1)} Z`;
  const peakPt = xy[peakIdx];

  const targetPct = isReal
    ? dailyGoal > 0
      ? Math.min(100, Math.round((realStats.todayIncome / dailyGoal) * 100))
      : 0
    : 86;
  const hourly = isReal ? realStats.hourly : [28, 44, 72, 92, 68, 54, 80, 62, 36];
  const hourlyMax = Math.max(...hourly, 1);

  const realDonutSegs =
    realStats.incomeCats.length > 0
      ? realStats.incomeCats.slice(0, 4).map(([, amt], i) => ({
          val: amt,
          color: SERIES_COLORS[i % SERIES_COLORS.length],
        }))
      : [{ val: 1, color: 'rgba(148,163,184,0.28)' }];

  const c = (idx: number, extra = '') => getCardProps(layoutMode, visible, cardRects[idx], extra);

  const kpiCards = kpis.map((k, i) => (
    <section key={k.label} {...c(i, 'min-h-[112px]')}>
      <div className="lg-kpi-label">{k.label}</div>
      <div className="lg-kpi-val tabular-nums mt-1">
        <CountUpNumber value={k.val} prefix={k.pre} suffix={k.suf} animKey={`${dataMode}-${rangeDays}-${k.val}`} />
      </div>
      <div className="lg-kpi-row">
        <Pill tone={k.tone}>{k.delta}</Pill>
        <div className="hidden sm:block">
          <SparklineSvg points={k.spark} color={k.col} />
        </div>
      </div>
    </section>
  ));

  const revenueCard = (
    <section {...c(4, 'md:col-span-2 lg:col-span-8 min-h-[260px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <TrendingUp className="w-4 h-4" />
            รายได้รายวัน {isReal ? `(ข้อมูลจริง ${rangeDays} วัน)` : `(${rangeDays} วันล่าสุด)`}
          </div>
          <div className="lg-card-sub">
            {isReal
              ? 'สรุปจากรายการรายรับที่คุณบันทึกเองในเครื่องนี้'
              : 'จุดพีคสูงสุดตรงกับวันเสาร์โปรโมชั่น Cold Brew'}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className="lg-action-btn" onClick={() => onNewTransaction('income')}>
            <Plus className="w-3 h-3" /> รายรับ
          </button>
          <button type="button" className="lg-action-btn" onClick={() => onNewTransaction('expense')}>
            <Plus className="w-3 h-3" /> รายจ่าย
          </button>
        </div>
      </div>
      <div className="relative flex-1 min-h-[175px]">
        <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="ddRevArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((g) => {
            const gy = pt + ih - g * ih;
            const val = Math.round(maxV * g);
            return (
              <g key={g}>
                <line x1={pl} y1={gy} x2={cw - pr} y2={gy} stroke="var(--lg-grid)" strokeWidth={1} />
                <text x={pl - 8} y={gy + 4} textAnchor="end" fontSize={10} fill="var(--lg-axis)">
                  {isReal ? (val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val) : `${val}k`}
                </text>
              </g>
            );
          })}
          <path d={areaD} fill="url(#ddRevArea)" style={{ opacity: ready ? 1 : 0, transition: 'opacity 0.65s ease' }} />
          <path
            d={lineD}
            fill="none"
            stroke="#0284c7"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={1400}
            strokeDashoffset={ready ? 0 : 1400}
            style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
          {rawMax > 0 && (
            <>
              <circle cx={peakPt[0]} cy={peakPt[1]} r={8} fill="rgba(245,158,11,0.28)" />
              <circle cx={peakPt[0]} cy={peakPt[1]} r={4.5} fill="#f59e0b" stroke="#fff" strokeWidth={2} />
              <g transform={`translate(${Math.min(cw - 134, Math.max(pl, peakPt[0] - 58))}, ${Math.max(0, peakPt[1] - 30)})`}>
                <rect width={116} height={22} rx={11} fill="#0f2544" />
                <text x={58} y={14.5} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#fff">
                  พีค {isReal ? formatBaht(pts[peakIdx]) : `฿${(pts[peakIdx] * 1000).toLocaleString('th-TH')}`}
                </text>
              </g>
            </>
          )}
          {xy.map((p, i) => (
            <circle
              key={i}
              cx={p[0]}
              cy={p[1]}
              r={10}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() =>
                setHoverTip({
                  x: p[0],
                  y: p[1],
                  text: isReal
                    ? `${realStats.seriesLabels[i] ?? ''}: ${formatBaht(pts[i])}`
                    : `วันที่ ${i + 1}: ฿${(pts[i] * 1000).toLocaleString('th-TH')}`,
                })
              }
              onMouseLeave={() => setHoverTip(null)}
            />
          ))}
        </svg>
        {isReal && transactions.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center px-4">
            <div className="text-xs font-semibold text-[var(--lg-ink-2)]">
              ยังไม่มีข้อมูลรายรับ-รายจ่ายจริง กดเพิ่มรายการแรกของคุณได้เลย
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button type="button" className="lg-btn-solid" onClick={() => onNewTransaction('income')}>
                <Plus className="w-3.5 h-3.5" /> บันทึกรายรับ
              </button>
              <button type="button" className="lg-btn-soft" onClick={() => onNewTransaction('expense')}>
                <Plus className="w-3.5 h-3.5" /> บันทึกรายจ่าย
              </button>
            </div>
          </div>
        )}
        {hoverTip && rawMax > 0 && (
          <div
            className="pointer-events-none absolute px-2.5 py-1 rounded-lg bg-[#0f1c2e]/92 text-white text-[11px] font-semibold whitespace-nowrap shadow-lg"
            style={{ left: Math.min(540, Math.max(0, hoverTip.x - 45)), top: Math.max(0, hoverTip.y - 34) }}
          >
            {hoverTip.text}
          </div>
        )}
      </div>
    </section>
  );

  const goalCard = (
    <section {...c(5, 'md:col-span-2 lg:col-span-4 min-h-[260px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <Target className="w-4 h-4" />
            {isReal ? 'เป้าหมายวันนี้และหมวดรายรับ' : 'เป้าหมายวันนี้'}
          </div>
          <div className="lg-card-sub">
            {isReal
              ? dailyGoal > 0
                ? `เป้า ${formatBaht(dailyGoal)} · วันนี้ ${formatBaht(realStats.todayIncome)}`
                : `วันนี้ ${formatBaht(realStats.todayIncome)} (ยังไม่ตั้งเป้า)`
              : 'แยกตามช่องทางขาย + แท่งรายชั่วโมง'}
          </div>
        </div>
        {isReal && dailyGoal <= 0 ? (
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('settings')}>
            ตั้งเป้าวันนี้
          </button>
        ) : (
          <Pill tone={targetPct >= 100 ? 'green' : 'blue'}>{targetPct}%</Pill>
        )}
      </div>
      <div className="flex items-center gap-3.5 mb-2.5">
        <DonutSvg
          segments={
            isReal
              ? realDonutSegs
              : [
                  { val: 42, color: '#0ea5e9' },
                  { val: 26, color: '#10b981' },
                  { val: 20, color: '#f59e0b' },
                  { val: 12, color: '#8b5cf6' },
                ]
          }
          size={104}
          strokeWidth={12}
          centerTop={isReal && dailyGoal <= 0 ? formatBaht(realStats.todayIncome) : `${targetPct}%`}
          centerSub={isReal && dailyGoal <= 0 ? 'วันนี้' : 'บรรลุเป้า'}
        />
        <div className="flex-1 min-w-0 space-y-1.5 text-[11.5px]">
          {isReal ? (
            realStats.incomeCats.length === 0 ? (
              <div className="text-[11px] text-[var(--lg-ink-muted)] leading-relaxed">
                ยังไม่มีหมวดรายรับจริง เพิ่มรายรับเพื่อดูสัดส่วนอัตโนมัติ
              </div>
            ) : (
              realStats.incomeCats.slice(0, 4).map(([name, amt], i) => {
                const pct = realStats.income > 0 ? Math.round((amt / realStats.income) * 100) : 0;
                return (
                  <div key={name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 min-w-0 truncate">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: SERIES_COLORS[i % SERIES_COLORS.length] }} />
                      <span className="truncate">{name}</span>
                    </span>
                    <span className="font-bold tabular-nums shrink-0">{pct}%</span>
                  </div>
                );
              })
            )
          ) : (
            [
              ['หน้าร้าน', 42, '#0ea5e9'],
              ['GrabFood', 26, '#10b981'],
              ['LINE MAN', 20, '#f59e0b'],
              ['เว็บไซต์', 12, '#8b5cf6'],
            ].map(([name, pct, col]) => (
              <div key={String(name)} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: String(col) }} />
                  {name}
                </span>
                <span className="font-bold tabular-nums">{pct}%</span>
              </div>
            ))
          )}
        </div>
      </div>
      <div className="mt-auto">
        <div className="text-[10.5px] text-[var(--lg-ink-muted)] mb-1">
          {isReal ? 'ยอดขายจริงตามช่วงเวลา (06:00 - 22:00)' : 'ยอดขายรายชั่วโมง (08:00 - 16:00)'}
        </div>
        <svg viewBox="0 0 206 54" className="w-full h-[54px]">
          {hourly.map((v, i) => {
            const bh = isReal ? Math.round((v / hourlyMax) * 44) : Math.round((v / 100) * 44);
            const hDisp = ready ? (v > 0 ? Math.max(4, bh) : 2) : 0;
            return (
              <rect
                key={i}
                x={i * 22 + 4}
                y={48 - hDisp}
                width={14}
                height={hDisp}
                rx={4}
                fill={v === hourlyMax && v > 0 ? '#f59e0b' : v > 0 ? '#0ea5e9' : 'rgba(148,163,184,0.28)'}
                opacity={v === hourlyMax && v > 0 ? 1 : 0.78}
                style={{ transition: `all 0.6s cubic-bezier(0.22, 1, 0.36, 1) ${i * 28}ms` }}
              />
            );
          })}
        </svg>
      </div>
    </section>
  );

  const recentCard = (
    <section {...c(6, 'md:col-span-2 lg:col-span-6 min-h-[240px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <BookOpenCheck className="w-4 h-4" />
            {isReal ? 'รายการบัญชีล่าสุด (จริง)' : 'ออเดอร์ล่าสุด'}
          </div>
          <div className="lg-card-sub">
            {isReal ? `ทั้งหมด ${transactions.length} รายการในเครื่องนี้` : 'อัปเดตล่าสุดเมื่อสักครู่'}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {isReal && (
            <button type="button" className="lg-action-btn" onClick={() => onNewTransaction('income')}>
              <Plus className="w-3 h-3" /> เพิ่ม
            </button>
          )}
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal(isReal ? 'ledger' : 'credits')}>
            {isReal ? 'เปิดทั้งหมด' : 'เปิดสมุดเซ็นของ'}
          </button>
        </div>
      </div>
      <div className="lg-scroll">
        {isReal && transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 text-center py-8 text-xs text-[var(--lg-ink-muted)]">
            <span>ยังไม่มีรายการบัญชีจริง</span>
            <div className="flex gap-2">
              <button type="button" className="lg-btn-solid" onClick={() => onNewTransaction('income')}>
                <Plus className="w-3.5 h-3.5" /> รายรับ
              </button>
              <button type="button" className="lg-btn-soft" onClick={() => onNewTransaction('expense')}>
                <Plus className="w-3.5 h-3.5" /> รายจ่าย
              </button>
            </div>
          </div>
        ) : (
          <table className="lg-table min-w-[420px]">
            <thead>
              <tr>
                <th>เวลา</th>
                <th>รายการ</th>
                <th>หมวด / ช่องทาง</th>
                <th className="text-right">ยอดเงิน</th>
                <th className="text-right">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {(isReal
                ? transactions.slice(0, 6).map((t) => ({
                    id: `${t.date.slice(5)} ${t.time}`,
                    customer: t.title,
                    channel: t.category,
                    total: t.amount,
                    status: t.type === 'income' ? 'รายรับ' : 'รายจ่าย',
                  }))
                : DEMO_ORDERS
              ).map((o, idx) => {
                const tone =
                  o.status === 'สำเร็จ' || o.status === 'รายรับ'
                    ? 'green'
                    : o.status === 'เซ็นบิล' || o.status === 'รอชง'
                      ? 'amber'
                      : o.status === 'รายจ่าย'
                        ? 'red'
                        : 'blue';
                return (
                  <tr key={`${o.id}-${idx}`}>
                    <td className="tabular-nums text-[11px] font-semibold text-[var(--lg-ink-muted)] whitespace-nowrap">{o.id}</td>
                    <td className="font-semibold">{o.customer}</td>
                    <td className="whitespace-nowrap">{o.channel}</td>
                    <td className="text-right tabular-nums font-bold whitespace-nowrap">{formatBaht(o.total)}</td>
                    <td className="text-right">
                      <Pill tone={tone}>{o.status}</Pill>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );

  const catSumMax = Math.max(...realStats.topCategories.map((x) => x.amount), 1);
  const categoryCard = (
    <section {...c(7, 'lg:col-span-3 min-h-[220px]')}>
      <div className="lg-card-head">
        <div className="lg-card-title">
          <MapPin className="w-4 h-4" />
          {isReal ? 'หมวดหมู่รายการจริง' : 'ยอดขายตามภาค'}
        </div>
      </div>
      {isReal ? (
        realStats.topCategories.length === 0 ? (
          <div className="my-auto text-center text-xs text-[var(--lg-ink-muted)] py-6">
            ยังไม่มีหมวดหมู่ เริ่มบันทึกรายรับ-รายจ่ายเพื่อดูอันดับยอดสูงสุด
          </div>
        ) : (
          <div className="space-y-3 mt-1">
            {realStats.topCategories.map((cat) => (
              <div key={cat.name} className="space-y-1">
                <div className="flex justify-between gap-2 text-[11.5px]">
                  <span className="font-semibold truncate">{cat.name}</span>
                  <span className="font-bold tabular-nums whitespace-nowrap">{formatBaht(cat.amount)}</span>
                </div>
                <AnimatedBar
                  pct={(cat.amount / catSumMax) * 100}
                  color={cat.type === 'income' ? '#10b981' : '#f43f5e'}
                  ready={ready}
                />
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-3 mt-1">
          {[
            ['ภาคเหนือ (เชียงใหม่)', 38, '#0ea5e9'],
            ['กรุงเทพฯ และปริมณฑล', 29, '#10b981'],
            ['ภาคอีสาน (ขอนแก่น)', 19, '#f59e0b'],
            ['ภาคกลาง', 8, '#8b5cf6'],
            ['ภาคใต้', 6, '#64748b'],
          ].map(([name, pct, col]) => (
            <div key={String(name)} className="space-y-1">
              <div className="flex justify-between text-[11.5px]">
                <span className="font-semibold">{name}</span>
                <span className="font-bold tabular-nums">{pct}%</span>
              </div>
              <AnimatedBar pct={Number(pct)} color={String(col)} ready={ready} />
            </div>
          ))}
        </div>
      )}
    </section>
  );

  const quickAiCard = (
    <section {...c(8, 'lg:col-span-3 min-h-[220px]')}>
      <div className="lg-card-head">
        <div className="lg-card-title">
          <Sparkles className="w-4 h-4" />
          {isReal ? 'เพิ่มข้อมูลด่วน & AI' : 'ผู้ช่วย AI วันนี้'}
        </div>
        <span className="lg-pulse-dot" title="พร้อมใช้งาน" />
      </div>
      <div className="lg-kpi-val tabular-nums">
        <CountUpNumber
          value={isReal ? realStats.totalTodayActions : 148 + aiLogs.length}
          suffix={isReal ? ' รายการวันนี้' : ' ข้อความ'}
        />
      </div>
      <div className="lg-card-sub mb-3">
        {isReal
          ? 'บันทึกเองได้ทันที เก็บจริงในเครื่องของคุณ'
          : 'ตอบแชทและช่วยคิดบิลอัตโนมัติ (ประหยัดเวลา 6.4 ชม.)'}
      </div>
      <div className="mt-auto space-y-1.5">
        {isReal && (
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" className="lg-btn-soft w-full px-2" onClick={onNewCredit}>
              <Plus className="w-3.5 h-3.5" /> เซ็นของ
            </button>
            <button type="button" className="lg-btn-soft w-full px-2" onClick={onNewShelf}>
              <Plus className="w-3.5 h-3.5" /> ของรอวาง
            </button>
          </div>
        )}
        <button type="button" className="lg-btn-solid w-full" onClick={() => onOpenModal('scanner')}>
          <Camera className="w-3.5 h-3.5" /> สแกนรูป / คิดเงิน AI
        </button>
        <button type="button" className="lg-btn-soft w-full" onClick={() => onOpenModal('scanner_credit')}>
          <BookOpenCheck className="w-3.5 h-3.5" /> ถ่ายรูปบันทึกเซ็นของ
        </button>
        <button type="button" className="lg-btn-soft w-full" onClick={() => onOpenModal('pdf_studio')}>
          <FileText className="w-3.5 h-3.5" /> สร้าง PDF สีพาสเทล
        </button>
      </div>
    </section>
  );

  if (layoutMode === 'webgl-desktop') {
    return (
      <>
        {kpiCards}
        {revenueCard}
        {goalCard}
        {recentCard}
        {categoryCard}
        {quickAiCard}
      </>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">{kpiCards}</div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
        {revenueCard}
        {goalCard}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
        {recentCard}
        {categoryCard}
        {quickAiCard}
      </div>
    </div>
  );
});

export const CustomersLiquidPage: React.FC<LiquidSharedProps> = React.memo(({
  layoutMode,
  cardRects,
  visible,
  dataMode,
  transactions,
  credits,
  onOpenModal,
  onNewCredit,
}) => {
  const ready = useAnimatedMount();
  const isReal = dataMode === 'real';

  const days = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];
  const hours = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '21:00'];
  const hCols = [
    'rgba(14,165,233,0.13)',
    'rgba(14,165,233,0.30)',
    'rgba(14,165,233,0.50)',
    'rgba(14,165,233,0.74)',
    'rgba(245,158,11,0.90)',
  ];

  const realData = useMemo(() => {
    const map = new Map<
      string,
      { name: string; phone?: string; owed: number; paid: number; total: number; unpaidCount: number; notes: string[] }
    >();
    credits.forEach((cr) => {
      const key = cr.customerName.trim() || 'ไม่ระบุชื่อ';
      const cur = map.get(key) ?? {
        name: key,
        phone: cr.phoneOrTag,
        owed: 0,
        paid: 0,
        total: 0,
        unpaidCount: 0,
        notes: [],
      };
      const rem = Math.max(0, cr.totalAmount - cr.paidAmount);
      cur.total += cr.totalAmount;
      cur.paid += cr.paidAmount;
      if (cr.status !== 'paid') {
        cur.owed += rem;
        cur.unpaidCount += 1;
        cur.notes.push(`${cr.itemName}${cr.note ? ` (${cr.note})` : ''}`);
      }
      map.set(key, cur);
    });
    const customers = Array.from(map.values()).sort((a, b) => b.owed - a.owed);
    const totalOwed = customers.reduce((s, c) => s + c.owed, 0);
    const totalPaid = customers.reduce((s, c) => s + c.paid, 0);
    const totalAll = customers.reduce((s, c) => s + c.total, 0);
    const unpaidCustomers = customers.filter((c) => c.owed > 0).length;

    const paidCount = credits.filter((c) => c.status === 'paid').length;
    const partialCount = credits.filter((c) => c.status === 'partial').length;
    const unpaidCount = credits.filter((c) => c.status === 'unpaid').length;

    const heatRaw = Array.from({ length: 7 }, () => Array.from({ length: 8 }, () => 0));
    transactions
      .filter((t) => t.type === 'income')
      .forEach((t) => {
        const dt = new Date(`${t.date}T00:00:00`);
        if (Number.isNaN(dt.getTime())) return;
        const jsDay = dt.getDay(); // 0=Sun..6=Sat
        const row = jsDay === 0 ? 6 : jsDay - 1;
        const hh = Number((t.time || '00:00').split(':')[0]);
        const col = Math.max(0, Math.min(7, Math.floor((hh - 6) / 2)));
        heatRaw[row][col] += 1;
      });
    const maxHeat = Math.max(...heatRaw.flat(), 0);

    return {
      customers,
      totalOwed,
      totalPaid,
      totalAll,
      unpaidCustomers,
      paidCount,
      partialCount,
      unpaidCount,
      heatRaw,
      maxHeat,
    };
  }, [credits, transactions]);

  const demoHeat = [
    [1, 3, 4, 5, 3, 2, 2, 1],
    [1, 3, 5, 4, 3, 3, 2, 1],
    [2, 4, 4, 5, 3, 2, 3, 1],
    [1, 3, 5, 5, 4, 3, 2, 1],
    [2, 4, 5, 5, 4, 4, 3, 2],
    [3, 5, 5, 4, 5, 5, 4, 2],
    [2, 5, 4, 4, 4, 4, 3, 2],
  ];

  const c = (idx: number, extra = '') => getCardProps(layoutMode, visible, cardRects[idx], extra);

  const kpis = isReal
    ? [
        { label: 'ลูกค้าสมุดเซ็น (จริง)', val: realData.customers.length, pre: '', suf: ' คน', dec: 0, delta: `${credits.length} รายการ`, tone: 'blue' as const, spark: realData.customers.length ? [1, realData.customers.length] : [0, 0, 0], col: '#0ea5e9' },
        { label: 'ลูกค้าที่ยังค้างจ่าย', val: realData.unpaidCustomers, pre: '', suf: ' คน', dec: 0, delta: realData.unpaidCustomers > 0 ? 'รอตามเก็บ' : 'ไม่มีค้าง', tone: realData.unpaidCustomers > 0 ? ('amber' as const) : ('green' as const), spark: [0, realData.unpaidCustomers], col: '#f59e0b' },
        { label: 'ยอดค้างเซ็นทั้งหมด', val: realData.totalOwed, pre: '฿', suf: '', dec: 0, delta: `${realData.unpaidCount + realData.partialCount} บิล`, tone: realData.totalOwed > 0 ? ('amber' as const) : ('green' as const), spark: [0, realData.totalOwed], col: '#f43f5e' },
        { label: 'เก็บเงินคืนแล้ว', val: realData.totalPaid, pre: '฿', suf: '', dec: 0, delta: realData.totalAll > 0 ? `${Math.round((realData.totalPaid / realData.totalAll) * 100)}%` : '0%', tone: 'green' as const, spark: [0, realData.totalPaid], col: '#10b981' },
      ]
    : [
        { label: 'ลูกค้าทั้งหมด', val: 4820, pre: '', suf: ' คน', dec: 0, delta: '+12.4%', tone: 'green' as const, spark: [10, 13, 12, 16, 18, 22, 25], col: '#0ea5e9' },
        { label: 'อัตราซื้อซ้ำ', val: 64.5, pre: '', suf: '%', dec: 1, delta: '+3.2%', tone: 'green' as const, spark: [50, 53, 55, 58, 60, 62, 64], col: '#10b981' },
        { label: 'ยอดสมุดเซ็นค้างจ่าย', val: realData.totalOwed, pre: '฿', suf: '', dec: 0, delta: `${realData.unpaidCount + realData.partialCount} รายการ`, tone: realData.totalOwed > 0 ? ('amber' as const) : ('green' as const), spark: [2, 4, 3, 5, 4, 6, 3], col: '#f59e0b' },
        { label: 'คะแนนความพึงพอใจ', val: 4.88, pre: '', suf: ' / 5', dec: 2, delta: 'ดีเยี่ยม', tone: 'blue' as const, spark: [4.6, 4.7, 4.75, 4.8, 4.82, 4.85, 4.88], col: '#8b5cf6' },
      ];

  const kpiCards = kpis.map((k, i) => (
    <section key={k.label} {...c(i, 'min-h-[110px]')}>
      <div className="lg-kpi-label">{k.label}</div>
      <div className="lg-kpi-val tabular-nums mt-1">
        <CountUpNumber value={k.val} prefix={k.pre} suffix={k.suf} decimals={k.dec} />
      </div>
      <div className="lg-kpi-row">
        <Pill tone={k.tone}>{k.delta}</Pill>
        <div className="hidden sm:block">
          <SparklineSvg points={k.spark} color={k.col} />
        </div>
      </div>
    </section>
  ));

  const mainLeftCard = (
    <section {...c(4, 'md:col-span-2 lg:col-span-5 min-h-[280px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            {isReal ? <BookOpenCheck className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
            {isReal ? 'รายชื่อลูกค้าและโน๊ตค้างจ่าย (จริง)' : 'แผนที่ออเดอร์ประเทศไทย'}
          </div>
          <div className="lg-card-sub">
            {isReal
              ? 'รวมยอดค้างและโน๊ตของแต่ละคนจากสมุดเซ็นของ'
              : 'สีจุดตามความหนาแน่นออเดอร์ (ส้ม = สูงสุด)'}
          </div>
        </div>
        {isReal ? (
          <div className="flex items-center gap-1.5">
            <button type="button" className="lg-action-btn" onClick={onNewCredit}>
              <Plus className="w-3 h-3" /> จดเซ็นของ
            </button>
            <button type="button" className="lg-action-btn" onClick={() => onOpenModal('credits')}>
              เปิดทั้งหมด
            </button>
          </div>
        ) : (
          <Pill tone="amber">3 เมืองหลัก</Pill>
        )}
      </div>
      {isReal ? (
        <div className="lg-scroll space-y-2.5">
          {realData.customers.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2.5 text-center py-12 text-xs text-[var(--lg-ink-muted)]">
              <span>ยังไม่มีลูกค้าในสมุดเซ็นของ</span>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className="lg-btn-solid" onClick={onNewCredit}>
                  <Plus className="w-3.5 h-3.5" /> จดลูกค้าเซ็นของ
                </button>
                <button type="button" className="lg-btn-soft" onClick={() => onOpenModal('scanner_credit')}>
                  <Camera className="w-3.5 h-3.5" /> ถ่ายรูปบันทึก
                </button>
              </div>
            </div>
          ) : (
            realData.customers.map((cu) => (
              <div
                key={cu.name}
                className="p-3 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-[13px] truncate">{cu.name}</div>
                  <Pill tone={cu.owed > 0 ? 'amber' : 'green'}>
                    {cu.owed > 0 ? `ค้าง ${formatBaht(cu.owed)}` : 'ชำระครบแล้ว'}
                  </Pill>
                </div>
                {cu.phone && <div className="text-[11px] text-[var(--lg-ink-muted)]">{cu.phone}</div>}
                {cu.notes.length > 0 && (
                  <div className="text-[11px] text-[var(--lg-ink-2)] leading-snug">
                    ยังไม่จ่าย: {cu.notes.slice(0, 3).join(', ')}
                    {cu.notes.length > 3 ? ` (+${cu.notes.length - 3})` : ''}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <DottedThailandMapSvg />
        </div>
      )}
    </section>
  );

  const maxOwedBar = Math.max(...realData.customers.map((x) => x.owed), 1);
  const topListCard = (
    <section {...c(5, 'lg:col-span-3 min-h-[220px]')}>
      <div className="lg-card-head">
        <div className="lg-card-title">
          <TrendingUp className="w-4 h-4" />
          {isReal ? 'ลูกหนี้ค้างสูงสุด' : 'จังหวัดยอดนิยม'}
        </div>
      </div>
      {isReal ? (
        realData.customers.filter((x) => x.owed > 0).length === 0 ? (
          <div className="my-auto text-center text-xs text-[var(--lg-ink-muted)] py-6">
            ไม่มีลูกค้าค้างจ่ายในขณะนี้
          </div>
        ) : (
          <div className="space-y-3 mt-1">
            {realData.customers
              .filter((x) => x.owed > 0)
              .slice(0, 5)
              .map((cu, i) => (
                <div key={cu.name} className="space-y-1">
                  <div className="flex justify-between gap-2 text-[11.5px]">
                    <span className="font-semibold truncate">{cu.name}</span>
                    <span className="font-bold tabular-nums whitespace-nowrap">{formatBaht(cu.owed)}</span>
                  </div>
                  <AnimatedBar pct={(cu.owed / maxOwedBar) * 100} color={SERIES_COLORS[i % SERIES_COLORS.length]} ready={ready} />
                </div>
              ))}
          </div>
        )
      ) : (
        <div className="space-y-3.5 mt-1">
          {[
            ['เชียงใหม่', 38, '#f59e0b'],
            ['กรุงเทพมหานคร', 29, '#0ea5e9'],
            ['ขอนแก่น', 19, '#10b981'],
            ['นนทบุรี', 8, '#8b5cf6'],
            ['เชียงราย', 6, '#64748b'],
          ].map(([n, p, col]) => (
            <div key={String(n)} className="space-y-1">
              <div className="flex justify-between text-[11.5px]">
                <span className="font-semibold">{n}</span>
                <span className="font-bold tabular-nums">{p}%</span>
              </div>
              <AnimatedBar pct={Math.min(100, Number(p) * 2.2)} color={String(col)} ready={ready} />
            </div>
          ))}
        </div>
      )}
    </section>
  );

  const totalBills = realData.paidCount + realData.partialCount + realData.unpaidCount;
  const donutCard = (
    <section {...c(6, 'lg:col-span-4 min-h-[220px]')}>
      <div className="lg-card-head">
        <div className="lg-card-title">
          <Users className="w-4 h-4" />
          {isReal ? 'สถานะสมุดเซ็นจริง' : 'ช่องทางที่ลูกค้ามา'}
        </div>
      </div>
      <div className="flex items-center gap-3 my-auto">
        <DonutSvg
          segments={
            isReal
              ? totalBills > 0
                ? [
                    { val: realData.paidCount, color: '#10b981' },
                    { val: realData.partialCount, color: '#f59e0b' },
                    { val: realData.unpaidCount, color: '#f43f5e' },
                  ]
                : [{ val: 1, color: 'rgba(148,163,184,0.28)' }]
              : [
                  { val: 38, color: '#0ea5e9' },
                  { val: 28, color: '#10b981' },
                  { val: 21, color: '#f59e0b' },
                  { val: 13, color: '#8b5cf6' },
                ]
          }
          size={112}
          strokeWidth={13}
          centerTop={isReal ? `${totalBills}` : '100%'}
          centerSub={isReal ? 'บิลเซ็น' : 'ลูกค้า'}
        />
        <div className="space-y-2 text-[11.5px]">
          {isReal
            ? [
                [`ชำระครบ ${realData.paidCount}`, '#10b981'],
                [`จ่ายบางส่วน ${realData.partialCount}`, '#f59e0b'],
                [`ค้างจ่าย ${realData.unpaidCount}`, '#f43f5e'],
              ].map(([lbl, col]) => (
                <div key={lbl} className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: col }} />
                  {lbl}
                </div>
              ))
            : [
                ['หน้าร้าน 38%', '#0ea5e9'],
                ['GrabFood 28%', '#10b981'],
                ['LINE MAN 21%', '#f59e0b'],
                ['LINE OA / เว็บ 13%', '#8b5cf6'],
              ].map(([lbl, col]) => (
                <div key={lbl} className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: col }} />
                  {lbl}
                </div>
              ))}
        </div>
      </div>
    </section>
  );

  const heatCard = (
    <section {...c(7, 'md:col-span-2 lg:col-span-7 min-h-[260px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <Clock className="w-4 h-4" />
            {isReal ? 'ช่วงเวลาขายจริง (Heatmap 7 วัน x 06:00 - 21:00)' : 'ช่วงเวลาสั่งซื้อ (Heatmap 7 วัน x 06:00 - 21:00)'}
          </div>
          <div className="lg-card-sub">
            {isReal
              ? realData.maxHeat > 0
                ? 'นับจากวันและเวลาของบิลรายรับจริงที่คุณบันทึก'
                : 'ยังไม่มีรายการรายรับจริง แสดงช่องว่างพร้อมบันทึกอัตโนมัติ'
              : 'ช่วงพีคคือ 08:00-12:00 วันเสาร์-อาทิตย์ และพักเที่ยงวันธรรมดา'}
          </div>
        </div>
        <div className="flex gap-1.5">
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('credits')}>
            <BookOpenCheck className="w-3 h-3" /> สมุดเซ็นของ
          </button>
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('pdf_studio')}>
            <FileText className="w-3 h-3" /> PDF พาสเทล
          </button>
        </div>
      </div>
      <div className="lg-scroll my-auto">
        <div className="grid grid-cols-[32px_repeat(8,minmax(32px,1fr))] gap-1.5 items-center min-w-[330px]">
          <div />
          {hours.map((h) => (
            <div key={h} className="text-center text-[10px] text-[var(--lg-ink-faint)] tabular-nums">
              {h}
            </div>
          ))}
          {days.map((d, r) => (
            <React.Fragment key={d}>
              <div className="text-[11px] font-semibold text-[var(--lg-ink-2)]">{d}</div>
              {(isReal ? realData.heatRaw[r] : demoHeat[r]).map((val, col) => {
                const bg = isReal
                  ? val === 0 || realData.maxHeat === 0
                    ? 'rgba(148,163,184,0.12)'
                    : hCols[Math.max(0, Math.min(4, Math.ceil((val / realData.maxHeat) * 5) - 1))]
                  : hCols[val - 1];
                return (
                  <div
                    key={`${r}-${col}`}
                    title={isReal ? `${d} ${hours[col]}: ${val} บิล` : `${d} ${hours[col]}: ระดับ ${val}/5`}
                    className="h-[22px] rounded-[5px]"
                    style={{ background: bg }}
                  />
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );

  if (layoutMode === 'webgl-desktop') {
    return (
      <>
        {kpiCards}
        {mainLeftCard}
        {topListCard}
        {donutCard}
        {heatCard}
      </>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">{kpiCards}</div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
        {mainLeftCard}
        {topListCard}
        {donutCard}
        {heatCard}
      </div>
    </div>
  );
});

export const FinanceLiquidPage: React.FC<LiquidSharedProps> = React.memo(({
  layoutMode,
  cardRects,
  visible,
  dataMode,
  transactions,
  credits,
  onOpenModal,
  onNewTransaction,
  onNewCredit,
}) => {
  const ready = useAnimatedMount();
  const isReal = dataMode === 'real';
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  const realFin = useMemo(() => {
    const year = String(new Date().getFullYear());
    const mInc = Array.from({ length: 12 }, () => 0);
    const mExp = Array.from({ length: 12 }, () => 0);
    transactions.forEach((t) => {
      if (t.date.startsWith(year)) {
        const m = Number(t.date.slice(5, 7)) - 1;
        if (m >= 0 && m < 12) {
          if (t.type === 'income') mInc[m] += t.amount;
          else mExp[m] += t.amount;
        }
      }
    });
    const totalIncome = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const totalExpense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const unpaidCredits = credits.filter((c) => c.status !== 'paid');
    const unpaidSum = unpaidCredits.reduce((s, c) => s + Math.max(0, c.totalAmount - c.paidAmount), 0);

    const expCatMap = new Map<string, number>();
    transactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => expCatMap.set(t.category, (expCatMap.get(t.category) ?? 0) + t.amount));
    const expCats = Array.from(expCatMap.entries())
      .map(([name, val], i) => ({ name, val, color: SERIES_COLORS[i % SERIES_COLORS.length] }))
      .sort((a, b) => b.val - a.val);

    return { mInc, mExp, totalIncome, totalExpense, net: totalIncome - totalExpense, unpaidCredits, unpaidSum, expCats };
  }, [transactions, credits]);

  const inc = isReal ? realFin.mInc : [310, 335, 360, 348, 390, 415, 402, 428, 445, 462, 488, 512];
  const exp = isReal ? realFin.mExp : [212, 224, 230, 228, 248, 260, 256, 271, 268, 284, 296, 304];
  const rawMax = Math.max(...inc, ...exp, 0);
  const maxV = isReal ? (rawMax > 0 ? rawMax * 1.15 : 1000) : 560;

  const cw = 716;
  const ch = 264;
  const pl = 46;
  const pt = 20;
  const pb = 28;
  const iw = cw - pl - 14;
  const ih = ch - pt - pb;
  const gw = iw / 12;

  const demoExps = [
    { name: 'เมล็ดกาแฟและนม', val: 38, color: '#0ea5e9' },
    { name: 'พนักงาน', val: 27, color: '#10b981' },
    { name: 'ค่าเช่าและน้ำไฟ', val: 19, color: '#f59e0b' },
    { name: 'บรรจุภัณฑ์/เดลิเวอรี', val: 11, color: '#8b5cf6' },
    { name: 'การตลาด', val: 5, color: '#f43f5e' },
  ];

  const demoBudgets = [
    { n: 'เมล็ดกาแฟสด', used: 118, cap: 110 },
    { n: 'เงินเดือนพนักงาน', used: 82, cap: 85 },
    { n: 'ค่าเช่าและสาธารณูปโภค', used: 56, cap: 60 },
    { n: 'แพ็กเกจจิ้งและถุง', used: 39, cap: 32 },
    { n: 'โฆษณาออนไลน์', used: 15, cap: 22 },
  ];

  const c = (idx: number, extra = '') => getCardProps(layoutMode, visible, cardRects[idx], extra);

  const cashflowCard = (
    <section {...c(0, 'md:col-span-2 lg:col-span-8 min-h-[260px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <Wallet className="w-4 h-4" />
            กระแสเงินสด 12 เดือน {isReal ? `(ปี ${new Date().getFullYear() + 543})` : '(รายรับ vs รายจ่าย)'}
          </div>
          <div className="lg-card-sub">
            {isReal ? 'สีฟ้า = รายรับจริง, สีส้ม = รายจ่ายจริง' : 'สีฟ้า = รายรับรวม, สีส้ม = รายจ่ายรวม (หน่วย: พันบาท)'}
          </div>
        </div>
        <button type="button" className="lg-action-btn" onClick={() => onNewTransaction('income')}>
          <Plus className="w-3 h-3" /> บันทึกรายรับ-รายจ่าย
        </button>
      </div>
      <div className="relative flex-1 min-h-[190px]">
        <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full h-full">
          {[0, 0.25, 0.5, 0.75, 1].map((g) => {
            const v = Math.round(maxV * g);
            const gy = pt + ih - g * ih;
            return (
              <g key={g}>
                <line x1={pl} y1={gy} x2={cw - 14} y2={gy} stroke="var(--lg-grid)" strokeWidth={1} />
                <text x={pl - 6} y={gy + 4} textAnchor="end" fontSize={10} fill="var(--lg-axis)">
                  {isReal ? (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v) : `${v}k`}
                </text>
              </g>
            );
          })}
          {months.map((m, i) => {
            const gx = pl + i * gw + gw * 0.14;
            const h1 = (inc[i] / maxV) * ih;
            const h2 = (exp[i] / maxV) * ih;
            return (
              <g key={m}>
                <rect
                  x={gx}
                  y={ready ? pt + ih - h1 : pt + ih}
                  width={gw * 0.34}
                  height={ready ? h1 : 0}
                  rx={4}
                  fill="#0ea5e9"
                  style={{ transition: `all 0.6s cubic-bezier(0.22,1,0.36,1) ${i * 20}ms` }}
                />
                <rect
                  x={gx + gw * 0.37}
                  y={ready ? pt + ih - h2 : pt + ih}
                  width={gw * 0.34}
                  height={ready ? h2 : 0}
                  rx={4}
                  fill="#f59e0b"
                  style={{ transition: `all 0.6s cubic-bezier(0.22,1,0.36,1) ${i * 20 + 30}ms` }}
                />
                <text x={gx + gw * 0.36} y={ch - 8} textAnchor="middle" fontSize={10.5} fill="var(--lg-axis)">
                  {m}
                </text>
              </g>
            );
          })}
        </svg>
        {isReal && rawMax === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-[var(--lg-ink-muted)] pointer-events-none">
            ยังไม่มีรายการรายรับ-รายจ่ายในปีนี้
          </div>
        )}
      </div>
    </section>
  );

  const liquidityCard = (
    <section {...c(1, 'lg:col-span-4 min-h-[250px]')}>
      <div className="lg-card-head">
        <div className="lg-card-title">
          <TrendingUp className="w-4 h-4" />
          {isReal ? 'สรุปยอดเงินจริง' : 'เงินในบัญชีและสภาพคล่อง'}
        </div>
        <Pill tone={isReal && realFin.net < 0 ? 'red' : 'green'}>
          {isReal ? (realFin.net >= 0 ? 'เป็นบวก' : 'ติดลบ') : 'พร้อมใช้'}
        </Pill>
      </div>
      <div className="lg-kpi-label">{isReal ? 'คงเหลือสุทธิจริง (รายรับ - รายจ่าย)' : 'ยอดเงินคงเหลือรวม'}</div>
      <div className="text-[28px] sm:text-[32px] font-bold tabular-nums leading-tight mt-1 mb-3.5">
        <CountUpNumber value={isReal ? realFin.net : 1284500} prefix="฿" />
      </div>
      <div className="space-y-2 text-[12px]">
        <div className="flex justify-between gap-2 px-3 py-2.5 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)]">
          <span>{isReal ? 'รายรับสะสมจริง' : 'ธนาคารกสิกรไทย (บัญชีหลัก)'}</span>
          <strong className="tabular-nums text-[var(--lg-emerald)]">{formatBaht(isReal ? realFin.totalIncome : 968200)}</strong>
        </div>
        <div className="flex justify-between gap-2 px-3 py-2.5 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)]">
          <span>{isReal ? 'รายจ่ายสะสมจริง' : 'เงินสดหน้าร้าน + PromptPay'}</span>
          <strong className="tabular-nums text-[var(--lg-rose)]">{formatBaht(isReal ? realFin.totalExpense : 316300)}</strong>
        </div>
        <div className="flex justify-between gap-2 px-3 py-2.5 rounded-xl bg-[var(--lg-amber-bg)]">
          <span>ลูกหนี้สมุดเซ็นรอเก็บ</span>
          <strong className="tabular-nums text-[var(--lg-amber)]">{formatBaht(realFin.unpaidSum)}</strong>
        </div>
      </div>
      <button type="button" className="lg-btn-soft w-full mt-auto pt-0" onClick={() => onOpenModal('ledger')}>
        เปิดสมุดบัญชีรายรับ-รายจ่ายเต็ม
      </button>
    </section>
  );

  const expDonutCard = (
    <section {...c(2, 'lg:col-span-4 min-h-[260px]')}>
      <div className="lg-card-head">
        <div className="lg-card-title">
          <Target className="w-4 h-4" />
          สัดส่วนค่าใช้จ่าย
        </div>
      </div>
      <div className="flex justify-center my-2">
        <DonutSvg
          segments={
            isReal
              ? realFin.expCats.length > 0
                ? realFin.expCats
                : [{ val: 1, color: 'rgba(148,163,184,0.28)' }]
              : demoExps
          }
          size={140}
          strokeWidth={16}
          centerTop={isReal ? formatBaht(realFin.totalExpense) : '฿304k'}
          centerSub={isReal ? 'รายจ่ายรวม' : 'เดือนนี้'}
        />
      </div>
      <div className="space-y-1.5 mt-auto text-[11.5px]">
        {isReal ? (
          realFin.expCats.length === 0 ? (
            <div className="text-center text-[var(--lg-ink-muted)] py-2">ยังไม่มีรายจ่ายจริง</div>
          ) : (
            realFin.expCats.slice(0, 5).map((e) => (
              <div key={e.name} className="flex justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: e.color }} />
                  <span className="truncate">{e.name}</span>
                </span>
                <strong className="tabular-nums whitespace-nowrap">
                  {realFin.totalExpense > 0 ? `${Math.round((e.val / realFin.totalExpense) * 100)}%` : '0%'}
                </strong>
              </div>
            ))
          )
        ) : (
          demoExps.map((e) => (
            <div key={e.name} className="flex justify-between">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: e.color }} />
                {e.name}
              </span>
              <strong className="tabular-nums">{e.val}%</strong>
            </div>
          ))
        )}
      </div>
    </section>
  );

  const billsCard = (
    <section {...c(3, 'md:col-span-2 lg:col-span-5 min-h-[250px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <FileText className="w-4 h-4" />
            {isReal ? 'บิลค้างชำระในสมุดเซ็น (จริง)' : 'ใบแจ้งหนี้ B2B'}
          </div>
          <div className="lg-card-sub">
            {isReal ? 'รายการที่ยังไม่จ่ายหรือจ่ายบางส่วน' : 'ลูกค้าร้านค้า/องค์กรที่สั่งเมล็ดกาแฟรายเดือน'}
          </div>
        </div>
        <div className="flex gap-1.5">
          {isReal && (
            <button type="button" className="lg-action-btn" onClick={onNewCredit}>
              <Plus className="w-3 h-3" /> เซ็นของ
            </button>
          )}
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('pdf_studio')}>
            ใบแจ้งยอด PDF
          </button>
        </div>
      </div>
      <div className="lg-scroll">
        {isReal && realFin.unpaidCredits.length === 0 ? (
          <div className="text-center text-xs text-[var(--lg-ink-muted)] py-10">
            ไม่มีบิลค้างชำระในสมุดเซ็น
          </div>
        ) : (
          <table className="lg-table min-w-[400px]">
            <thead>
              <tr>
                <th>{isReal ? 'ลูกค้า' : 'เลขที่'}</th>
                <th>{isReal ? 'รายการ' : 'บริษัท'}</th>
                <th>ครบกำหนด</th>
                <th className="text-right">ยอดค้าง</th>
                <th className="text-right">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {isReal
                ? realFin.unpaidCredits.slice(0, 8).map((cr) => (
                    <tr key={cr.id}>
                      <td className="font-semibold">{cr.customerName}</td>
                      <td>{cr.itemName}</td>
                      <td className="text-[11px] whitespace-nowrap">{cr.dueDate || '-'}</td>
                      <td className="text-right tabular-nums font-bold whitespace-nowrap">
                        {formatBaht(Math.max(0, cr.totalAmount - cr.paidAmount))}
                      </td>
                      <td className="text-right">
                        <Pill tone={cr.status === 'partial' ? 'amber' : 'red'}>
                          {cr.status === 'partial' ? 'จ่ายบางส่วน' : 'ค้างจ่าย'}
                        </Pill>
                      </td>
                    </tr>
                  ))
                : DEMO_B2B.map((inv) => {
                    const tone = inv.status === 'ชำระแล้ว' ? 'green' : inv.status === 'เกินกำหนด' ? 'red' : 'amber';
                    return (
                      <tr key={inv.id}>
                        <td className="tabular-nums text-[11px] text-[var(--lg-ink-muted)]">{inv.id}</td>
                        <td className="font-semibold">{inv.company}</td>
                        <td className="text-[11px]">{inv.due}</td>
                        <td className="text-right tabular-nums font-bold">{formatBaht(inv.amount)}</td>
                        <td className="text-right">
                          <Pill tone={tone}>{inv.status}</Pill>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );

  const budgetCard = (
    <section {...c(4, 'lg:col-span-3 min-h-[240px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <Wallet className="w-4 h-4" />
            {isReal ? 'สัดส่วนรายจ่ายเทียบรายรับ' : 'งบประมาณเดือนนี้'}
          </div>
          <div className="lg-card-sub">
            {isReal ? 'เตือนสีแดงเมื่อหมวดเกิน 35% ของรายรับ' : 'หมวดที่เกินงบแสดงเป็นสีแดง'}
          </div>
        </div>
      </div>
      {isReal ? (
        realFin.expCats.length === 0 ? (
          <div className="my-auto text-center text-xs text-[var(--lg-ink-muted)] py-6">
            ยังไม่มีรายจ่ายจริง เพิ่มรายจ่ายเพื่อดูสัดส่วนเทียบรายรับ
          </div>
        ) : (
          <div className="space-y-3.5 mt-1">
            {realFin.expCats.slice(0, 5).map((cat) => {
              const base = realFin.totalIncome > 0 ? realFin.totalIncome : realFin.totalExpense;
              const pct = base > 0 ? Math.round((cat.val / base) * 100) : 0;
              const over = realFin.totalIncome > 0 ? pct > 35 : realFin.totalExpense > 0;
              return (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex justify-between items-center text-[11.5px] gap-1">
                    <span className="font-semibold truncate">{cat.name}</span>
                    <span className={`tabular-nums font-bold whitespace-nowrap ${over ? 'text-[var(--lg-rose)]' : ''}`}>
                      {formatBaht(cat.val)} {over && <Pill tone="red">สูงกว่าเกณฑ์</Pill>}
                    </span>
                  </div>
                  <AnimatedBar pct={Math.min(100, pct)} color={over ? '#e11d48' : '#10b981'} ready={ready} />
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4 mt-2">
          {demoBudgets.map((b) => {
            const pct = Math.round((b.used / b.cap) * 100);
            const over = b.used > b.cap;
            return (
              <div key={b.n} className="space-y-1.5">
                <div className="flex justify-between items-center text-[11.5px] gap-1">
                  <span className="font-semibold truncate">{b.n}</span>
                  <span className={`tabular-nums font-bold whitespace-nowrap ${over ? 'text-[var(--lg-rose)]' : ''}`}>
                    {b.used}k/{b.cap}k {over && <Pill tone="red">เกินงบ</Pill>}
                  </span>
                </div>
                <AnimatedBar pct={Math.min(100, pct)} color={over ? '#e11d48' : '#10b981'} ready={ready} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  if (layoutMode === 'webgl-desktop') {
    return (
      <>
        {cashflowCard}
        {liquidityCard}
        {expDonutCard}
        {billsCard}
        {budgetCard}
      </>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
        {cashflowCard}
        {liquidityCard}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
        {expDonutCard}
        {billsCard}
        {budgetCard}
      </div>
    </div>
  );
});

export const ProductsLiquidPage: React.FC<LiquidSharedProps> = React.memo(({
  layoutMode,
  cardRects,
  visible,
  dataMode,
  shelfItems,
  catalog,
  onOpenModal,
  onNewShelf,
}) => {
  const ready = useAnimatedMount();
  const isReal = dataMode === 'real';

  const realInv = useMemo(() => {
    const backstockCnt = shelfItems.filter((s) => s.status === 'backstock').length;
    const onShelfCnt = shelfItems.filter((s) => s.status === 'on_shelf').length;
    const urgentCnt = shelfItems.filter((s) => s.status === 'backstock' && s.priority === 'urgent').length;
    const readinessPct = shelfItems.length > 0 ? Math.round((onShelfCnt / shelfItems.length) * 100) : 0;

    const zoneMap = new Map<string, { onShelf: number; backstock: number }>();
    shelfItems.forEach((s) => {
      const z = zoneMap.get(s.shelfZone) ?? { onShelf: 0, backstock: 0 };
      if (s.status === 'on_shelf') z.onShelf += 1;
      else z.backstock += 1;
      zoneMap.set(s.shelfZone, z);
    });
    const zones = Array.from(zoneMap.entries()).map(([name, counts]) => ({
      name: name.length > 10 ? `${name.slice(0, 10)}..` : name,
      ...counts,
    }));

    return { backstockCnt, onShelfCnt, urgentCnt, readinessPct, zones };
  }, [shelfItems]);

  const c = (idx: number, extra = '') => getCardProps(layoutMode, visible, cardRects[idx], extra);

  const mLabels = ['ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const sData = [
    [85, 62, 120, 28],
    [94, 74, 134, 31],
    [88, 82, 142, 36],
    [104, 91, 156, 40],
    [112, 98, 168, 44],
    [126, 114, 182, 52],
  ];
  const sCols = ['#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6'];
  const cw = 468;
  const ch = 300;
  const pl = 38;
  const pb = 32;
  const pt = 14;
  const iw = cw - pl - 12;
  const ih = ch - pt - pb;

  const topProductCards = isReal
    ? [0, 1, 2, 3].map((slot) => {
        const prod = catalog[slot];
        if (!prod) {
          return (
            <section key={`empty-${slot}`} {...c(slot, 'min-h-[168px] items-center justify-center text-center gap-2')}>
              <div className="w-11 h-11 rounded-2xl bg-[var(--lg-art-bg)] border border-dashed border-[var(--lg-line-strong)] flex items-center justify-center text-[var(--lg-ink-muted)]">
                <Plus className="w-5 h-5" />
              </div>
              <div className="text-xs font-semibold text-[var(--lg-ink-2)]">
                {slot === 0 && catalog.length === 0 ? 'ยังไม่มีสินค้าในคลังราคา' : 'เพิ่มสินค้าของคุณเอง'}
              </div>
              <button type="button" className="lg-btn-soft" onClick={() => onOpenModal('scanner_catalog')}>
                {slot % 2 === 0 ? 'เพิ่มคลังราคา' : 'สแกนรูปสินค้า AI'}
              </button>
            </section>
          );
        }
        const margin = prod.costPrice && prod.costPrice > 0 ? prod.sellingPrice - prod.costPrice : null;
        return (
          <section key={prod.id} {...c(slot, 'min-h-[210px]')}>
            <div className="w-full h-[96px] rounded-2xl flex items-center justify-center bg-[var(--lg-art-bg)] border border-[var(--lg-line)] mb-2">
              <ProductSvgArt art={guessProductArt(prod.category, prod.name)} />
            </div>
            <div className="text-[13px] font-bold leading-snug mb-1 truncate">{prod.name}</div>
            <div className="flex items-center justify-between text-[11px] text-[var(--lg-ink-muted)] mb-2">
              <span className="truncate">{prod.category}</span>
              {margin !== null && <span className="font-semibold text-[var(--lg-emerald)]">กำไร {formatBaht(margin)}</span>}
            </div>
            <div className="flex items-center justify-between mt-auto">
              <span className="text-lg font-bold tabular-nums">{formatBaht(prod.sellingPrice)}</span>
              <Pill tone="blue">/{prod.unit}</Pill>
            </div>
          </section>
        );
      })
    : DEMO_PRODUCTS.map((p, i) => (
        <section key={p.id} {...c(i, 'min-h-[220px]')}>
          <div className="w-full h-[106px] rounded-2xl flex items-center justify-center bg-[var(--lg-art-bg)] border border-[var(--lg-line)] mb-2.5">
            <ProductSvgArt art={p.art} />
          </div>
          <div className="text-[13px] font-bold leading-snug mb-1">{p.name}</div>
          <div className="flex items-center gap-1 text-[11.5px] text-amber-500 mb-2">
            <Star className="w-3.5 h-3.5 fill-amber-500" />
            <strong>{p.rating}</strong>
            <span className="text-[var(--lg-ink-muted)] ml-auto">
              ขายแล้ว <strong className="tabular-nums"><CountUpNumber value={p.sales} /></strong>
            </span>
          </div>
          <div className="flex items-center justify-between mt-auto">
            <span className="text-xl font-bold tabular-nums">{formatBaht(p.sellingPrice)}</span>
            <Pill tone={p.status === 'พอ' ? 'green' : 'amber'}>
              {p.status} ({p.stock})
            </Pill>
          </div>
        </section>
      ));

  const maxZone = Math.max(...realInv.zones.map((z) => z.onShelf + z.backstock), 1);
  const chartCard = (
    <section {...c(4, 'md:col-span-2 lg:col-span-5 min-h-[260px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <Boxes className="w-4 h-4" />
            {isReal ? 'สรุปสินค้าตามโซนหน้าร้าน (จริง)' : 'กราฟแท่งซ้อนยอดขายรายเดือน'}
          </div>
          <div className="lg-card-sub">
            {isReal ? 'สีเขียว = วางขายแล้ว, สีส้ม = รอวางหลังร้าน' : 'ลาเต้ · Cold Brew · เมล็ดกาแฟ · ชุดดริป'}
          </div>
        </div>
        <button type="button" className="lg-action-btn" onClick={() => onOpenModal('scanner_catalog')}>
          คลังราคาสินค้า
        </button>
      </div>
      <div className="relative flex-1 min-h-[200px]">
        {isReal ? (
          realInv.zones.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 text-center py-14 text-xs text-[var(--lg-ink-muted)]">
              <span>ยังไม่มีรายการสินค้าหลังร้าน</span>
              <button type="button" className="lg-btn-solid" onClick={onNewShelf}>
                <Plus className="w-3.5 h-3.5" /> เพิ่มของรอวางขาย
              </button>
            </div>
          ) : (
            <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full h-full">
              {realInv.zones.slice(0, 6).map((z, i) => {
                const bw = iw / Math.max(1, Math.min(6, realInv.zones.length));
                const hOn = (z.onShelf / maxZone) * ih;
                const hBack = (z.backstock / maxZone) * ih;
                return (
                  <g key={z.name}>
                    <rect
                      x={pl + i * bw + bw * 0.22}
                      y={ready ? pt + ih - hOn : pt + ih}
                      width={bw * 0.56}
                      height={ready ? hOn : 0}
                      rx={4}
                      fill="#10b981"
                      style={{ transition: `all 0.6s cubic-bezier(0.22,1,0.36,1) ${i * 35}ms` }}
                    />
                    <rect
                      x={pl + i * bw + bw * 0.22}
                      y={ready ? pt + ih - hOn - hBack : pt + ih}
                      width={bw * 0.56}
                      height={ready ? Math.max(0, hBack - 1) : 0}
                      rx={4}
                      fill="#f59e0b"
                      style={{ transition: `all 0.6s cubic-bezier(0.22,1,0.36,1) ${i * 35 + 25}ms` }}
                    />
                    <text x={pl + i * bw + bw * 0.5} y={ch - 10} textAnchor="middle" fontSize={10} fill="var(--lg-axis)">
                      {z.name}
                    </text>
                  </g>
                );
              })}
            </svg>
          )
        ) : (
          <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full h-full">
            {[0, 125, 250, 375, 500].map((v) => {
              const gy = pt + ih - (v / 500) * ih;
              return (
                <g key={v}>
                  <line x1={pl} y1={gy} x2={cw - 12} y2={gy} stroke="var(--lg-grid)" strokeWidth={1} />
                  <text x={pl - 6} y={gy + 4} textAnchor="end" fontSize={10} fill="var(--lg-axis)">
                    {v}
                  </text>
                </g>
              );
            })}
            {mLabels.map((ml, i) => {
              const bw = iw / 6;
              let curBottom = pt + ih;
              return (
                <g key={ml}>
                  {sData[i].map((val, k) => {
                    const h = (val / 500) * ih;
                    const y = curBottom - h;
                    curBottom = y;
                    return (
                      <rect
                        key={k}
                        x={pl + i * bw + bw * 0.22}
                        y={ready ? y : pt + ih}
                        width={bw * 0.56}
                        height={ready ? Math.max(0, h - 1) : 0}
                        rx={3}
                        fill={sCols[k]}
                        style={{ transition: `all 0.65s cubic-bezier(0.22,1,0.36,1) ${i * 35 + k * 20}ms` }}
                      />
                    );
                  })}
                  <text x={pl + i * bw + bw * 0.5} y={ch - 10} textAnchor="middle" fontSize={11} fill="var(--lg-axis)">
                    {ml}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </section>
  );

  const stockCard = (
    <section {...c(5, 'lg:col-span-4 min-h-[250px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <Boxes className="w-4 h-4" />
            {isReal ? 'รายการของรอวางและสต็อกจริง' : 'สต็อกสินค้า'}
          </div>
          <div className="lg-card-sub">หลังร้านรอวางจริง: {realInv.backstockCnt} รายการ</div>
        </div>
        <div className="flex gap-1.5">
          <button type="button" className="lg-action-btn" onClick={onNewShelf}>
            <Plus className="w-3 h-3" /> เพิ่ม
          </button>
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('shelf')}>
            จัดการ
          </button>
        </div>
      </div>
      <div className="lg-scroll">
        {isReal && shelfItems.length === 0 ? (
          <div className="text-center text-xs text-[var(--lg-ink-muted)] py-10">
            ยังไม่มีของรอวาง กด + เพิ่ม เพื่อบันทึกสินค้าเข้าหลังร้าน
          </div>
        ) : (
          <table className="lg-table min-w-[280px]">
            <thead>
              <tr>
                <th>สินค้า</th>
                <th className="text-right">จำนวน</th>
                <th className="text-right">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {isReal
                ? shelfItems.slice(0, 10).map((it) => (
                    <tr key={it.id}>
                      <td className="font-semibold text-[11.5px]">
                        <div>{it.name}</div>
                        <div className="text-[10px] text-[var(--lg-ink-muted)] font-normal">{it.shelfZone}</div>
                      </td>
                      <td className="text-right tabular-nums whitespace-nowrap">
                        {it.quantity} {it.unit}
                      </td>
                      <td className="text-right">
                        <Pill tone={it.status === 'on_shelf' ? 'green' : it.priority === 'urgent' ? 'red' : 'amber'}>
                          {it.status === 'on_shelf' ? 'วางแล้ว' : it.priority === 'urgent' ? 'ด่วน' : 'รอวาง'}
                        </Pill>
                      </td>
                    </tr>
                  ))
                : (
                  <>
                    {DEMO_PRODUCTS.map((p) => (
                      <tr key={p.id}>
                        <td className="font-semibold text-[11.5px]">{p.name}</td>
                        <td className="text-right tabular-nums whitespace-nowrap">{p.stock} {p.unit}</td>
                        <td className="text-right">
                          <Pill tone={p.status === 'พอ' ? 'green' : 'red'}>{p.status}</Pill>
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td className="font-semibold text-[11.5px]">นมโอ๊ต Barista 1L</td>
                      <td className="text-right tabular-nums whitespace-nowrap">24 กล่อง</td>
                      <td className="text-right"><Pill tone="green">พอ</Pill></td>
                    </tr>
                    <tr>
                      <td className="font-semibold text-[11.5px]">แก้วใส PET 16oz</td>
                      <td className="text-right tabular-nums whitespace-nowrap">140 ใบ</td>
                      <td className="text-right"><Pill tone="red">สั่งเพิ่ม</Pill></td>
                    </tr>
                  </>
                )}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );

  const reviewCard = (
    <section {...c(6, 'lg:col-span-3 min-h-[240px]')}>
      <div className="lg-card-head">
        <div className="lg-card-title">
          <Star className="w-4 h-4" />
          {isReal ? 'ความพร้อมหน้าร้านจริง' : 'รีวิวและอัตราคืนสินค้า'}
        </div>
      </div>
      {isReal ? (
        <div className="flex flex-col flex-1 gap-3">
          <div className="text-center my-2">
            <div className="text-[36px] font-bold leading-none tabular-nums">
              <CountUpNumber value={realInv.readinessPct} suffix="%" />
            </div>
            <div className="lg-card-sub mt-1">
              วางขายแล้ว {realInv.onShelfCnt} / {shelfItems.length} รายการ
            </div>
          </div>
          <AnimatedBar pct={realInv.readinessPct} color="#10b981" ready={ready} />
          <div className="space-y-2 text-xs">
            <div className="flex justify-between px-3 py-2 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)]">
              <span>สินค้าในคลังราคา</span>
              <strong className="tabular-nums">{catalog.length}</strong>
            </div>
            <div className="flex justify-between px-3 py-2 rounded-xl bg-[var(--lg-amber-bg)]">
              <span>ของด่วนรอวาง</span>
              <strong className="tabular-nums text-[var(--lg-amber)]">{realInv.urgentCnt}</strong>
            </div>
          </div>
          <button type="button" className="lg-btn-soft w-full mt-auto" onClick={() => onOpenModal('scanner_catalog')}>
            <Plus className="w-3.5 h-3.5" /> เพิ่มสินค้าคลังราคา
          </button>
        </div>
      ) : (
        <>
          <div className="text-center my-2">
            <div className="text-[38px] font-bold leading-none tabular-nums">
              <CountUpNumber value={4.86} decimals={2} />
            </div>
            <div className="lg-card-sub mt-1">จาก 1,248 รีวิวลูกค้าจริง</div>
          </div>
          <div className="space-y-2.5 my-4">
            {[
              [5, 82],
              [4, 13],
              [3, 3],
              [2, 1],
              [1, 1],
            ].map(([st, pct]) => (
              <div key={st} className="flex items-center gap-2 text-[11px]">
                <span className="w-5 font-bold flex items-center gap-0.5">
                  {st}
                  <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                </span>
                <div className="flex-1">
                  <AnimatedBar pct={pct} color="#f59e0b" ready={ready} />
                </div>
                <span className="w-7 text-right tabular-nums">{pct}%</span>
              </div>
            ))}
          </div>
          <div className="mt-auto p-3 rounded-2xl bg-[var(--lg-emerald-bg)] text-center">
            <div className="text-[11px] font-semibold text-[var(--lg-emerald)]">อัตราคืนสินค้า (Return Rate)</div>
            <div className="text-2xl font-bold text-[var(--lg-emerald)] tabular-nums">
              <CountUpNumber value={0.42} decimals={2} suffix="%" />
            </div>
          </div>
        </>
      )}
    </section>
  );

  if (layoutMode === 'webgl-desktop') {
    return (
      <>
        {topProductCards}
        {chartCard}
        {stockCard}
        {reviewCard}
      </>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">{topProductCards}</div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
        {chartCard}
        {stockCard}
        {reviewCard}
      </div>
    </div>
  );
});

export const AiAgentsLiquidPage: React.FC<LiquidSharedProps> = React.memo(({
  layoutMode,
  cardRects,
  visible,
  dataMode,
  transactions,
  credits,
  shelfItems,
  catalog,
  aiLogs,
  aiStatusLabel,
  onOpenModal,
}) => {
  const ready = useAnimatedMount();
  const isReal = dataMode === 'real';

  const realActivity = useMemo(() => {
    const last7 = getLastNDates(7);
    const counts = last7.map(
      (d) =>
        transactions.filter((t) => t.date === d).length +
        credits.filter((c) => c.date === d).length +
        shelfItems.filter((s) => s.addedDate === d).length,
    );
    const totalSaved = transactions.length + credits.length + shelfItems.length + catalog.length;
    const scanLogs = aiLogs.filter((l) => l.agent === 'น้องดาว').length;
    const stockLogs = aiLogs.filter((l) => l.agent === 'น้องคั่ว').length + shelfItems.length;
    const accLogs = aiLogs.filter((l) => l.agent === 'น้องบัญชี').length + credits.length;
    return {
      labels: last7.map(shortDateLabel),
      counts,
      totalSaved,
      scanLogs,
      stockLogs,
      accLogs,
    };
  }, [transactions, credits, shelfItems, catalog, aiLogs]);

  const agents = [
    {
      name: 'น้องดาว',
      role: 'สแกนรูปสินค้า + คิดเงินหน้าร้าน',
      done: isReal ? realActivity.scanLogs : 148,
      col: '#0ea5e9',
      label: 'สแกนรูปคิดเงิน',
      target: 'scanner' as const,
    },
    {
      name: 'น้องคั่ว',
      role: 'เช็กสต็อก + แจ้งของรอวางขาย',
      done: isReal ? realActivity.stockLogs : 64,
      col: '#f59e0b',
      label: 'เช็กของรอวาง',
      target: 'shelf' as const,
    },
    {
      name: 'น้องบัญชี',
      role: 'อ่านรูปสมุดเซ็นของ + สร้าง PDF พาสเทล',
      done: isReal ? realActivity.accLogs : 92,
      col: '#10b981',
      label: 'ถ่ายรูปบันทึกเซ็นของ',
      target: 'scanner_credit' as const,
    },
  ];

  const dLabels = isReal ? realActivity.labels : ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];
  const dVals = isReal ? realActivity.counts : [184, 212, 198, 246, 268, 304, 290];
  const cw = 548;
  const ch = 198;
  const pl = 34;
  const pt = 14;
  const pb = 26;
  const iw = cw - pl - 12;
  const ih = ch - pt - pb;
  const maxV = Math.max(...dVals, 1);
  const bw = iw / 7;

  const c = (idx: number, extra = '') => getCardProps(layoutMode, visible, cardRects[idx], extra);

  const agentCards = agents.map((ag, i) => (
    <section key={ag.name} {...c(i, 'min-h-[168px]')}>
      <div className="lg-card-head">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
            style={{ background: ag.col }}
          >
            <Bot className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-bold leading-tight">{ag.name}</div>
            <div className="text-[11px] text-[var(--lg-ink-muted)] truncate">{ag.role}</div>
          </div>
        </div>
        <Pill tone={aiStatusLabel.includes('พร้อม') || !isReal ? 'green' : 'amber'}>
          <span className="lg-pulse-dot" />
          {isReal ? (aiStatusLabel.includes('พร้อม') ? 'พร้อมใช้' : 'รอตั้งค่า') : 'ทำงานอยู่'}
        </Pill>
      </div>
      <div className="flex items-baseline gap-2 my-2">
        <span className="text-[28px] font-bold tabular-nums">
          <CountUpNumber value={ag.done} />
        </span>
        <span className="text-xs text-[var(--lg-ink-muted)]">
          {isReal ? 'รายการจริงที่ดูแล' : 'งานสำเร็จวันนี้'}
        </span>
      </div>
      <button type="button" className="lg-btn-soft w-full mt-auto" onClick={() => onOpenModal(ag.target)}>
        {ag.label}
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </section>
  ));

  const logCard = (
    <section {...c(3, 'md:col-span-2 lg:col-span-5 min-h-[240px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <Clock className="w-4 h-4" />
            บันทึกการทำงาน Live
          </div>
          <div className="lg-card-sub">
            {isReal ? 'บันทึกเฉพาะรายการจริงที่คุณเพิ่มในเครื่องนี้' : 'บันทึกทั้งงานของ AI และรายการจริงที่คุณทำ'}
          </div>
        </div>
        <Pill tone="blue">Live</Pill>
      </div>
      <div className="lg-scroll space-y-2">
        {aiLogs.length === 0 ? (
          <div className="text-center text-xs text-[var(--lg-ink-muted)] py-10">
            ยังไม่มีกิจกรรม เริ่มเพิ่มรายการหรือสแกนรูป AI เพื่อดูบันทึกแบบ Live
          </div>
        ) : (
          aiLogs.map((log, i) => (
            <div
              key={`${log.time}-${i}`}
              className="flex gap-2.5 px-3 py-2.5 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)] text-xs"
            >
              <span className="font-bold text-[var(--lg-ink-faint)] tabular-nums shrink-0">{log.time}</span>
              <div className="min-w-0 leading-relaxed">
                <span className="mr-1.5">
                  <Pill tone={log.tone}>{log.agent}</Pill>
                </span>
                {log.msg}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );

  const chartCard = (
    <section {...c(4, 'lg:col-span-7 min-h-[220px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <Sparkles className="w-4 h-4" />
            {isReal ? 'กิจกรรมจริงที่บันทึก 7 วันล่าสุด' : 'กราฟงานที่ AI ทำเสร็จ 7 วันล่าสุด'}
          </div>
          <div className="lg-card-sub">
            {isReal ? 'รวมบัญชี + สมุดเซ็นของ + ของรอวางขาย' : 'รวมทุกเอเจนต์ (ตอบแชท เช็กสต็อก สแกนรูป ทำบิล)'}
          </div>
        </div>
        <button type="button" className="lg-action-btn" onClick={() => onOpenModal('scanner')}>
          <Camera className="w-3 h-3" /> เปิดสแกนรูป AI
        </button>
      </div>
      <div className="relative flex-1 min-h-[160px]">
        <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full h-full">
          {dLabels.map((lbl, i) => {
            const h = (dVals[i] / maxV) * ih;
            const hDisp = ready ? (dVals[i] > 0 ? Math.max(6, h) : 2) : 0;
            return (
              <g key={`${lbl}-${i}`}>
                <rect
                  x={pl + i * bw + bw * 0.22}
                  y={pt + ih - hDisp}
                  width={bw * 0.56}
                  height={hDisp}
                  rx={6}
                  fill={dVals[i] === maxV && dVals[i] > 0 ? '#f59e0b' : dVals[i] > 0 ? '#0ea5e9' : 'rgba(148,163,184,0.28)'}
                  style={{ transition: `all 0.6s cubic-bezier(0.22,1,0.36,1) ${i * 30}ms` }}
                />
                <text x={pl + i * bw + bw * 0.5} y={ch - 6} textAnchor="middle" fontSize={10.5} fill="var(--lg-axis)">
                  {lbl}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );

  const colabCard = (
    <section {...c(5, 'lg:col-span-7 min-h-[180px]')}>
      <div className="lg-card-head">
        <div>
          <div className="lg-card-title">
            <Clock className="w-4 h-4" />
            {isReal ? `เชื่อมต่อ AI ฟรี (${aiStatusLabel})` : 'เวลาที่ประหยัดได้ + AI ฟรี Google Colab'}
          </div>
          <div className="lg-card-sub">ประหยัดค่า API ด้วย GPU T4 ฟรีบน Google Colab</div>
        </div>
        <Pill tone="green">฿0 ค่า API</Pill>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-auto">
        <div>
          <div className="text-[30px] font-bold leading-tight tabular-nums">
            <CountUpNumber
              value={isReal ? realActivity.totalSaved : 42.5}
              decimals={isReal ? 0 : 1}
              suffix={isReal ? ' รายการ' : ' ชม.'}
            />
          </div>
          <div className="lg-card-sub">
            {isReal
              ? 'ข้อมูลจริงที่เก็บปลอดภัยในเครื่องของคุณ'
              : 'ประหยัดเวลาทำงานต่อเดือน เทียบการจดและเช็กสต็อกเอง'}
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:min-w-[216px]">
          <a
            href={COLAB_NOTEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="lg-btn-solid text-center no-underline"
          >
            เปิดสมุด Google Colab ฟรี
          </a>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" className="lg-btn-soft" onClick={() => onOpenModal('settings')}>
              ตั้งค่า AI
            </button>
            <button type="button" className="lg-btn-soft" onClick={() => onOpenModal('pdf_studio')}>
              <FileText className="w-3.5 h-3.5" /> PDF พาสเทล
            </button>
          </div>
        </div>
      </div>
    </section>
  );

  if (layoutMode === 'webgl-desktop') {
    return (
      <>
        {agentCards}
        {logCard}
        {chartCard}
        {colabCard}
      </>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">{agentCards}</div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 sm:gap-4">
        {logCard}
        <div className="md:col-span-2 lg:col-span-7 flex flex-col gap-3 sm:gap-4">
          {chartCard}
          {colabCard}
        </div>
      </div>
    </div>
  );
});
