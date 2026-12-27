export interface GlassRect {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

export interface ComputedDesktopLayout {
  viewW: number;
  viewH: number;
  sidebarRect: GlassRect;
  headerRect: GlassRect;
  topbarRect: GlassRect;
  pages: GlassRect[][];
}

export const LIQUID_PAGE_META = [
  { id: 'overview', title: 'ภาพรวม', desc: 'สรุปยอดขายจริง รายรับ-รายจ่าย และสมุดเซ็นของ' },
  { id: 'customers', title: 'ลูกค้า', desc: 'ลูกค้าสมุดเซ็น โน๊ตค้างจ่าย และช่วงเวลาขายจริง' },
  { id: 'finance', title: 'การเงิน', desc: 'กระแสเงินสด 12 เดือน ค่าใช้จ่าย และบิลค้างชำระ' },
  { id: 'products', title: 'สินค้า', desc: 'คลังราคาสินค้า สถานะสต็อก และของรอวางขาย' },
  { id: 'ai', title: 'ผู้ช่วย AI', desc: 'เอเจนต์อัจฉริยะ 3 ตัว บันทึก Live และ Google Colab ฟรี' },
] as const;

export type LiquidPageIndex = 0 | 1 | 2 | 3 | 4;

/**
 * Dynamically computes non-overlapping Liquid Glass card positions for any
 * desktop viewport (1100x740 up to ultrawide/4K) with zero black letterbox bars.
 */
export function computeDesktopLiquidLayout(viewW: number, viewH: number): ComputedDesktopLayout {
  const safeW = Math.max(1100, Math.round(viewW));
  const safeH = Math.max(740, Math.round(viewH));
  const padX = safeW >= 1400 ? 20 : 14;
  const padY = safeH >= 860 ? 20 : 14;
  const frameW = Math.min(safeW - padX * 2, 1620);
  const frameH = Math.min(safeH - padY * 2, 980);
  const ox = Math.round((safeW - frameW) / 2);
  const oy = Math.round((safeH - frameH) / 2);

  const sideW = safeW >= 1360 ? 234 : 216;
  const gap = safeW >= 1360 ? 16 : 12;
  const sidebarRect: GlassRect = { x: ox, y: oy, w: sideW, h: frameH, r: 24 };

  const mx = ox + sideW + gap;
  const mw = frameW - sideW - gap;

  const topW = Math.min(Math.max(540, Math.round(mw * 0.58)), 664);
  const topbarRect: GlassRect = { x: mx + mw - topW, y: oy + 2, w: topW, h: 52, r: 26 };
  const headerRect: GlassRect = { x: mx + 2, y: oy, w: Math.max(240, mw - topW - 14), h: 60, r: 0 };

  const cy = oy + 76;
  const ch = frameH - 76;

  // Helper to split horizontal width or vertical height cleanly with exact integer pixel gaps
  const hSplit = (x: number, totalW: number, weights: number[], g: number): Array<[number, number]> => {
    const sum = weights.reduce((a, b) => a + b, 0);
    const avail = totalW - g * (weights.length - 1);
    let cur = x;
    return weights.map((w, i) => {
      const seg = i === weights.length - 1 ? x + totalW - cur : Math.round((avail * w) / sum);
      const pair: [number, number] = [cur, seg];
      cur += seg + g;
      return pair;
    });
  };

  // Page 0: ภาพรวม (9 cards)
  const p0Rows = hSplit(cy, ch, [122, 318, 306], gap);
  const p0Kpis = hSplit(mx, mw, [1, 1, 1, 1], gap);
  const p0Mid = hSplit(mx, mw, [744, 388], gap);
  const p0Bot = hSplit(mx, mw, [566, 294, 256], gap);
  const page0: GlassRect[] = [
    ...p0Kpis.map(([x, w]) => ({ x, y: p0Rows[0][0], w, h: p0Rows[0][1], r: 20 })),
    { x: p0Mid[0][0], y: p0Rows[1][0], w: p0Mid[0][1], h: p0Rows[1][1], r: 22 },
    { x: p0Mid[1][0], y: p0Rows[1][0], w: p0Mid[1][1], h: p0Rows[1][1], r: 22 },
    { x: p0Bot[0][0], y: p0Rows[2][0], w: p0Bot[0][1], h: p0Rows[2][1], r: 22 },
    { x: p0Bot[1][0], y: p0Rows[2][0], w: p0Bot[1][1], h: p0Rows[2][1], r: 22 },
    { x: p0Bot[2][0], y: p0Rows[2][0], w: p0Bot[2][1], h: p0Rows[2][1], r: 22 },
  ];

  // Page 1: ลูกค้า (8 cards)
  const p1Rows = hSplit(cy, ch, [118, 644], gap);
  const p1Kpis = hSplit(mx, mw, [1, 1, 1, 1], gap);
  const p1Main = hSplit(mx, mw, [506, 626], gap);
  const p1RightRows = hSplit(p1Rows[1][0], p1Rows[1][1], [292, 336], gap);
  const p1RightTop = hSplit(p1Main[1][0], p1Main[1][1], [310, 300], gap);
  const page1: GlassRect[] = [
    ...p1Kpis.map(([x, w]) => ({ x, y: p1Rows[0][0], w, h: p1Rows[0][1], r: 20 })),
    { x: p1Main[0][0], y: p1Rows[1][0], w: p1Main[0][1], h: p1Rows[1][1], r: 22 },
    { x: p1RightTop[0][0], y: p1RightRows[0][0], w: p1RightTop[0][1], h: p1RightRows[0][1], r: 22 },
    { x: p1RightTop[1][0], y: p1RightRows[0][0], w: p1RightTop[1][1], h: p1RightRows[0][1], r: 22 },
    { x: p1Main[1][0], y: p1RightRows[1][0], w: p1Main[1][1], h: p1RightRows[1][1], r: 22 },
  ];

  // Page 2: การเงิน (5 cards)
  const p2Rows = hSplit(cy, ch, [356, 406], gap);
  const p2Top = hSplit(mx, mw, [760, 372], gap);
  const p2Bot = hSplit(mx, mw, [332, 468, 316], gap);
  const page2: GlassRect[] = [
    { x: p2Top[0][0], y: p2Rows[0][0], w: p2Top[0][1], h: p2Rows[0][1], r: 22 },
    { x: p2Top[1][0], y: p2Rows[0][0], w: p2Top[1][1], h: p2Rows[0][1], r: 22 },
    { x: p2Bot[0][0], y: p2Rows[1][0], w: p2Bot[0][1], h: p2Rows[1][1], r: 22 },
    { x: p2Bot[1][0], y: p2Rows[1][0], w: p2Bot[1][1], h: p2Rows[1][1], r: 22 },
    { x: p2Bot[2][0], y: p2Rows[1][0], w: p2Bot[2][1], h: p2Rows[1][1], r: 22 },
  ];

  // Page 3: สินค้า (7 cards)
  const p3Rows = hSplit(cy, ch, [286, 476], gap);
  const p3Top = hSplit(mx, mw, [1, 1, 1, 1], gap);
  const p3Bot = hSplit(mx, mw, [516, 344, 256], gap);
  const page3: GlassRect[] = [
    ...p3Top.map(([x, w]) => ({ x, y: p3Rows[0][0], w, h: p3Rows[0][1], r: 22 })),
    { x: p3Bot[0][0], y: p3Rows[1][0], w: p3Bot[0][1], h: p3Rows[1][1], r: 22 },
    { x: p3Bot[1][0], y: p3Rows[1][0], w: p3Bot[1][1], h: p3Rows[1][1], r: 22 },
    { x: p3Bot[2][0], y: p3Rows[1][0], w: p3Bot[2][1], h: p3Rows[1][1], r: 22 },
  ];

  // Page 4: ผู้ช่วย AI (6 cards)
  const p4Rows = hSplit(cy, ch, [212, 550], gap);
  const p4Top = hSplit(mx, mw, [1, 1, 1], gap);
  const p4Bot = hSplit(mx, mw, [540, 592], gap);
  const p4RightRows = hSplit(p4Rows[1][0], p4Rows[1][1], [294, 240], gap);
  const page4: GlassRect[] = [
    ...p4Top.map(([x, w]) => ({ x, y: p4Rows[0][0], w, h: p4Rows[0][1], r: 22 })),
    { x: p4Bot[0][0], y: p4Rows[1][0], w: p4Bot[0][1], h: p4Rows[1][1], r: 22 },
    { x: p4Bot[1][0], y: p4RightRows[0][0], w: p4Bot[1][1], h: p4RightRows[0][1], r: 22 },
    { x: p4Bot[1][0], y: p4RightRows[1][0], w: p4Bot[1][1], h: p4RightRows[1][1], r: 22 },
  ];

  return {
    viewW: safeW,
    viewH: safeH,
    sidebarRect,
    headerRect,
    topbarRect,
    pages: [page0, page1, page2, page3, page4],
  };
}

const DEFAULT_LAYOUT = computeDesktopLiquidLayout(1440, 900);
export const SIDEBAR_RECT: GlassRect = DEFAULT_LAYOUT.sidebarRect;
export const TOPBAR_RECT: GlassRect = DEFAULT_LAYOUT.topbarRect;
export const LIQUID_LAYOUTS: readonly (readonly GlassRect[])[] = DEFAULT_LAYOUT.pages;
