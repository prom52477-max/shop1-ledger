import { jsPDF } from 'jspdf';
import type {
  CreditEntry,
  CreditScanItem,
  CustomerCreditSummary,
  NoteSheetGroup,
  NoteSheetPayload,
  NoteSheetTheme,
  ScanLineItem,
} from '../types/shop';
import { formatBaht, formatThaiDate, getTodayISO } from './format';

export const FOOTER_NOTE_STORAGE = 'shop1_sheet_footer_note_v1';

export function loadSheetFooterNote(): string {
  try {
    return localStorage.getItem(FOOTER_NOTE_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function saveSheetFooterNote(note: string): void {
  try {
    const clean = note.trim();
    if (!clean) localStorage.removeItem(FOOTER_NOTE_STORAGE);
    else localStorage.setItem(FOOTER_NOTE_STORAGE, clean);
  } catch {
    // Ignore storage errors
  }
}

const PAGE_W = 1240;
const PAGE_H = 1754;
const PAGE_BOTTOM = 1648;
const MARGIN_X = 64;
const COL_GAP = 32;

const MALI_STACK = '"Mali", "IBM Plex Sans Thai", sans-serif';
const SANS_STACK = '"IBM Plex Sans Thai", "Inter", sans-serif';

async function ensureSheetFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.allSettled([
      document.fonts.load('700 48px "Mali"'),
      document.fonts.load('600 26px "Mali"'),
      document.fonts.load('500 22px "Mali"'),
      document.fonts.load('400 20px "Mali"'),
      document.fonts.load('700 32px "IBM Plex Sans Thai"'),
      document.fonts.load('600 22px "IBM Plex Sans Thai"'),
      document.fonts.load('400 20px "IBM Plex Sans Thai"'),
    ]);
    await document.fonts.ready;
  } catch {
    // Continue with available fonts
  }
}

type SegmenterCtor = new (
  locale?: string,
  options?: { granularity?: 'grapheme' | 'word' | 'sentence' },
) => { segment: (input: string) => Iterable<{ segment: string }> };

function splitThaiWords(text: string): string[] {
  const IntlWithSeg = Intl as unknown as { Segmenter?: SegmenterCtor };
  if (IntlWithSeg.Segmenter) {
    try {
      const seg = new IntlWithSeg.Segmenter('th', { granularity: 'word' });
      return Array.from(seg.segment(text), (s) => s.segment);
    } catch {
      // Fallback below
    }
  }
  return Array.from(text);
}

function wrapThaiText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (!text) return [''];
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const tokens = splitThaiWords(para);
    let current = '';
    for (const token of tokens) {
      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current.trimEnd()) {
          lines.push(current.trimEnd());
          current = token.trimStart();
        } else {
          // Single token wider than maxWidth: break by character
          let chunk = '';
          for (const ch of Array.from(token)) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current.trimEnd() || lines.length === 0) {
      lines.push(current.trimEnd());
    }
  }
  return lines;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  color: string,
): void {
  const innerR = outerR * 0.28;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 4) * i - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWavyHighlighter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  color = '#FDE047',
  amplitude = 4.5,
  wavelength = 22,
  lineWidth = 9,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(x, y);
  let curX = x;
  let dir = -1;
  while (curX < x + width) {
    const nextX = Math.min(x + width, curX + wavelength);
    const midX = (curX + nextX) / 2;
    ctx.quadraticCurveTo(midX, y + dir * amplitude, nextX, y);
    curX = nextX;
    dir *= -1;
  }
  ctx.stroke();
  ctx.restore();
}

