import React, { useEffect, useState } from 'react';

interface CountUpNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
  animKey?: string | number;
}

export const CountUpNumber: React.FC<CountUpNumberProps> = ({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
  animKey,
}) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduced) {
      setDisplay(value);
      return undefined;
    }
    let raf = 0;
    const start = performance.now();
    const dur = 780;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(value * eased);
      if (p < 1) raf = window.requestAnimationFrame(tick);
      else setDisplay(value);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [value, animKey]);

  const txt = display.toLocaleString('th-TH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {txt}
      {suffix}
    </span>
  );
};

export const SparklineSvg: React.FC<{ points: number[]; color: string }> = ({ points, color }) => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 60);
    return () => window.clearTimeout(id);
  }, []);

  const w = 112;
  const h = 38;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points.map((v, i) => [
    (i / Math.max(1, points.length - 1)) * (w - 6) + 3,
    h - 5 - ((v - min) / span) * (h - 10),
  ]);
  const d = coords
    .map((p, i) => (i === 0 ? `M${p[0].toFixed(1)} ${p[1].toFixed(1)}` : `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`))
    .join(' ');
  const len = 260;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible" aria-hidden="true">
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={len}
        strokeDashoffset={ready ? 0 : len}
        style={{ transition: 'stroke-dashoffset 0.95s cubic-bezier(0.22, 1, 0.36, 1)' }}
      />
      <circle cx={coords[coords.length - 1][0]} cy={coords[coords.length - 1][1]} r={3.2} fill={color} />
    </svg>
  );
};

export interface DonutSegment {
  val: number;
  color: string;
}

export const DonutSvg: React.FC<{
  segments: DonutSegment[];
  size: number;
  strokeWidth: number;
  centerTop: string;
  centerSub: string;
}> = ({ segments, size, strokeWidth, centerTop, centerSub }) => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 70);
    return () => window.clearTimeout(id);
  }, []);

  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.val, 0) || 1;
  let offset = 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--lg-line)" strokeWidth={strokeWidth} />
      {segments.map((seg, idx) => {
        const frac = seg.val / total;
        const dash = Math.max(0, frac * c - 2);
        const curOff = offset;
        offset += frac * c;
        return (
          <circle
            key={idx}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
            strokeDashoffset={ready ? -curOff : c}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        );
      })}
      <text
        x={size / 2}
        y={size / 2 - 2}
        textAnchor="middle"
        fontSize={Math.round(size * 0.21)}
        fontWeight={700}
        fill="var(--lg-ink)"
        className="tabular-nums"
      >
        {centerTop}
      </text>
      <text x={size / 2} y={size / 2 + 15} textAnchor="middle" fontSize={10.5} fill="var(--lg-ink-muted)">
        {centerSub}
      </text>
    </svg>
  );
};

