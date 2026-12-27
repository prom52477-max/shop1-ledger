import React, { useEffect, useState } from 'react';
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
import type { CreditEntry, ShelfItem, Transaction } from '../../types/shop';
import { COLAB_NOTEBOOK_URL } from '../../utils/aiVision';
import { formatBaht } from '../../utils/format';
import { LIQUID_LAYOUTS, type GlassRect } from '../webgl/liquidLayouts';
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
  visible: boolean;
  rangeDays: 7 | 30 | 90;
  dataMode: 'demo' | 'real';
  dailyGoal: number;
  transactions: Transaction[];
  credits: CreditEntry[];
  shelfItems: ShelfItem[];
  aiLogs: AiActivityItem[];
  onOpenModal: (target: 'credits' | 'shelf' | 'ledger' | 'scanner' | 'scanner_credit' | 'scanner_catalog' | 'pdf_studio' | 'settings') => void;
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

function cardStyle(r: GlassRect): React.CSSProperties {
  return {
    left: r.x,
    top: r.y,
    width: r.w,
    height: r.h,
    borderRadius: r.r,
  };
}

function useAnimatedMount(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 60);
    return () => window.clearTimeout(id);
  }, []);
  return ready;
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

export const OverviewLiquidPage: React.FC<LiquidSharedProps> = ({
  visible,
  rangeDays,
  dataMode,
  dailyGoal,
  transactions,
  credits,
  aiLogs,
  onOpenModal,
}) => {
  const ready = useAnimatedMount();
  const [hoverTip, setHoverTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const L = LIQUID_LAYOUTS[0];
  const isReal = dataMode === 'real';
  const f = rangeDays === 7 ? 0.25 : rangeDays === 90 ? 2.85 : 1;

  const realIncome = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const realExpense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const realCreditOwed = credits
    .filter((c) => c.status !== 'paid')
    .reduce((s, c) => s + Math.max(0, c.totalAmount - c.paidAmount), 0);

  const sales = isReal ? realIncome : Math.round(428600 * f);
  const newCust = isReal ? new Set(credits.map((c) => c.customerName)).size : Math.round(312 * f);
  const orders = isReal ? transactions.filter((t) => t.type === 'income').length : Math.round(2840 * f);
  const profit = isReal ? realIncome - realExpense : Math.round(146200 * f);

  const kpis = [
    { label: `ยอดขาย (${rangeDays} วัน)`, val: sales, pre: '฿', suf: '', delta: isReal ? 'ข้อมูลจริง' : '+14.2%', good: true, spark: [12, 16, 14, 19, 18, 24, 23, 29, 27, 33], col: '#0ea5e9' },
    { label: isReal ? 'ลูกค้าในสมุดเซ็น' : 'ลูกค้าใหม่', val: newCust, pre: '', suf: ' คน', delta: isReal ? `ค้าง ${formatBaht(realCreditOwed)}` : '+8.6%', good: !isReal || realCreditOwed === 0, spark: [8, 10, 9, 13, 12, 16, 15, 19, 21, 24], col: '#10b981' },
    { label: isReal ? 'บิลรายรับจริง' : 'ออเดอร์ทั้งหมด', val: orders, pre: '', suf: ' บิล', delta: isReal ? 'ซิงก์เครื่องนี้' : '+11.4%', good: true, spark: [40, 46, 44, 52, 55, 51, 63, 60, 71, 74], col: '#f59e0b' },
    { label: 'กำไรสุทธิ', val: profit, pre: '฿', suf: '', delta: isReal ? (profit >= 0 ? 'บวก' : 'ติดลบ') : '+18.1%', good: profit >= 0, spark: [6, 8, 9, 7, 11, 13, 12, 16, 17, 21], col: '#8b5cf6' },
  ];

  const pts = isReal
    ? Array.from({ length: 14 }, (_, i) => (i === 13 ? realIncome : 0))
    : [11.2, 12.8, 10.9, 13.4, 14.1, 16.5, 15.2, 12.4, 13.8, 14.9, 15.6, 17.8, 16.1, 13.2, 14.6, 15.9, 18.2, 19.4, 17.1, 14.8, 16.2, 23.6, 18.9, 17.4, 16.8, 18.5, 19.9, 20.4, 18.7, 21.8];
  const cw = 696;
  const ch = 224;
  const pl = 44;
  const pr = 18;
  const pt = 30;
  const pb = 28;
  const iw = cw - pl - pr;
  const ih = ch - pt - pb;
  const maxV = Math.max(...pts, 10) * 1.12;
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

  const targetPct = isReal && dailyGoal > 0 ? Math.min(100, Math.round((realIncome / dailyGoal) * 100)) : 86;
  const hourly = [28, 44, 72, 92, 68, 54, 80, 62, 36];

  const cls = `lg-card ${visible ? '' : 'hidden-content'}`;

  return (
    <>
      {kpis.map((k, i) => (
        <section key={k.label} className={cls} style={cardStyle(L[i])}>
          <div className="lg-kpi-label">{k.label}</div>
          <div className="lg-kpi-val">
            <CountUpNumber value={k.val} prefix={k.pre} suffix={k.suf} animKey={rangeDays} />
          </div>
          <div className="lg-kpi-row">
            <Pill tone={k.good ? 'green' : 'amber'}>{k.delta}</Pill>
            <SparklineSvg points={k.spark} color={k.col} />
          </div>
        </section>
      ))}

      <section className={cls} style={cardStyle(L[4])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <TrendingUp className="w-4 h-4" />
              รายได้รายวัน {isReal ? '(ข้อมูลจริง)' : `(${rangeDays} วันล่าสุด)`}
            </div>
            <div className="lg-card-sub">
              {isReal ? 'กดปุ่ม บันทึกบัญชี เพื่อเพิ่มรายการจริง' : 'จุดพีคสูงสุดตรงกับวันเสาร์โปรโมชั่น Cold Brew'}
            </div>
          </div>
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('ledger')}>
            <Plus className="w-3 h-3" /> บันทึกบัญชี
          </button>
        </div>
        <div className="relative flex-1 min-h-0">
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
                    {isReal ? val : `${val}k`}
                  </text>
                </g>
              );
            })}
            <path
              d={areaD}
              fill="url(#ddRevArea)"
              style={{ opacity: ready ? 1 : 0, transition: 'opacity 0.85s ease 0.15s' }}
            />
            <path
              d={lineD}
              fill="none"
              stroke="#0284c7"
              strokeWidth={2.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={1400}
              strokeDashoffset={ready ? 0 : 1400}
              style={{ transition: 'stroke-dashoffset 1.05s cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
            <circle cx={peakPt[0]} cy={peakPt[1]} r={9} fill="rgba(245,158,11,0.28)" />
            <circle cx={peakPt[0]} cy={peakPt[1]} r={5} fill="#f59e0b" stroke="#fff" strokeWidth={2} />
            <g transform={`translate(${Math.min(cw - 134, Math.max(pl, peakPt[0] - 58))}, ${Math.max(0, peakPt[1] - 32)})`}>
              <rect width={116} height={22} rx={11} fill="#0f2544" />
              <text x={58} y={14.5} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#fff">
                พีค {isReal ? formatBaht(pts[peakIdx]) : `฿${(pts[peakIdx] * 1000).toLocaleString('th-TH')}`}
              </text>
            </g>
            {xy.map((p, i) => (
              <circle
                key={i}
                cx={p[0]}
                cy={p[1]}
                r={9}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() =>
                  setHoverTip({
                    x: p[0],
                    y: p[1],
                    text: isReal
                      ? `รายการ #${i + 1}: ${formatBaht(pts[i])}`
                      : `วันที่ ${i + 1}: ฿${(pts[i] * 1000).toLocaleString('th-TH')}`,
                  })
                }
                onMouseLeave={() => setHoverTip(null)}
              />
            ))}
          </svg>
          {hoverTip && (
            <div
              className="pointer-events-none absolute px-2.5 py-1 rounded-lg bg-[#0f1c2e]/92 text-white text-[11px] font-semibold whitespace-nowrap shadow-lg"
              style={{ left: Math.min(540, Math.max(0, hoverTip.x - 45)), top: Math.max(0, hoverTip.y - 34) }}
            >
              {hoverTip.text}
            </div>
          )}
        </div>
      </section>

      <section className={cls} style={cardStyle(L[5])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <Target className="w-4 h-4" />
              เป้าหมายวันนี้
            </div>
            <div className="lg-card-sub">แยกตามช่องทางขาย + แท่งรายชั่วโมง</div>
          </div>
          <Pill tone="green">{targetPct}%</Pill>
        </div>
        <div className="flex items-center gap-3.5 mb-2.5">
          <DonutSvg
            segments={[
              { val: 42, color: '#0ea5e9' },
              { val: 26, color: '#10b981' },
              { val: 20, color: '#f59e0b' },
              { val: 12, color: '#8b5cf6' },
            ]}
            size={108}
            strokeWidth={12}
            centerTop={`${targetPct}%`}
            centerSub="บรรลุเป้า"
          />
          <div className="flex-1 space-y-1.5 text-[11.5px]">
            {[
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
            ))}
          </div>
        </div>
        <div className="mt-auto">
          <div className="text-[10.5px] text-[var(--lg-ink-muted)] mb-1">ยอดขายรายชั่วโมง (08:00 - 16:00)</div>
          <svg viewBox="0 0 206 54" className="w-full h-[54px]">
            {hourly.map((v, i) => {
              const bh = Math.round((v / 100) * 44);
              return (
                <rect
                  key={i}
                  x={i * 22 + 4}
                  y={ready ? 48 - bh : 48}
                  width={14}
                  height={ready ? bh : 0}
                  rx={4}
                  fill={i === 3 ? '#f59e0b' : '#0ea5e9'}
                  opacity={i === 3 ? 1 : 0.72}
                  style={{ transition: `all 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${i * 35}ms` }}
                />
              );
            })}
          </svg>
        </div>
      </section>

      <section className={cls} style={cardStyle(L[6])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <BookOpenCheck className="w-4 h-4" />
              {isReal ? 'รายการบัญชีล่าสุด' : 'ออเดอร์ล่าสุด'}
            </div>
            <div className="lg-card-sub">
              {isReal ? 'ข้อมูลจริงจาก localStorage เครื่องนี้' : 'อัปเดตล่าสุดเมื่อสักครู่'}
            </div>
          </div>
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('credits')}>
            เปิดสมุดเซ็นของ
          </button>
        </div>
        <div className="lg-scroll">
          {isReal && transactions.length === 0 ? (
            <div className="text-center text-xs text-[var(--lg-ink-muted)] py-10">
              ยังไม่มีรายการจริง กดปุ่ม บันทึกบัญชี หรือ สแกนรูป AI เพื่อเริ่มต้น
            </div>
          ) : (
            <table className="lg-table">
              <thead>
                <tr>
                  <th>เวลา/รหัส</th>
                  <th>ลูกค้า / รายการ</th>
                  <th>ช่องทาง</th>
                  <th className="text-right">ยอดเงิน</th>
                  <th className="text-right">สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {(isReal
                  ? transactions.slice(0, 5).map((t) => ({
                      id: t.time,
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
                      <td className="tabular-nums font-semibold text-[var(--lg-ink-muted)]">{o.id}</td>
                      <td className="font-semibold">{o.customer}</td>
                      <td>{o.channel}</td>
                      <td className="text-right tabular-nums font-bold">{formatBaht(o.total)}</td>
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

      <section className={cls} style={cardStyle(L[7])}>
        <div className="lg-card-head">
          <div className="lg-card-title">
            <MapPin className="w-4 h-4" />
            ยอดขายตามภาค
          </div>
        </div>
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
      </section>

      <section className={cls} style={cardStyle(L[8])}>
        <div className="lg-card-head">
          <div className="lg-card-title">
            <Sparkles className="w-4 h-4" />
            ผู้ช่วย AI วันนี้
          </div>
          <span className="lg-pulse-dot" title="ทำงานอยู่" />
        </div>
        <div className="lg-kpi-val">
          <CountUpNumber value={148 + aiLogs.length} suffix=" ข้อความ" />
        </div>
        <div className="lg-card-sub mb-3">ตอบแชทและช่วยคิดบิลอัตโนมัติ (ประหยัดเวลา 6.4 ชม.)</div>
        <div className="mt-auto space-y-1.5">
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
    </>
  );
};

export const CustomersLiquidPage: React.FC<LiquidSharedProps> = ({
  visible,
  credits,
  onOpenModal,
}) => {
  const ready = useAnimatedMount();
  const L = LIQUID_LAYOUTS[1];
  const cls = `lg-card ${visible ? '' : 'hidden-content'}`;
  const unpaidSum = credits
    .filter((c) => c.status !== 'paid')
    .reduce((s, c) => s + Math.max(0, c.totalAmount - c.paidAmount), 0);
  const unpaidCnt = credits.filter((c) => c.status !== 'paid').length;

  const days = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];
  const hours = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '21:00'];
  const heat = [
    [1, 3, 4, 5, 3, 2, 2, 1],
    [1, 3, 5, 4, 3, 3, 2, 1],
    [2, 4, 4, 5, 3, 2, 3, 1],
    [1, 3, 5, 5, 4, 3, 2, 1],
    [2, 4, 5, 5, 4, 4, 3, 2],
    [3, 5, 5, 4, 5, 5, 4, 2],
    [2, 5, 4, 4, 4, 4, 3, 2],
  ];
  const hCols = [
    'rgba(14,165,233,0.13)',
    'rgba(14,165,233,0.30)',
    'rgba(14,165,233,0.50)',
    'rgba(14,165,233,0.74)',
    'rgba(245,158,11,0.90)',
  ];

  return (
    <>
      {[
        { label: 'ลูกค้าทั้งหมด', val: 4820, pre: '', suf: ' คน', dec: 0, delta: '+12.4%', tone: 'green' as const, spark: [10, 13, 12, 16, 18, 22, 25], col: '#0ea5e9' },
        { label: 'อัตราซื้อซ้ำ', val: 64.5, pre: '', suf: '%', dec: 1, delta: '+3.2%', tone: 'green' as const, spark: [50, 53, 55, 58, 60, 62, 64], col: '#10b981' },
        { label: 'ยอดสมุดเซ็นค้างจ่าย', val: unpaidSum, pre: '฿', suf: '', dec: 0, delta: `${unpaidCnt} รายการ`, tone: unpaidSum > 0 ? ('amber' as const) : ('green' as const), spark: [2, 4, 3, 5, 4, 6, 3], col: '#f59e0b' },
        { label: 'คะแนนความพึงพอใจ', val: 4.88, pre: '', suf: ' / 5', dec: 2, delta: 'ดีเยี่ยม', tone: 'blue' as const, spark: [4.6, 4.7, 4.75, 4.8, 4.82, 4.85, 4.88], col: '#8b5cf6' },
      ].map((k, i) => (
        <section key={k.label} className={cls} style={cardStyle(L[i])}>
          <div className="lg-kpi-label">{k.label}</div>
          <div className="lg-kpi-val">
            <CountUpNumber value={k.val} prefix={k.pre} suffix={k.suf} decimals={k.dec} />
          </div>
          <div className="lg-kpi-row">
            <Pill tone={k.tone}>{k.delta}</Pill>
            <SparklineSvg points={k.spark} color={k.col} />
          </div>
        </section>
      ))}

      <section className={cls} style={cardStyle(L[4])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <MapPin className="w-4 h-4" />
              แผนที่ออเดอร์ประเทศไทย
            </div>
            <div className="lg-card-sub">สีจุดตามความหนาแน่นออเดอร์ (ส้ม = สูงสุด)</div>
          </div>
          <Pill tone="amber">3 เมืองหลัก</Pill>
        </div>
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <DottedThailandMapSvg />
        </div>
      </section>

      <section className={cls} style={cardStyle(L[5])}>
        <div className="lg-card-head">
          <div className="lg-card-title">
            <TrendingUp className="w-4 h-4" />
            จังหวัดยอดนิยม
          </div>
        </div>
        <div className="space-y-3.5 mt-1">
          {[
            ['เชียงใหม่', 38, '#f59e0b'],
            ['กรุงเทพมหานคร', 29, '#0ea5e9'],
            ['ขอนแก่น', 19, '#10b981'],
            ['นนทบุรี', 8, '#8b5cf6'],
            ['เชียงราย', 6, '#64748b'],
          ].map(([n, p, c]) => (
            <div key={String(n)} className="space-y-1">
              <div className="flex justify-between text-[11.5px]">
                <span className="font-semibold">{n}</span>
                <span className="font-bold tabular-nums">{p}%</span>
              </div>
              <AnimatedBar pct={Math.min(100, Number(p) * 2.2)} color={String(c)} ready={ready} />
            </div>
          ))}
        </div>
      </section>

      <section className={cls} style={cardStyle(L[6])}>
        <div className="lg-card-head">
          <div className="lg-card-title">
            <Users className="w-4 h-4" />
            ช่องทางที่ลูกค้ามา
          </div>
        </div>
        <div className="flex items-center gap-3 my-auto">
          <DonutSvg
            segments={[
              { val: 38, color: '#0ea5e9' },
              { val: 28, color: '#10b981' },
              { val: 21, color: '#f59e0b' },
              { val: 13, color: '#8b5cf6' },
            ]}
            size={122}
            strokeWidth={14}
            centerTop="100%"
            centerSub="ลูกค้า"
          />
          <div className="space-y-2 text-[11.5px]">
            {[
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

      <section className={cls} style={cardStyle(L[7])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <Clock className="w-4 h-4" />
              ช่วงเวลาสั่งซื้อ (Heatmap 7 วัน x 06:00 - 21:00)
            </div>
            <div className="lg-card-sub">ช่วงพีคคือ 08:00-12:00 วันเสาร์-อาทิตย์ และพักเที่ยงวันธรรมดา</div>
          </div>
          <div className="flex gap-1.5">
            <button type="button" className="lg-action-btn" onClick={() => onOpenModal('credits')}>
              <BookOpenCheck className="w-3 h-3" /> สมุดเซ็นของ
            </button>
            <button type="button" className="lg-action-btn" onClick={() => onOpenModal('pdf_studio')}>
              <FileText className="w-3 h-3" /> สร้าง PDF พาสเทล
            </button>
          </div>
        </div>
        <div className="grid grid-cols-[36px_repeat(8,1fr)] gap-1.5 items-center my-auto">
          <div />
          {hours.map((h) => (
            <div key={h} className="text-center text-[10px] text-[var(--lg-ink-faint)] tabular-nums">
              {h}
            </div>
          ))}
          {days.map((d, r) => (
            <React.Fragment key={d}>
              <div className="text-[11px] font-semibold text-[var(--lg-ink-2)]">{d}</div>
              {heat[r].map((lvl, c) => (
                <div
                  key={`${r}-${c}`}
                  title={`${d} ${hours[c]}: ระดับ ${lvl}/5`}
                  className="h-[22px] rounded-[5px] transition-transform hover:scale-110"
                  style={{ background: hCols[lvl - 1] }}
                />
              ))}
            </React.Fragment>
          ))}
        </div>
      </section>
    </>
  );
};

export const FinanceLiquidPage: React.FC<LiquidSharedProps> = ({
  visible,
  credits,
  onOpenModal,
}) => {
  const ready = useAnimatedMount();
  const L = LIQUID_LAYOUTS[2];
  const cls = `lg-card ${visible ? '' : 'hidden-content'}`;
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const inc = [310, 335, 360, 348, 390, 415, 402, 428, 445, 462, 488, 512];
  const exp = [212, 224, 230, 228, 248, 260, 256, 271, 268, 284, 296, 304];
  const cw = 716;
  const ch = 264;
  const pl = 42;
  const pt = 20;
  const pb = 28;
  const iw = cw - pl - 14;
  const ih = ch - pt - pb;
  const maxV = 560;
  const gw = iw / 12;

  const realCreditOwed = credits
    .filter((c) => c.status !== 'paid')
    .reduce((s, c) => s + Math.max(0, c.totalAmount - c.paidAmount), 0);

  const exps = [
    { name: 'เมล็ดกาแฟและนม', val: 38, color: '#0ea5e9' },
    { name: 'พนักงาน', val: 27, color: '#10b981' },
    { name: 'ค่าเช่าและน้ำไฟ', val: 19, color: '#f59e0b' },
    { name: 'บรรจุภัณฑ์/เดลิเวอรี', val: 11, color: '#8b5cf6' },
    { name: 'การตลาด', val: 5, color: '#f43f5e' },
  ];

  const budgets = [
    { n: 'เมล็ดกาแฟสด', used: 118, cap: 110 },
    { n: 'เงินเดือนพนักงาน', used: 82, cap: 85 },
    { n: 'ค่าเช่าและสาธารณูปโภค', used: 56, cap: 60 },
    { n: 'แพ็กเกจจิ้งและถุง', used: 39, cap: 32 },
    { n: 'โฆษณาออนไลน์', used: 15, cap: 22 },
  ];

  return (
    <>
      <section className={cls} style={cardStyle(L[0])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <Wallet className="w-4 h-4" />
              กระแสเงินสด 12 เดือน (รายรับ vs รายจ่าย)
            </div>
            <div className="lg-card-sub">สีฟ้า = รายรับรวม, สีส้ม = รายจ่ายรวม (หน่วย: พันบาท)</div>
          </div>
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('ledger')}>
            <Plus className="w-3 h-3" /> บันทึกรายรับ-รายจ่าย
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full h-full">
            {[0, 140, 280, 420, 560].map((v) => {
              const gy = pt + ih - (v / maxV) * ih;
              return (
                <g key={v}>
                  <line x1={pl} y1={gy} x2={cw - 14} y2={gy} stroke="var(--lg-grid)" strokeWidth={1} />
                  <text x={pl - 6} y={gy + 4} textAnchor="end" fontSize={10} fill="var(--lg-axis)">
                    {v}k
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
                    style={{ transition: `all 0.72s cubic-bezier(0.22,1,0.36,1) ${i * 25}ms` }}
                  />
                  <rect
                    x={gx + gw * 0.37}
                    y={ready ? pt + ih - h2 : pt + ih}
                    width={gw * 0.34}
                    height={ready ? h2 : 0}
                    rx={4}
                    fill="#f59e0b"
                    style={{ transition: `all 0.72s cubic-bezier(0.22,1,0.36,1) ${i * 25 + 40}ms` }}
                  />
                  <text x={gx + gw * 0.36} y={ch - 8} textAnchor="middle" fontSize={10.5} fill="var(--lg-axis)">
                    {m}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      <section className={cls} style={cardStyle(L[1])}>
        <div className="lg-card-head">
          <div className="lg-card-title">
            <TrendingUp className="w-4 h-4" />
            เงินในบัญชีและสภาพคล่อง
          </div>
          <Pill tone="green">พร้อมใช้</Pill>
        </div>
        <div className="lg-kpi-label">ยอดเงินคงเหลือรวม</div>
        <div className="text-[32px] font-bold tabular-nums leading-tight mt-1 mb-3.5">
          <CountUpNumber value={1284500} prefix="฿" />
        </div>
        <div className="space-y-2.5 text-[12.5px]">
          <div className="flex justify-between px-3 py-2.5 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)]">
            <span>ธนาคารกสิกรไทย (บัญชีหลัก)</span>
            <strong className="tabular-nums">฿968,200</strong>
          </div>
          <div className="flex justify-between px-3 py-2.5 rounded-xl bg-[var(--lg-pill-bg)] border border-[var(--lg-line)]">
            <span>เงินสดหน้าร้าน + PromptPay</span>
            <strong className="tabular-nums">฿316,300</strong>
          </div>
          <div className="flex justify-between px-3 py-2.5 rounded-xl bg-[var(--lg-amber-bg)]">
            <span>ลูกหนี้สมุดเซ็นของ (จริง)</span>
            <strong className="tabular-nums text-[var(--lg-amber)]">{formatBaht(realCreditOwed)}</strong>
          </div>
        </div>
        <button type="button" className="lg-btn-soft w-full mt-auto" onClick={() => onOpenModal('ledger')}>
          เปิดสมุดบัญชีรายรับ-รายจ่ายเต็ม
        </button>
      </section>

      <section className={cls} style={cardStyle(L[2])}>
        <div className="lg-card-head">
          <div className="lg-card-title">
            <Target className="w-4 h-4" />
            สัดส่วนค่าใช้จ่าย
          </div>
        </div>
        <div className="flex justify-center my-2">
          <DonutSvg segments={exps} size={156} strokeWidth={18} centerTop="฿304k" centerSub="เดือนนี้" />
        </div>
        <div className="space-y-2 mt-auto text-[12px]">
          {exps.map((e) => (
            <div key={e.name} className="flex justify-between">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: e.color }} />
                {e.name}
              </span>
              <strong className="tabular-nums">{e.val}%</strong>
            </div>
          ))}
        </div>
      </section>

      <section className={cls} style={cardStyle(L[3])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <FileText className="w-4 h-4" />
              ใบแจ้งหนี้ B2B
            </div>
            <div className="lg-card-sub">ลูกค้าร้านค้า/องค์กรที่สั่งเมล็ดกาแฟรายเดือน</div>
          </div>
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('pdf_studio')}>
            ใบแจ้งยอด PDF
          </button>
        </div>
        <div className="lg-scroll">
          <table className="lg-table">
            <thead>
              <tr>
                <th>เลขที่</th>
                <th>บริษัท</th>
                <th>ครบกำหนด</th>
                <th className="text-right">ยอด</th>
                <th className="text-right">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_B2B.map((inv) => {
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
        </div>
      </section>

      <section className={cls} style={cardStyle(L[4])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <Wallet className="w-4 h-4" />
              งบประมาณเดือนนี้
            </div>
            <div className="lg-card-sub">หมวดที่เกินงบแสดงเป็นสีแดง</div>
          </div>
        </div>
        <div className="space-y-4 mt-2">
          {budgets.map((b) => {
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
      </section>
    </>
  );
};

export const ProductsLiquidPage: React.FC<LiquidSharedProps> = ({
  visible,
  shelfItems,
  onOpenModal,
}) => {
  const ready = useAnimatedMount();
  const L = LIQUID_LAYOUTS[3];
  const cls = `lg-card ${visible ? '' : 'hidden-content'}`;
  const backstockCnt = shelfItems.filter((s) => s.status === 'backstock').length;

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
  const ch = 350;
  const pl = 38;
  const pb = 28;
  const pt = 14;
  const iw = cw - pl - 12;
  const ih = ch - pt - pb;
  const maxS = 500;
  const bw = iw / 6;

  return (
    <>
      {DEMO_PRODUCTS.map((p, i) => (
        <section key={p.id} className={cls} style={cardStyle(L[i])}>
          <div className="w-full h-[112px] rounded-2xl flex items-center justify-center bg-[var(--lg-art-bg)] border border-[var(--lg-line)] mb-2.5">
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
      ))}

      <section className={cls} style={cardStyle(L[4])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <Boxes className="w-4 h-4" />
              กราฟแท่งซ้อนยอดขายรายเดือน
            </div>
            <div className="lg-card-sub">ลาเต้ · Cold Brew · เมล็ดกาแฟ · ชุดดริป</div>
          </div>
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('scanner_catalog')}>
            คลังราคาสินค้า
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full h-full">
            {[0, 125, 250, 375, 500].map((v) => {
              const gy = pt + ih - (v / maxS) * ih;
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
              let curBottom = pt + ih;
              return (
                <g key={ml}>
                  {sData[i].map((val, k) => {
                    const h = (val / maxS) * ih;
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
                        style={{ transition: `all 0.72s cubic-bezier(0.22,1,0.36,1) ${i * 40 + k * 25}ms` }}
                      />
                    );
                  })}
                  <text x={pl + i * bw + bw * 0.5} y={ch - 8} textAnchor="middle" fontSize={11} fill="var(--lg-axis)">
                    {ml}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      <section className={cls} style={cardStyle(L[5])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <Boxes className="w-4 h-4" />
              สต็อกสินค้า
            </div>
            <div className="lg-card-sub">หลังร้านรอวางจริง: {backstockCnt} รายการ</div>
          </div>
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('shelf')}>
            ของรอวางขาย
          </button>
        </div>
        <div className="lg-scroll">
          <table className="lg-table">
            <thead>
              <tr>
                <th>สินค้า</th>
                <th className="text-right">คงเหลือ</th>
                <th className="text-right">สถานะ</th>
              </tr>
            </thead>
            <tbody>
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
            </tbody>
          </table>
        </div>
      </section>

      <section className={cls} style={cardStyle(L[6])}>
        <div className="lg-card-head">
          <div className="lg-card-title">
            <Star className="w-4 h-4" />
            รีวิวและอัตราคืนสินค้า
          </div>
        </div>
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
      </section>
    </>
  );
};

export const AiAgentsLiquidPage: React.FC<LiquidSharedProps> = ({
  visible,
  aiLogs,
  onOpenModal,
}) => {
  const ready = useAnimatedMount();
  const L = LIQUID_LAYOUTS[4];
  const cls = `lg-card ${visible ? '' : 'hidden-content'}`;
  const agents = [
    { name: 'น้องดาว', role: 'ตอบแชทลูกค้า + คิดเงินหน้าเคาน์เตอร์', done: 148, col: '#0ea5e9', label: 'สแกนรูปคิดเงิน', target: 'scanner' as const },
    { name: 'น้องคั่ว', role: 'เช็กสต็อก + แจ้งของรอวางขาย', done: 64, col: '#f59e0b', label: 'เช็กของรอวาง', target: 'shelf' as const },
    { name: 'น้องบัญชี', role: 'ทำบิล + อ่านรูปสมุดเซ็นของ + สร้าง PDF', done: 92, col: '#10b981', label: 'ถ่ายรูปบันทึกเซ็นของ', target: 'scanner_credit' as const },
  ];

  const dLabels = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];
  const dVals = [184, 212, 198, 246, 268, 304, 290];
  const cw = 548;
  const ch = 198;
  const pl = 34;
  const pt = 14;
  const pb = 26;
  const iw = cw - pl - 12;
  const ih = ch - pt - pb;
  const maxV = 340;
  const bw = iw / 7;

  return (
    <>
      {agents.map((ag, i) => (
        <section key={ag.name} className={cls} style={cardStyle(L[i])}>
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
            <Pill tone="green">
              <span className="lg-pulse-dot" />
              ทำงานอยู่
            </Pill>
          </div>
          <div className="flex items-baseline gap-2 my-2.5">
            <span className="text-[28px] font-bold tabular-nums">
              <CountUpNumber value={ag.done} />
            </span>
            <span className="text-xs text-[var(--lg-ink-muted)]">งานสำเร็จวันนี้</span>
          </div>
          <button type="button" className="lg-btn-soft w-full mt-auto" onClick={() => onOpenModal(ag.target)}>
            {ag.label}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      ))}

      <section className={cls} style={cardStyle(L[3])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <Clock className="w-4 h-4" />
              บันทึกการทำงาน Live
            </div>
            <div className="lg-card-sub">บันทึกทั้งงานของ AI และรายการจริงที่คุณทำ</div>
          </div>
          <Pill tone="blue">Live</Pill>
        </div>
        <div className="lg-scroll space-y-2">
          {aiLogs.map((log, i) => (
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
          ))}
        </div>
      </section>

      <section className={cls} style={cardStyle(L[4])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <Sparkles className="w-4 h-4" />
              กราฟงานที่ AI ทำเสร็จ 7 วันล่าสุด
            </div>
            <div className="lg-card-sub">รวมทุกเอเจนต์ (ตอบแชท เช็กสต็อก สแกนรูป ทำบิล)</div>
          </div>
          <button type="button" className="lg-action-btn" onClick={() => onOpenModal('scanner')}>
            <Camera className="w-3 h-3" /> เปิดสแกนรูป AI
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full h-full">
            {dLabels.map((lbl, i) => {
              const h = (dVals[i] / maxV) * ih;
              return (
                <g key={lbl}>
                  <rect
                    x={pl + i * bw + bw * 0.22}
                    y={ready ? pt + ih - h : pt + ih}
                    width={bw * 0.56}
                    height={ready ? h : 0}
                    rx={6}
                    fill={i === 5 ? '#f59e0b' : '#0ea5e9'}
                    style={{ transition: `all 0.7s cubic-bezier(0.22,1,0.36,1) ${i * 35}ms` }}
                  />
                  <text x={pl + i * bw + bw * 0.5} y={ch - 6} textAnchor="middle" fontSize={11} fill="var(--lg-axis)">
                    {lbl}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      <section className={cls} style={cardStyle(L[5])}>
        <div className="lg-card-head">
          <div>
            <div className="lg-card-title">
              <Clock className="w-4 h-4" />
              เวลาที่ประหยัดได้ + AI ฟรี Google Colab
            </div>
            <div className="lg-card-sub">ประหยัดค่า API ด้วย GPU T4 ฟรีบน Google Colab</div>
          </div>
          <Pill tone="green">฿0 ค่า API</Pill>
        </div>
        <div className="flex items-center justify-between gap-4 mt-auto">
          <div>
            <div className="text-[34px] font-bold leading-tight tabular-nums">
              <CountUpNumber value={42.5} decimals={1} suffix=" ชม." />
            </div>
            <div className="lg-card-sub">ประหยัดเวลาทำงานต่อเดือน เทียบการจดและเช็กสต็อกเอง</div>
          </div>
          <div className="flex flex-col gap-2 min-w-[216px]">
            <a
              href={COLAB_NOTEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="lg-btn-solid text-center no-underline"
            >
              เปิดสมุด Google Colab ฟรี
            </a>
            <button type="button" className="lg-btn-soft" onClick={() => onOpenModal('pdf_studio')}>
              <FileText className="w-3.5 h-3.5" /> สร้าง PDF สมุดสีพาสเทล
            </button>
          </div>
        </div>
      </section>
    </>
  );
};