function drawTealCheckbox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  checked: boolean,
): void {
  ctx.save();
  roundRectPath(ctx, x, y, size, size, 5);
  if (checked) {
    ctx.fillStyle = '#CCFBF1';
    ctx.fill();
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + size * 0.22, y + size * 0.52);
    ctx.lineTo(x + size * 0.44, y + size * 0.74);
    ctx.lineTo(x + size * 0.82, y + size * 0.24);
    ctx.strokeStyle = '#0F766E';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#0891B2';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpiralBinding(ctx: CanvasRenderingContext2D): void {
  const holes = 22;
  const startX = 68;
  const endX = PAGE_W - 68;
  const step = (endX - startX) / (holes - 1);
  const holeY = 74;

  for (let i = 0; i < holes; i += 1) {
    const cx = startX + i * step;

    // Punched hole inside paper
    ctx.save();
    ctx.fillStyle = '#E6DFD3';
    ctx.beginPath();
    ctx.arc(cx, holeY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D6CCC0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Inner dark shadow at top of hole
    ctx.fillStyle = '#C7BCB0';
    ctx.beginPath();
    ctx.arc(cx, holeY - 1.5, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Double metallic wire loop curving over top edge
    [-3.5, 3.5].forEach((offset) => {
      ctx.beginPath();
      ctx.moveTo(cx + offset, holeY - 2);
      ctx.bezierCurveTo(cx + offset - 5, 16, cx + offset + 5, 8, cx + offset, -2);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + offset - 1, holeY - 4);
      ctx.bezierCurveTo(cx + offset - 5, 18, cx + offset + 4, 10, cx + offset - 1, -1);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.stroke();
    });
    ctx.restore();
  }
}

function drawPastelPaperBackground(ctx: CanvasRenderingContext2D): void {
  // Subtle warm desk frame
  ctx.fillStyle = '#F5EFE4';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Inner cream sheet with subtle drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(100, 82, 60, 0.12)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRectPath(ctx, 26, 26, PAGE_W - 52, PAGE_H - 52, 22);
  ctx.fillStyle = '#FFFDF8';
  ctx.fill();
  ctx.restore();

  // Thin crisp paper border
  roundRectPath(ctx, 26, 26, PAGE_W - 52, PAGE_H - 52, 22);
  ctx.strokeStyle = '#E8E0D2';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Faint warm dot-grid
  ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
  for (let y = 128; y < PAGE_H - 72; y += 32) {
    for (let x = 60; x < PAGE_W - 60; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Spiral binding rings along the top
  drawSpiralBinding(ctx);
}

function drawPastelHeader(
  ctx: CanvasRenderingContext2D,
  payload: NoteSheetPayload,
  totalItemCount: number,
  isContinuation: boolean,
): number {
  const centerX = PAGE_W / 2;

  if (isContinuation) {
    ctx.save();
    ctx.font = `700 32px ${MALI_STACK}`;
    ctx.fillStyle = '#7C3AED';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${payload.title} (ต่อ)`, centerX, 136);
    drawSparkle(ctx, centerX - 240, 132, 12, '#FACC15');
    drawSparkle(ctx, centerX + 240, 132, 10, '#FACC15');

    ctx.strokeStyle = '#E9D5FF';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, 174);
    ctx.lineTo(PAGE_W - MARGIN_X, 174);
    ctx.stroke();
    ctx.restore();
    return 198;
  }

  // Top-right purple cloud/pill count badge
  const badgeText = `รวม ${totalItemCount} รายการ`;
  ctx.save();
  ctx.font = `700 20px ${MALI_STACK}`;
  const badgeW = Math.max(158, ctx.measureText(badgeText).width + 42);
  const badgeH = 44;
  const badgeX = PAGE_W - MARGIN_X - badgeW;
  const badgeY = 112;
  roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 22);
  ctx.fillStyle = '#F3E8FF';
  ctx.fill();
  ctx.strokeStyle = '#9333EA';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = '#6B21A8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);
  ctx.restore();

  // Shop name tag on top-left
  ctx.save();
  ctx.font = `600 20px ${MALI_STACK}`;
  const shopText = payload.shopName;
  const shopW = ctx.measureText(shopText).width + 32;
  roundRectPath(ctx, MARGIN_X, 114, shopW, 40, 20);
  ctx.fillStyle = '#FEF9C3';
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#854D0E';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shopText, MARGIN_X + shopW / 2, 135);
  ctx.restore();

  // Main lavender title flanked by golden sparkles
  ctx.save();
  let titleSize = 50;
  ctx.font = `700 ${titleSize}px ${MALI_STACK}`;
  while (titleSize > 34 && ctx.measureText(payload.title).width > PAGE_W - 260) {
    titleSize -= 2;
    ctx.font = `700 ${titleSize}px ${MALI_STACK}`;
  }
  const titleW = ctx.measureText(payload.title).width;
  ctx.fillStyle = '#7C3AED';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(payload.title, centerX, 202);
  drawSparkle(ctx, centerX - titleW / 2 - 34, 190, 17, '#FACC15');
  drawSparkle(ctx, centerX - titleW / 2 - 54, 214, 9, '#F472B6');
  drawSparkle(ctx, centerX + titleW / 2 + 34, 192, 16, '#FACC15');
  drawSparkle(ctx, centerX + titleW / 2 + 54, 214, 9, '#38BDF8');
  ctx.restore();

  // Coral-pink rounded oval subtitle pill
  ctx.save();
  ctx.font = `600 23px ${MALI_STACK}`;
  const subW = Math.min(PAGE_W - 220, ctx.measureText(payload.subtitle).width + 64);
  const subH = 52;
  const subX = centerX - subW / 2;
  const subY = 244;
  roundRectPath(ctx, subX, subY, subW, subH, 26);
  ctx.fillStyle = '#FDF2F8';
  ctx.fill();
  ctx.strokeStyle = '#F472B6';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = '#9D174D';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(payload.subtitle, centerX, subY + subH / 2 + 1);
  ctx.restore();

  // Compact Pastel Summary Strip (3 cards)
  const stripY = 324;
  const stripH = 82;
  const stripGap = 20;
  const cardW = (PAGE_W - MARGIN_X * 2 - stripGap * 2) / 3;

  const stats =
    payload.kind === 'checkout_bill'
      ? [
          {
            label: 'ส่วนลด',
            val: formatBaht(payload.discountAmount ?? 0),
            bg: '#FDF2F8',
            border: '#F9A8D4',
            color: '#BE185D',
            type: 'box' as const,
            checked: false,
          },
          {
            label: 'ภาษี VAT',
            val: formatBaht(payload.vatAmount ?? 0),
            bg: '#F0FDFA',
            border: '#5EEAD4',
            color: '#0F766E',
            type: 'box' as const,
            checked: true,
          },
          {
            label: 'ยอดสุทธิทั้งหมด',
            val: formatBaht(payload.grandTotal),
            bg: '#F5F3FF',
            border: '#A78BFA',
            color: '#6D28D9',
            type: 'star' as const,
            checked: true,
          },
        ]
      : [
          {
            label: 'ค้างชำระรวม',
            val: formatBaht(payload.grandOwed),
            bg: '#FFFBEB',
            border: '#FCD34D',
            color: '#B45309',
            type: 'box' as const,
            checked: false,
          },
          {
            label: 'ชำระแล้วรวม',
            val: formatBaht(payload.grandPaid),
            bg: '#F0FDFA',
            border: '#5EEAD4',
            color: '#0F766E',
            type: 'box' as const,
            checked: true,
          },
          {
            label: 'ยอดรวมทั้งหมด',
            val: formatBaht(payload.grandTotal),
            bg: '#F5F3FF',
            border: '#A78BFA',
            color: '#6D28D9',
            type: 'star' as const,
            checked: true,
          },
        ];

  stats.forEach((st, idx) => {
    const sx = MARGIN_X + idx * (cardW + stripGap);
    ctx.save();
    roundRectPath(ctx, sx, stripY, cardW, stripH, 16);
    ctx.fillStyle = st.bg;
    ctx.fill();
    ctx.strokeStyle = st.border;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    if (st.type === 'box') {
      drawTealCheckbox(ctx, sx + 18, stripY + 18, 22, st.checked);
    } else {
      drawSparkle(ctx, sx + 29, stripY + 29, 12, '#A855F7');
    }

    ctx.font = `600 18px ${MALI_STACK}`;
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.label, sx + 50, stripY + 29);

    ctx.font = `700 28px ${MALI_STACK}`;
    ctx.fillStyle = st.color;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.val, sx + cardW - 20, stripY + 59);
    ctx.restore();
  });

  // Subtle pastel dashed rule
  ctx.save();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, 428);
  ctx.lineTo(PAGE_W - MARGIN_X, 428);
  ctx.stroke();
  ctx.restore();

  return 452;
}

interface MeasuredLine {
  item: NoteSheetGroup['items'][number];
  nameLines: string[];
  noteLines: string[];
  height: number;
  priceText: string;
}

interface MeasuredGroup {
  group: NoteSheetGroup;
  width: number;
  cardH: number;
  titleLines: string[];
  lines: MeasuredLine[];
}

function measurePastelGroup(
  ctx: CanvasRenderingContext2D,
  group: NoteSheetGroup,
  width: number,
  isSingleCol: boolean,
): MeasuredGroup {
  const padX = isSingleCol ? 32 : 24;
  const innerW = width - padX * 2;
  const titleFont = isSingleCol ? 32 : 27;
  ctx.font = `700 ${titleFont}px ${MALI_STACK}`;
  const titleLines = wrapThaiText(ctx, group.groupTitle, innerW - 12);

  let y = 26 + titleLines.length * (titleFont + 10) + 12; // name + wavy underline gap
  if (group.subtitle) {
    y += 28;
  }
  y += 38; // "รายการเซ็นของ" sub-label + pink underline

  const priceColW = isSingleCol ? 150 : 118;
  const nameStartXOffset = 68; // checkbox + number badge
  const nameMaxW = Math.max(120, innerW - nameStartXOffset - priceColW - 10);

  const lines: MeasuredLine[] = group.items.map((item) => {
    ctx.font = `600 ${isSingleCol ? 22 : 20}px ${MALI_STACK}`;
    const nameLines = wrapThaiText(ctx, item.name, nameMaxW);
    const isPaid = item.status === 'paid';
    const remain = Math.max(0, item.totalAmount - item.paidAmount);
    const priceText = isPaid ? formatBaht(item.totalAmount) : formatBaht(remain);

    let lineH = Math.max(30, nameLines.length * (isSingleCol ? 30 : 27));
    lineH += 26; // qty × unitPrice · date sub-line

    let noteLines: string[] = [];
    if (item.note && item.note.trim()) {
      ctx.font = `500 ${isSingleCol ? 18 : 16}px ${MALI_STACK}`;
      noteLines = wrapThaiText(ctx, `โน๊ต: ${item.note.trim()}`, innerW - 44);
      lineH += noteLines.length * (isSingleCol ? 25 : 22) + 18;
    }
    lineH += 18; // spacing after row
    return { item, nameLines, noteLines, height: lineH, priceText };
  });

  for (const ml of lines) y += ml.height;
  y += 78; // bottom purple bordered total stamp box + bottom padding

  return { group, width, cardH: y, titleLines, lines };
}

function drawPastelGroupCard(
  ctx: CanvasRenderingContext2D,
  measured: MeasuredGroup,
  x: number,
  y: number,
  isSingleCol: boolean,
  isCheckout: boolean,
): void {
  const { group, width, cardH, titleLines, lines } = measured;
  const padX = isSingleCol ? 32 : 24;
  const innerW = width - padX * 2;
  const titleFont = isSingleCol ? 32 : 27;

  // Soft white translucent card panel on dot-grid paper
  ctx.save();
  roundRectPath(ctx, x, y, width, cardH, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fill();
  ctx.strokeStyle = '#EDE9FE';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  let curY = y + 26;

  // Group / Customer name + signature yellow wavy highlighter squiggle
  ctx.save();
  ctx.font = `700 ${titleFont}px ${MALI_STACK}`;
  ctx.fillStyle = '#1E1B4B';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let maxLineW = 0;
  titleLines.forEach((ln) => {
    const w = ctx.measureText(ln).width;
    if (w > maxLineW) maxLineW = w;
    ctx.fillText(ln, x + padX, curY);
    curY += titleFont + 10;
  });
  drawWavyHighlighter(
    ctx,
    x + padX - 2,
    curY - 4,
    Math.min(innerW, Math.max(110, maxLineW + 8)),
    '#FDE047',
    4.5,
    22,
    9,
  );
  curY += 12;
  ctx.restore();

  if (group.subtitle) {
    ctx.save();
    ctx.font = `500 17px ${MALI_STACK}`;
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(group.subtitle, x + padX, curY);
    curY += 28;
    ctx.restore();
  }

  // Pastel pink-underlined sub-label
  const subLabel = isCheckout ? 'รายการสินค้า' : 'รายการเซ็นของ';
  ctx.save();
  ctx.font = `600 19px ${MALI_STACK}`;
  const slW = ctx.measureText(subLabel).width;
  ctx.fillStyle = '#9333EA';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(subLabel, x + padX, curY);
  ctx.strokeStyle = '#F9A8D4';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + padX, curY + 27);
  ctx.lineTo(x + padX + slW + 8, curY + 27);
  ctx.stroke();
  curY += 38;
  ctx.restore();

  // Item rows
  const nameStartX = x + padX + 68;
  const priceRightX = x + width - padX;
  const rowNameSize = isSingleCol ? 22 : 20;
  const rowStep = isSingleCol ? 30 : 27;

  lines.forEach((ml, idx) => {
    const isPaid = ml.item.status === 'paid';
    const rowTop = curY;

    // Teal checkbox
    drawTealCheckbox(ctx, x + padX, rowTop + 4, 22, isPaid);

    // Lavender numbered circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + padX + 44, rowTop + 15, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#F3E8FF';
    ctx.fill();
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.font = `700 15px ${MALI_STACK}`;
    ctx.fillStyle = '#7E22CE';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(idx + 1), x + padX + 44, rowTop + 16);
    ctx.restore();

    // Item name wrapped
    ctx.save();
    ctx.font = `600 ${rowNameSize}px ${MALI_STACK}`;
    ctx.fillStyle = '#1E293B';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let textY = rowTop;
    ml.nameLines.forEach((ln) => {
      ctx.fillText(ln, nameStartX, textY);
      textY += rowStep;
    });

    // Right-aligned bold amount
    ctx.font = `700 ${isSingleCol ? 22 : 20}px ${MALI_STACK}`;
    ctx.fillStyle = isPaid ? '#059669' : '#DC2626';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(ml.priceText, priceRightX, rowTop);
    ctx.restore();

    // Sub-line: qty x unitPrice · date
    const unitTxt = ml.item.unit ? ` ${ml.item.unit}` : '';
    const dateTxt = ml.item.date ? ` · ${formatThaiDate(ml.item.date)}` : '';
    const statusTxt =
      ml.item.status === 'paid'
        ? ' · ชำระแล้ว'
        : ml.item.status === 'partial'
          ? ` · จ่ายแล้ว ${formatBaht(ml.item.paidAmount)}`
          : '';
    ctx.save();
    ctx.font = `400 ${isSingleCol ? 16 : 15}px ${MALI_STACK}`;
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `${ml.item.quantity}${unitTxt} × ${formatBaht(ml.item.unitPrice)}${dateTxt}${statusTxt}`,
      nameStartX,
      textY + 1,
    );
    ctx.restore();
    textY += 26;

    // Warm yellow highlighter note box
    if (ml.noteLines.length > 0) {
      const noteFontSize = isSingleCol ? 18 : 16;
      const noteLineStep = isSingleCol ? 25 : 22;
      const boxH = ml.noteLines.length * noteLineStep + 12;
      const boxX = x + padX + 10;
      const boxW = innerW - 10;
      ctx.save();
      roundRectPath(ctx, boxX, textY + 2, boxW, boxH, 10);
      ctx.fillStyle = '#FEF9C3';
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = `500 ${noteFontSize}px ${MALI_STACK}`;
      ctx.fillStyle = '#854D0E';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let ny = textY + 8;
      ml.noteLines.forEach((nln) => {
        ctx.fillText(nln, boxX + 12, ny);
        ny += noteLineStep;
      });
      ctx.restore();
      textY += boxH + 8;
    }

    // Divider between items
    if (idx < lines.length - 1) {
      ctx.save();
      ctx.strokeStyle = '#F1F5F9';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(x + padX, textY + 8);
      ctx.lineTo(x + width - padX, textY + 8);
      ctx.stroke();
      ctx.restore();
    }

    curY = rowTop + ml.height;
  });

  // Bottom purple hand-drawn rounded summary stamp box (matching [ ม.1 ] / [ ม.4 ])
  const allPaid = !isCheckout && group.totalOwed <= 0;
  const stampText = isCheckout
    ? `รวมยอด ${formatBaht(group.totalAmount)}`
    : allPaid
      ? `ชำระครบแล้ว ✓ (${formatBaht(group.totalAmount)})`
      : `ค้างจ่าย ${formatBaht(group.totalOwed)}`;
  ctx.save();
  ctx.font = `700 ${isSingleCol ? 24 : 21}px ${MALI_STACK}`;
  const stampW = Math.min(innerW, Math.max(200, ctx.measureText(stampText).width + 44));
  const stampH = 50;
  const stampX = x + width - padX - stampW;
  const stampY = y + cardH - stampH - 20;
  roundRectPath(ctx, stampX, stampY, stampW, stampH, 12);
  ctx.fillStyle = allPaid ? '#ECFDF5' : '#F5F3FF';
  ctx.fill();
  ctx.strokeStyle = allPaid ? '#059669' : '#7C3AED';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = allPaid ? '#065F46' : '#5B21B6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stampText, stampX + stampW / 2, stampY + stampH / 2 + 1);
  ctx.restore();
}

function drawPastelFooter(
  ctx: CanvasRenderingContext2D,
  payload: NoteSheetPayload,
  pageIdx: number,
  totalPages: number,
): void {
  const footY = PAGE_H - 96;
  ctx.save();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, footY);
  ctx.lineTo(PAGE_W - MARGIN_X, footY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = `500 18px ${MALI_STACK}`;
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const note = payload.footerNote?.trim() || `ออกโดยระบบ ${payload.shopName} (${formatThaiDate(payload.generatedDate)})`;
  ctx.fillText(note.slice(0, 72), MARGIN_X, footY + 30);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#7C3AED';
  ctx.font = `600 18px ${MALI_STACK}`;
  ctx.fillText(`${payload.shopName} · หน้า ${pageIdx + 1} / ${totalPages}`, PAGE_W - MARGIN_X, footY + 30);
  ctx.restore();
}

function renderPastelNotebookPages(payload: NoteSheetPayload): HTMLCanvasElement[] {
  const isSingleCol = payload.groups.length <= 1;
  const isCheckout = payload.kind === 'checkout_bill';
  const totalItemCount = payload.groups.reduce((s, g) => s + g.items.length, 0);
  const colW = isSingleCol ? PAGE_W - MARGIN_X * 2 : (PAGE_W - MARGIN_X * 2 - COL_GAP) / 2;

  const makePage = () => {
    const c = document.createElement('canvas');
    c.width = PAGE_W;
    c.height = PAGE_H;
    const ctx = c.getContext('2d')!;
    drawPastelPaperBackground(ctx);
    return { canvas: c, ctx };
  };

  // Pre-measure groups with a scratch context
  const scratch = document.createElement('canvas').getContext('2d')!;
  const measuredGroups = payload.groups.map((g) => measurePastelGroup(scratch, g, colW, isSingleCol));

  const pages: Array<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }> = [];
  let current = makePage();
  let startY = drawPastelHeader(current.ctx, payload, totalItemCount, false);
  pages.push(current);

  if (measuredGroups.length === 0) {
    current.ctx.save();
    current.ctx.font = `600 28px ${MALI_STACK}`;
    current.ctx.fillStyle = '#94A3B8';
    current.ctx.textAlign = 'center';
    current.ctx.fillText('ยังไม่มีรายการในหน้านี้', PAGE_W / 2, startY + 140);
    current.ctx.restore();
  } else if (isSingleCol) {
    let curY = startY;
    for (const mg of measuredGroups) {
      if (curY + mg.cardH > PAGE_BOTTOM && curY > startY) {
        current = makePage();
        startY = drawPastelHeader(current.ctx, payload, totalItemCount, true);
        curY = startY;
        pages.push(current);
      }
      drawPastelGroupCard(current.ctx, mg, MARGIN_X, curY, true, isCheckout);
      curY += mg.cardH + 24;
    }
  } else {
    // Balanced 2-column notebook spread (mirrors photo reference)
    let colY = [startY, startY];
    for (const mg of measuredGroups) {
      // Pick shorter column
      let targetCol = colY[0] <= colY[1] ? 0 : 1;
      if (colY[targetCol] + mg.cardH > PAGE_BOTTOM) {
        const other = targetCol === 0 ? 1 : 0;
        if (colY[other] + mg.cardH <= PAGE_BOTTOM) {
          targetCol = other;
        } else if (colY[0] > startY || colY[1] > startY) {
          current = makePage();
          startY = drawPastelHeader(current.ctx, payload, totalItemCount, true);
          colY = [startY, startY];
          targetCol = 0;
          pages.push(current);
        }
      }
      const x = MARGIN_X + targetCol * (colW + COL_GAP);
      drawPastelGroupCard(current.ctx, mg, x, colY[targetCol], false, isCheckout);
      colY[targetCol] += mg.cardH + 24;
    }
  }

  pages.forEach((p, idx) => drawPastelFooter(p.ctx, payload, idx, pages.length));
  return pages.map((p) => p.canvas);
}

function renderFormalReceiptPages(payload: NoteSheetPayload): HTMLCanvasElement[] {
  const makePage = (isFirst: boolean) => {
    const c = document.createElement('canvas');
    c.width = PAGE_W;
    c.height = PAGE_H;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Slate header bar
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, PAGE_W, isFirst ? 172 : 96);

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `700 ${isFirst ? 36 : 26}px ${SANS_STACK}`;
    ctx.fillText(payload.shopName, MARGIN_X, isFirst ? 38 : 26);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `400 ${isFirst ? 20 : 16}px ${SANS_STACK}`;
    ctx.fillText(isFirst ? payload.title : `${payload.title} (ต่อ)`, MARGIN_X, isFirst ? 92 : 60);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 18px ${SANS_STACK}`;
    ctx.fillText(formatThaiDate(payload.generatedDate), PAGE_W - MARGIN_X, isFirst ? 44 : 34);
    if (isFirst) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = `400 17px ${SANS_STACK}`;
      ctx.fillText(payload.subtitle, PAGE_W - MARGIN_X, 92);
    }

    return { canvas: c, ctx };
  };

  const pages: Array<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }> = [];
  let current = makePage(true);
  pages.push(current);
  let curY = 204;

  // Summary strip
  const sumW = (PAGE_W - MARGIN_X * 2 - 32) / 3;
  const formalStats = [
    { label: payload.kind === 'checkout_bill' ? 'ยอดสินค้า' : 'รวมทั้งหมด', val: formatBaht(payload.grandTotal), color: '#0F172A' },
    { label: payload.kind === 'checkout_bill' ? 'ส่วนลด' : 'ชำระแล้ว', val: formatBaht(payload.kind === 'checkout_bill' ? (payload.discountAmount ?? 0) : payload.grandPaid), color: '#059669' },
    { label: payload.kind === 'checkout_bill' ? 'ยอดสุทธิ' : 'ค้างชำระ', val: formatBaht(payload.kind === 'checkout_bill' ? payload.grandTotal : payload.grandOwed), color: payload.kind === 'checkout_bill' ? '#0F172A' : '#DC2626' },
  ];
  formalStats.forEach((st, idx) => {
    const sx = MARGIN_X + idx * (sumW + 16);
    roundRectPath(current.ctx, sx, curY, sumW, 82, 12);
    current.ctx.fillStyle = '#F8FAFC';
    current.ctx.fill();
    current.ctx.strokeStyle = '#E2E8F0';
    current.ctx.lineWidth = 1.8;
    current.ctx.stroke();

    current.ctx.fillStyle = '#64748B';
    current.ctx.font = `500 17px ${SANS_STACK}`;
    current.ctx.textAlign = 'left';
    current.ctx.textBaseline = 'top';
    current.ctx.fillText(st.label, sx + 20, curY + 14);

    current.ctx.fillStyle = st.color;
    current.ctx.font = `700 28px ${SANS_STACK}`;
    current.ctx.fillText(st.val, sx + 20, curY + 40);
  });
  curY += 116;

  // Groups as structured tables
  const tableW = PAGE_W - MARGIN_X * 2;
  for (const group of payload.groups) {
    if (curY + 140 > PAGE_BOTTOM) {
      current = makePage(false);
      pages.push(current);
      curY = 128;
    }
    const ctx = current.ctx;
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 24px ${SANS_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(group.groupTitle, MARGIN_X, curY);
    if (group.subtitle) {
      ctx.fillStyle = '#64748B';
      ctx.font = `400 17px ${SANS_STACK}`;
      ctx.fillText(group.subtitle, MARGIN_X + ctx.measureText(group.groupTitle).width + 20, curY + 5);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = group.totalOwed > 0 ? '#DC2626' : '#059669';
    ctx.font = `700 22px ${SANS_STACK}`;
    ctx.fillText(
      payload.kind === 'checkout_bill'
        ? `รวม ${formatBaht(group.totalAmount)}`
        : group.totalOwed > 0
          ? `ค้าง ${formatBaht(group.totalOwed)}`
          : 'ชำระครบแล้ว',
      PAGE_W - MARGIN_X,
      curY + 2,
    );
    curY += 42;

    // Table header
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(MARGIN_X, curY, tableW, 38);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, curY + 38);
    ctx.lineTo(MARGIN_X + tableW, curY + 38);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = `600 16px ${SANS_STACK}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('รายการ', MARGIN_X + 16, curY + 19);
    ctx.textAlign = 'center';
    ctx.fillText('จำนวน', MARGIN_X + tableW - 340, curY + 19);
    ctx.textAlign = 'right';
    ctx.fillText('ราคา/หน่วย', MARGIN_X + tableW - 190, curY + 19);
    ctx.fillText('สถานะ / คงเหลือ', MARGIN_X + tableW - 16, curY + 19);
    curY += 38;

    for (const item of group.items) {
      current.ctx.font = `500 18px ${SANS_STACK}`;
      const nameLines = wrapThaiText(current.ctx, item.name, tableW - 430);
      const noteText = item.note?.trim() ? `โน๊ต: ${item.note.trim()}` : '';
      const noteLines = noteText ? wrapThaiText(current.ctx, noteText, tableW - 430) : [];
      const rowH = Math.max(48, nameLines.length * 25 + noteLines.length * 21 + 22);

      if (curY + rowH > PAGE_BOTTOM) {
        current = makePage(false);
        pages.push(current);
        curY = 128;
      }

      const rctx = current.ctx;
      rctx.fillStyle = '#0F172A';
      rctx.font = `600 18px ${SANS_STACK}`;
      rctx.textAlign = 'left';
      rctx.textBaseline = 'top';
      let ty = curY + 10;
      nameLines.forEach((ln) => {
        rctx.fillText(ln, MARGIN_X + 16, ty);
        ty += 25;
      });
      if (noteLines.length > 0) {
        rctx.fillStyle = '#92400E';
        rctx.font = `400 15px ${SANS_STACK}`;
        noteLines.forEach((nl) => {
          rctx.fillText(nl, MARGIN_X + 16, ty + 2);
          ty += 21;
        });
      }

      rctx.fillStyle = '#334155';
      rctx.font = `500 18px ${SANS_STACK}`;
      rctx.textAlign = 'center';
      rctx.fillText(`${item.quantity}${item.unit ? ` ${item.unit}` : ''}`, MARGIN_X + tableW - 340, curY + 12);

      rctx.textAlign = 'right';
      rctx.fillText(formatBaht(item.unitPrice), MARGIN_X + tableW - 190, curY + 12);

      const isPaid = item.status === 'paid';
      rctx.fillStyle = isPaid ? '#059669' : '#DC2626';
      rctx.font = `700 18px ${SANS_STACK}`;
      rctx.fillText(
        isPaid ? `✓ ${formatBaht(item.totalAmount)}` : formatBaht(Math.max(0, item.totalAmount - item.paidAmount)),
        MARGIN_X + tableW - 16,
        curY + 12,
      );

      rctx.strokeStyle = '#E2E8F0';
      rctx.lineWidth = 1;
      rctx.beginPath();
      rctx.moveTo(MARGIN_X, curY + rowH);
      rctx.lineTo(MARGIN_X + tableW, curY + rowH);
      rctx.stroke();

      curY += rowH;
    }

    curY += 36;
  }

  pages.forEach((p, idx) => {
    const fctx = p.ctx;
    fctx.strokeStyle = '#E2E8F0';
    fctx.lineWidth = 1.5;
    fctx.beginPath();
    fctx.moveTo(MARGIN_X, PAGE_H - 80);
    fctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 80);
    fctx.stroke();
    fctx.font = `400 16px ${SANS_STACK}`;
    fctx.fillStyle = '#64748B';
    fctx.textAlign = 'left';
    fctx.textBaseline = 'middle';
    fctx.fillText(payload.footerNote?.trim() || `${payload.shopName} · เอกสารสรุปอัตโนมัติ`, MARGIN_X, PAGE_H - 50);
    fctx.textAlign = 'right';
    fctx.fillText(`หน้า ${idx + 1} / ${pages.length}`, PAGE_W - MARGIN_X, PAGE_H - 50);
  });

  return pages.map((p) => p.canvas);
}

export async function renderNoteSheetCanvases(
  payload: NoteSheetPayload,
  theme: NoteSheetTheme,
): Promise<HTMLCanvasElement[]> {
  await ensureSheetFontsLoaded();
  if (theme === 'formal_receipt') return renderFormalReceiptPages(payload);
  return renderPastelNotebookPages(payload);
}

export function createNoteSheetPdfBlob(canvases: HTMLCanvasElement[]): Blob {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  canvases.forEach((canvas, idx) => {
    if (idx > 0) doc.addPage('a4', 'portrait');
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    doc.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });
  return doc.output('blob');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadNoteSheetPdf(canvases: HTMLCanvasElement[], filenameBase: string): void {
  if (canvases.length === 0) return;
  const blob = createNoteSheetPdfBlob(canvases);
  triggerDownload(blob, `${filenameBase}.pdf`);
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('ไม่สามารถสร้างไฟล์รูป PNG ได้'));
    }, 'image/png');
  });
}

export async function downloadNoteSheetPng(
  canvases: HTMLCanvasElement[],
  filenameBase: string,
): Promise<void> {
  for (let i = 0; i < canvases.length; i += 1) {
    const blob = await canvasToPngBlob(canvases[i]);
    const name = canvases.length === 1 ? `${filenameBase}.png` : `${filenameBase}-p${i + 1}.png`;
    triggerDownload(blob, name);
  }
}

export async function shareNoteSheetFile(
  canvases: HTMLCanvasElement[],
  format: 'pdf' | 'png',
  title: string,
  textSummary: string,
  filenameBase: string,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (canvases.length === 0) return 'cancelled';
  const blob = format === 'pdf' ? createNoteSheetPdfBlob(canvases) : await canvasToPngBlob(canvases[0]);
  const mime = format === 'pdf' ? 'application/pdf' : 'image/png';
  const fileName = `${filenameBase}.${format}`;
  const file = new File([blob], fileName, { type: mime });

  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
  };

  if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
    try {
      await nav.share({ title, text: textSummary, files: [file] });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
      // Fall through to download fallback
    }
  }

  triggerDownload(blob, fileName);
  return 'downloaded';
}

export function printNoteSheetCanvases(canvases: HTMLCanvasElement[], title: string): void {
  if (canvases.length === 0) return;
  const imgs = canvases
    .map(
      (c) =>
        `<div class="sheet"><img src="${c.toDataURL('image/jpeg', 0.94)}" alt="${title}" /></div>`,
    )
    .join('');

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!doctype html><html><head><title>${title}</title>
    <style>
      @page { size: A4; margin: 0; }
      body { margin: 0; padding: 0; background: #fff; }
      .sheet { width: 210mm; height: 297mm; page-break-after: always; overflow: hidden; }
      .sheet:last-child { page-break-after: auto; }
      img { width: 100%; height: 100%; object-fit: contain; display: block; }
    </style>
  </head><body>${imgs}</body></html>`);
  doc.close();

  window.setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  }, 300);
}