export const DottedThailandMapSvg: React.FC = () => {
  const rows: Array<{ y: number; x0: number; x1: number }> = [
    { y: 1, x0: 7, x1: 11 },
    { y: 2, x0: 5, x1: 13 },
    { y: 3, x0: 4, x1: 14 },
    { y: 4, x0: 4, x1: 15 },
    { y: 5, x0: 4, x1: 14 },
    { y: 6, x0: 5, x1: 13 },
    { y: 7, x0: 6, x1: 13 },
    { y: 8, x0: 6, x1: 16 },
    { y: 9, x0: 7, x1: 18 },
    { y: 10, x0: 7, x1: 20 },
    { y: 11, x0: 7, x1: 21 },
    { y: 12, x0: 7, x1: 21 },
    { y: 13, x0: 7, x1: 20 },
    { y: 14, x0: 8, x1: 20 },
    { y: 15, x0: 8, x1: 19 },
    { y: 16, x0: 8, x1: 16 },
    { y: 17, x0: 8, x1: 15 },
    { y: 18, x0: 7, x1: 14 },
    { y: 19, x0: 7, x1: 15 },
    { y: 20, x0: 8, x1: 16 },
    { y: 21, x0: 8, x1: 17 },
    { y: 22, x0: 7, x1: 11 },
    { y: 23, x0: 7, x1: 10 },
    { y: 24, x0: 7, x1: 10 },
    { y: 25, x0: 6, x1: 9 },
    { y: 26, x0: 6, x1: 9 },
    { y: 27, x0: 5, x1: 9 },
    { y: 28, x0: 6, x1: 10 },
    { y: 29, x0: 7, x1: 11 },
    { y: 30, x0: 8, x1: 12 },
    { y: 31, x0: 9, x1: 13 },
    { y: 32, x0: 10, x1: 13 },
  ];

  const hubs = [
    { name: 'เชียงใหม่', x: 8, y: 4, sub: '38% ออเดอร์', lx: 210, ly: 72 },
    { name: 'ขอนแก่น', x: 16.5, y: 11.5, sub: '19% ออเดอร์', lx: 344, ly: 176 },
    { name: 'กรุงเทพฯ', x: 11.2, y: 18.2, sub: '29% ออเดอร์', lx: 296, ly: 300 },
  ];

  const ox = 84;
  const oy = 32;
  const sx = 12.6;
  const sy = 14.5;

  const dots: React.ReactNode[] = [];
  rows.forEach((r) => {
    for (let x = r.x0; x <= r.x1; x += 1) {
      let best = 0;
      hubs.forEach((h) => {
        const dist = Math.hypot((x - h.x) * 0.9, (r.y - h.y) * 0.8);
        best = Math.max(best, Math.exp((-dist * dist) / 9.5));
      });
      const fill =
        best > 0.65
          ? '#f59e0b'
          : best > 0.35
            ? '#0ea5e9'
            : best > 0.16
              ? '#38bdf8'
              : 'rgba(100,130,165,0.38)';
      const rad = best > 0.65 ? 4.6 : best > 0.3 ? 3.8 : 2.9;
      dots.push(
        <circle
          key={`${x}-${r.y}`}
          cx={ox + x * sx}
          cy={oy + r.y * sy}
          r={rad}
          fill={fill}
        />,
      );
    }
  });

  return (
    <svg viewBox="0 0 468 530" className="w-full h-full block" aria-label="แผนที่ออเดอร์ประเทศไทย">
      {dots}
      {hubs.map((h) => {
        const px = ox + h.x * sx;
        const py = oy + h.y * sy;
        return (
          <g key={h.name}>
            <circle cx={px} cy={py} r={11} fill="rgba(245,158,11,0.22)" />
            <circle cx={px} cy={py} r={5.5} fill="#f59e0b" stroke="#fff" strokeWidth={2} />
            <line
              x1={px}
              y1={py}
              x2={h.lx}
              y2={h.ly}
              stroke="var(--lg-ink-faint)"
              strokeWidth={1.3}
              strokeDasharray="3 3"
            />
            <g transform={`translate(${h.lx}, ${h.ly - 18})`}>
              <rect
                x={0}
                y={0}
                width={108}
                height={36}
                rx={10}
                fill="var(--lg-modal-bg)"
                stroke="var(--lg-line-strong)"
                strokeWidth={1}
              />
              <text x={10} y={15} fontSize={11.5} fontWeight={700} fill="var(--lg-ink)">
                {h.name}
              </text>
              <text x={10} y={29} fontSize={10} fill="var(--lg-ink-muted)">
                {h.sub}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
};

export const ProductSvgArt: React.FC<{ art: 'bag' | 'bottle' | 'cup' | 'drip' }> = ({ art }) => {
  if (art === 'bag') {
    return (
      <svg viewBox="0 0 120 96" width="110" height="88" aria-hidden="true">
        <defs>
          <linearGradient id="ddBagG" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3c2a1e" />
            <stop offset="100%" stopColor="#6b442a" />
          </linearGradient>
        </defs>
        <path d="M36 14h48l6 10-4 60a6 6 0 0 1-6 6H40a6 6 0 0 1-6-6L30 24z" fill="url(#ddBagG)" />
        <path d="M32 24h56" stroke="#c8a27c" strokeWidth="2" />
        <path d="M36 14h48l-3 10H39z" fill="#2b1e15" />
        <circle cx="60" cy="31" r="3.5" fill="#1e140e" stroke="#a67c52" strokeWidth="1" />
        <rect x="38" y="42" width="44" height="34" rx="5" fill="#fbf3e4" />
        <path d="M44 65l10-12 6 7 6-9 10 14z" fill="#2f5a5d" />
        <circle cx="68" cy="49" r="3" fill="#e5a95e" />
        <rect x="46" y="69" width="28" height="3" rx="1.5" fill="#6b442a" />
      </svg>
    );
  }
  if (art === 'bottle') {
    return (
      <svg viewBox="0 0 120 96" width="110" height="88" aria-hidden="true">
        <defs>
          <linearGradient id="ddCbG" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3d2210" />
            <stop offset="45%" stopColor="#7c4720" />
            <stop offset="100%" stopColor="#2e180a" />
          </linearGradient>
        </defs>
        <rect x="52" y="8" width="16" height="8" rx="2" fill="#1f2937" />
        <path d="M53 16h14v12l12 14v42a8 8 0 0 1-8 8H49a8 8 0 0 1-8-8V42l12-14z" fill="url(#ddCbG)" />
        <path d="M47 44v34" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />
        <rect x="44" y="49" width="32" height="26" rx="4" fill="#f8efe2" />
        <path d="M49 67l7-8 4 5 5-6 6 9z" fill="#0f5f73" />
        <rect x="50" y="70" width="20" height="2.5" rx="1" fill="#7c4720" />
      </svg>
    );
  }
  if (art === 'cup') {
    return (
      <svg viewBox="0 0 120 96" width="110" height="88" aria-hidden="true">
        <path d="M62 28L72 6h5L67 28z" fill="#0f5f73" />
        <path
          d="M36 28h48l-7 56a6 6 0 0 1-6 6H49a6 6 0 0 1-6-6z"
          fill="#e9d2b5"
          stroke="rgba(15,28,46,0.22)"
          strokeWidth="1.5"
        />
        <path d="M38 40h44l-5 44a4 4 0 0 1-4 4H47a4 4 0 0 1-4-4z" fill="#8b5a34" />
        <path d="M39 54c12-6 28 6 42-2l-4 32a4 4 0 0 1-4 4H47a4 4 0 0 1-4-4z" fill="#f5e6d3" />
        <rect x="46" y="34" width="11" height="10" rx="2" fill="rgba(255,255,255,0.68)" transform="rotate(-12 51 39)" />
        <rect x="61" y="36" width="10" height="9" rx="2" fill="rgba(255,255,255,0.62)" transform="rotate(14 66 40)" />
        <path
          d="M34 28h52c0-8-11-14-26-14S34 20 34 28z"
          fill="rgba(255,255,255,0.55)"
          stroke="rgba(15,28,46,0.24)"
          strokeWidth="1.5"
        />
        <ellipse cx="60" cy="67" rx="9" ry="7" fill="#0f5f73" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 96" width="110" height="88" aria-hidden="true">
      <path d="M40 16h40L68 44H52z" fill="#f7f2ea" stroke="#475569" strokeWidth="2" strokeLinejoin="round" />
      <line x1="46" y1="22" x2="55" y2="40" stroke="#cbd5e1" strokeWidth="2" />
      <line x1="60" y1="20" x2="60" y2="40" stroke="#cbd5e1" strokeWidth="2" />
      <line x1="74" y1="22" x2="65" y2="40" stroke="#cbd5e1" strokeWidth="2" />
      <rect x="44" y="42" width="32" height="5" rx="2" fill="#9c6644" />
      <path
        d="M48 47h24l12 36a6 6 0 0 1-6 7H42a6 6 0 0 1-6-7z"
        fill="rgba(255,255,255,0.45)"
        stroke="#475569"
        strokeWidth="2"
      />
      <path d="M41 72h38l4 12a4 4 0 0 1-4 4H41a4 4 0 0 1-4-4z" fill="#5c3419" />
      <path d="M80 54h6a8 8 0 0 1 0 16h-4" fill="none" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
};