export function formatNoteSheetThaiText(payload: NoteSheetPayload): string {
  const lines: string[] = [];
  lines.push(`[${payload.title}] ${payload.shopName}`);
  lines.push(`${payload.subtitle}`);
  lines.push('');

  for (const g of payload.groups) {
    const headerAmt =
      payload.kind === 'checkout_bill'
        ? formatBaht(g.totalAmount)
        : g.totalOwed > 0
          ? `ค้าง ${formatBaht(g.totalOwed)}`
          : 'ชำระครบแล้ว';
    lines.push(`- ${g.groupTitle} (${headerAmt})`);
    g.items.forEach((it, idx) => {
      const check = it.status === 'paid' ? '[x]' : '[ ]';
      const amt =
        it.status === 'paid'
          ? formatBaht(it.totalAmount)
          : formatBaht(Math.max(0, it.totalAmount - it.paidAmount));
      lines.push(`  ${check} ${idx + 1}. ${it.name} (${it.quantity}×${formatBaht(it.unitPrice)}) = ${amt}`);
      if (it.note?.trim()) {
        lines.push(`     โน๊ต: ${it.note.trim()}`);
      }
    });
    lines.push('');
  }

  if (payload.kind === 'checkout_bill') {
    if ((payload.discountAmount ?? 0) > 0) lines.push(`ส่วนลด: ${formatBaht(payload.discountAmount!)}`);
    if ((payload.vatAmount ?? 0) > 0) lines.push(`VAT 7%: ${formatBaht(payload.vatAmount!)}`);
    lines.push(`รวมสุทธิทั้งหมด: ${formatBaht(payload.grandTotal)}`);
  } else {
    lines.push(`รวมค้างชำระทั้งหมด: ${formatBaht(payload.grandOwed)}`);
    if (payload.grandPaid > 0) lines.push(`ชำระแล้วรวม: ${formatBaht(payload.grandPaid)}`);
  }

  if (payload.footerNote?.trim()) {
    lines.push('');
    lines.push(payload.footerNote.trim());
  }
  return lines.join('\n');
}

export function buildCreditBookNotePayload(params: {
  shopName: string;
  credits: CreditEntry[];
  customerSummaries: CustomerCreditSummary[];
  scope: 'unpaid' | 'all' | string;
  footerNote?: string;
}): NoteSheetPayload {
  const { shopName, customerSummaries, scope, footerNote } = params;
  const today = getTodayISO();

  let selectedSummaries = customerSummaries;
  let title = 'สมุดเซ็นของ';
  let subtitle = `สรุปรายการค้างชำระ ณ ${formatThaiDate(today)}`;
  let kind: NoteSheetPayload['kind'] = 'credit_summary';

  if (scope === 'unpaid') {
    selectedSummaries = customerSummaries
      .map((cs) => ({ ...cs, items: cs.items.filter((i) => i.status !== 'paid') }))
      .filter((cs) => cs.items.length > 0);
  } else if (scope === 'all') {
    subtitle = `สรุปบิลเซ็นของทั้งหมด ณ ${formatThaiDate(today)}`;
    selectedSummaries = customerSummaries.filter((cs) => cs.items.length > 0);
  } else {
    title = 'ใบแจ้งยอดเซ็นของ';
    subtitle = `คุณ${scope} · ณ ${formatThaiDate(today)}`;
    kind = 'customer_bill';
    selectedSummaries = customerSummaries.filter((cs) => cs.customerName === scope);
  }

  const groups: NoteSheetGroup[] = selectedSummaries.map((cs) => {
    const totalAmount = cs.items.reduce((s, i) => s + i.totalAmount, 0);
    const totalPaid = cs.items.reduce((s, i) => s + i.paidAmount, 0);
    const totalOwed = cs.items.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);
    return {
      groupTitle: cs.customerName,
      subtitle: cs.phoneOrTag ? `ติดต่อ: ${cs.phoneOrTag}` : undefined,
      totalAmount,
      totalPaid,
      totalOwed,
      items: cs.items.map((it) => ({
        id: it.id,
        name: it.itemName,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        totalAmount: it.totalAmount,
        paidAmount: it.paidAmount,
        status: it.status,
        date: it.date,
        dueDate: it.dueDate,
        note: it.note || undefined,
      })),
    };
  });

  return {
    title,
    subtitle,
    shopName,
    generatedDate: today,
    kind,
    groups,
    grandTotal: groups.reduce((s, g) => s + g.totalAmount, 0),
    grandOwed: groups.reduce((s, g) => s + g.totalOwed, 0),
    grandPaid: groups.reduce((s, g) => s + g.totalPaid, 0),
    footerNote,
  };
}

export function buildCreditScanNotePayload(params: {
  shopName: string;
  items: CreditScanItem[];
  footerNote?: string;
}): NoteSheetPayload {
  const today = getTodayISO();
  const byCustomer = new Map<string, CreditScanItem[]>();
  for (const it of params.items) {
    const key = it.customerName.trim() || 'ยังไม่ระบุชื่อลูกค้า';
    const arr = byCustomer.get(key) ?? [];
    arr.push(it);
    byCustomer.set(key, arr);
  }

  const groups: NoteSheetGroup[] = Array.from(byCustomer.entries()).map(([customer, rows]) => {
    const total = rows.reduce((s, r) => s + Math.max(1, r.quantity) * Math.max(0, r.unitPrice), 0);
    return {
      groupTitle: customer,
      subtitle: rows.find((r) => r.phoneOrTag)?.phoneOrTag,
      totalAmount: total,
      totalPaid: 0,
      totalOwed: total,
      items: rows.map((r) => ({
        id: r.id,
        name: r.itemName,
        quantity: Math.max(1, r.quantity),
        unit: r.unit,
        unitPrice: Math.max(0, r.unitPrice),
        totalAmount: Math.max(1, r.quantity) * Math.max(0, r.unitPrice),
        paidAmount: 0,
        status: 'unpaid',
        date: r.date || today,
        dueDate: r.dueDate,
        note: r.note || undefined,
      })),
    };
  });

  const grandTotal = groups.reduce((s, g) => s + g.totalAmount, 0);
  return {
    title: 'บันทึกเซ็นของ',
    subtitle: `สรุปจากการสแกนรูป ณ ${formatThaiDate(today)}`,
    shopName: params.shopName,
    generatedDate: today,
    kind: groups.length === 1 ? 'customer_bill' : 'credit_summary',
    groups,
    grandTotal,
    grandOwed: grandTotal,
    grandPaid: 0,
    footerNote: params.footerNote,
  };
}

export function buildCheckoutNotePayload(params: {
  shopName: string;
  items: ScanLineItem[];
  discountAmount: number;
  vatAmount: number;
  grandTotal: number;
  footerNote?: string;
}): NoteSheetPayload {
  const today = getTodayISO();
  const group: NoteSheetGroup = {
    groupTitle: 'สรุปรายการคิดเงิน',
    subtitle: `วันที่ ${formatThaiDate(today)}`,
    totalAmount: params.grandTotal,
    totalPaid: params.grandTotal,
    totalOwed: 0,
    items: params.items.map((it) => {
      const lineTotal = Math.max(1, it.quantity) * Math.max(0, it.unitPrice);
      return {
        id: it.id,
        name: it.name,
        quantity: Math.max(1, it.quantity),
        unit: it.unit,
        unitPrice: Math.max(0, it.unitPrice),
        totalAmount: lineTotal,
        paidAmount: lineTotal,
        status: 'paid',
        note: it.note,
      };
    }),
  };

  return {
    title: 'ใบสรุปยอดขาย',
    subtitle: `${params.shopName} · ${formatThaiDate(today)}`,
    shopName: params.shopName,
    generatedDate: today,
    kind: 'checkout_bill',
    groups: [group],
    grandTotal: params.grandTotal,
    grandOwed: 0,
    grandPaid: params.grandTotal,
    discountAmount: params.discountAmount,
    vatAmount: params.vatAmount,
    footerNote: params.footerNote,
  };
}
