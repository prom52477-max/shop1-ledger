export const STAGE_W = 1440;
export const STAGE_H = 900;

export interface MountainTextureSet {
  day: HTMLCanvasElement;
  dayBlur: HTMLCanvasElement;
  night: HTMLCanvasElement;
  nightBlur: HTMLCanvasElement;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ridgeY(x: number, baseY: number, amp: number, f1: number, f2: number, phase: number): number {
  return (
    baseY -
    Math.sin(x * f1 + phase) * amp -
    Math.sin(x * f2 + phase * 1.9) * (amp * 0.42) -
    Math.cos(x * f1 * 2.6 + phase * 0.7) * (amp * 0.16)
  );
}

function drawTwinPagodas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  isNight: boolean,
): void {
  const drawOne = (cx: number, baseY: number, s: number, isGold: boolean) => {
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(s, s);
    const body = isNight ? (isGold ? '#856c44' : '#53627a') : isGold ? '#f6d483' : '#f1ede4';
    const shade = isNight ? '#1e293b' : isGold ? '#c9933b' : '#b8b0a3';

    ctx.fillStyle = shade;
    ctx.fillRect(-14, -6, 28, 8);
    ctx.fillStyle = body;
    ctx.fillRect(-11, -12, 22, 6);
    ctx.fillRect(-8, -17, 16, 5);

    ctx.beginPath();
    ctx.moveTo(-7, -17);
    ctx.quadraticCurveTo(-8, -28, 0, -34);
    ctx.quadraticCurveTo(8, -28, 7, -17);
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-2.2, -33);
    ctx.lineTo(0, -52);
    ctx.lineTo(2.2, -33);
    ctx.closePath();
    ctx.fillStyle = isNight ? '#cbd5e1' : isGold ? '#fff3c4' : '#e2ddd4';
    ctx.fill();

    if (isNight) {
      const g = ctx.createRadialGradient(0, -24, 1, 0, -24, 24);
      g.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
      g.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -24, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  drawOne(x - 16 * scale, y + 3, scale * 0.94, true);
  drawOne(x + 17 * scale, y + 5, scale * 0.8, false);
}

function drawPineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  h: number,
  color: string,
  highlight: string,
): void {
  ctx.save();
  ctx.translate(x, baseY);
  const trunkW = Math.max(4, h * 0.055);
  ctx.fillStyle = color;
  ctx.fillRect(-trunkW / 2, -h * 0.25, trunkW, h * 0.27);
  const tiers = 6;
  for (let i = 0; i < tiers; i += 1) {
    const t = i / (tiers - 1);
    const topY = -h * (0.28 + t * 0.66);
    const botY = -h * (0.14 + t * 0.56);
    const w = h * (0.28 - t * 0.19);
    ctx.beginPath();
    ctx.moveTo(0, topY - h * 0.09);
    ctx.lineTo(-w, botY + h * 0.02);
    ctx.quadraticCurveTo(-w * 0.3, botY - h * 0.02, 0, botY);
    ctx.quadraticCurveTo(w * 0.3, botY - h * 0.02, w, botY + h * 0.02);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, topY - h * 0.09);
    ctx.lineTo(w * 0.65, botY - h * 0.01);
    ctx.lineTo(0, botY - h * 0.04);
    ctx.closePath();
    ctx.fillStyle = highlight;
    ctx.fill();
  }
  ctx.restore();
}

function drawMistBand(ctx: CanvasRenderingContext2D, y: number, height: number, midColor: string): void {
  const g = ctx.createLinearGradient(0, y - height * 0.5, 0, y + height * 0.65);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, midColor);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y - height * 0.5, STAGE_W, height * 1.15);
}

function drawUpperWorld(
  ctx: CanvasRenderingContext2D,
  isNight: boolean,
  rng: () => number,
): { lakeY: number; villageLights: Array<{ x: number; y: number }> } {
  const lakeY = 640;
  const sky = ctx.createLinearGradient(0, 0, 0, lakeY);
  if (!isNight) {
    sky.addColorStop(0, '#4482c2');
    sky.addColorStop(0.36, '#7cb2e0');
    sky.addColorStop(0.68, '#d9d4df');
    sky.addColorStop(0.86, '#f6c89d');
    sky.addColorStop(1, '#ffe4be');
  } else {
    sky.addColorStop(0, '#050c1d');
    sky.addColorStop(0.45, '#0c1d3b');
    sky.addColorStop(0.82, '#173056');
    sky.addColorStop(1, '#244068');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_W, lakeY + 4);

  if (!isNight) {
    const sx = 975;
    const sy = 228;
    const halo = ctx.createRadialGradient(sx, sy, 12, sx, sy, 360);
    halo.addColorStop(0, 'rgba(255, 252, 232, 0.98)');
    halo.addColorStop(0.14, 'rgba(255, 236, 179, 0.78)');
    halo.addColorStop(0.42, 'rgba(249, 198, 138, 0.34)');
    halo.addColorStop(1, 'rgba(249, 198, 138, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sx, sy, 360, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff9e6';
    ctx.beginPath();
    ctx.arc(sx, sy, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 6; i += 1) {
      const ang = -0.3 + i * 0.24;
      const beam = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * 520, sy + Math.sin(ang) * 520);
      beam.addColorStop(0, 'rgba(255,244,210,0.16)');
      beam.addColorStop(1, 'rgba(255,244,210,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang - 0.04) * 560, sy + Math.sin(ang - 0.04) * 560);
      ctx.lineTo(sx + Math.cos(ang + 0.04) * 560, sy + Math.sin(ang + 0.04) * 560);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const drawCloud = (cx: number, cy: number, w: number, h: number, alpha: number) => {
      ctx.save();
      ctx.fillStyle = `rgba(255, 248, 240, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - w * 0.48, cy + h * 0.22, w * 0.58, h * 0.65, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + w * 0.45, cy + h * 0.18, w * 0.62, h * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawCloud(280, 148, 128, 16, 0.46);
    drawCloud(610, 118, 152, 18, 0.38);
    drawCloud(1190, 145, 115, 14, 0.44);
    drawCloud(450, 218, 96, 11, 0.32);
    drawCloud(1300, 260, 108, 12, 0.35);
  } else {
    for (let i = 0; i < 190; i += 1) {
      const x = rng() * STAGE_W;
      const y = rng() * (lakeY * 0.72);
      const r = 0.6 + rng() * 1.7;
      const a = 0.25 + rng() * 0.72;
      ctx.fillStyle = i % 11 === 0 ? `rgba(254, 240, 138, ${a})` : `rgba(226, 238, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const mx = 1020;
    const my = 186;
    const mhalo = ctx.createRadialGradient(mx, my, 10, mx, my, 240);
    mhalo.addColorStop(0, 'rgba(226, 238, 255, 0.75)');
    mhalo.addColorStop(0.24, 'rgba(147, 197, 253, 0.28)');
    mhalo.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = mhalo;
    ctx.beginPath();
    ctx.arc(mx, my, 240, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.arc(mx, my, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(203, 213, 225, 0.5)';
    ctx.beginPath();
    ctx.arc(mx - 8, my - 5, 7, 0, Math.PI * 2);
    ctx.arc(mx + 10, my + 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const layers = !isNight
    ? [
        { base: 368, amp: 58, f1: 0.0042, f2: 0.011, p: 0.4, col: '#9dbad6', mist: 0.48, h: 78 },
        { base: 424, amp: 66, f1: 0.0038, f2: 0.009, p: 2.1, col: '#779cb9', mist: 0.52, h: 86 },
        { base: 486, amp: 68, f1: 0.0045, f2: 0.012, p: 4.0, col: '#507d89', mist: 0.44, h: 82 },
        { base: 548, amp: 56, f1: 0.0052, f2: 0.013, p: 1.4, col: '#2f5a5d', mist: 0.34, h: 68 },
        { base: 602, amp: 44, f1: 0.0061, f2: 0.015, p: 3.3, col: '#193d3a', mist: 0.22, h: 52 },
      ]
    : [
        { base: 368, amp: 58, f1: 0.0042, f2: 0.011, p: 0.4, col: '#243c5e', mist: 0.2, h: 78 },
        { base: 424, amp: 66, f1: 0.0038, f2: 0.009, p: 2.1, col: '#1b314e', mist: 0.22, h: 86 },
        { base: 486, amp: 68, f1: 0.0045, f2: 0.012, p: 4.0, col: '#13273f', mist: 0.19, h: 82 },
        { base: 548, amp: 56, f1: 0.0052, f2: 0.013, p: 1.4, col: '#0d1f30', mist: 0.15, h: 68 },
        { base: 602, amp: 44, f1: 0.0061, f2: 0.015, p: 3.3, col: '#091722', mist: 0.12, h: 52 },
      ];

  const villageLights: Array<{ x: number; y: number }> = [];

  layers.forEach((L, idx) => {
    ctx.beginPath();
    ctx.moveTo(0, lakeY + 4);
    for (let x = 0; x <= STAGE_W; x += 8) {
      ctx.lineTo(x, ridgeY(x, L.base, L.amp, L.f1, L.f2, L.p));
    }
    ctx.lineTo(STAGE_W, lakeY + 4);
    ctx.closePath();

    const rg = ctx.createLinearGradient(0, L.base - L.amp, 0, lakeY);
    rg.addColorStop(0, L.col);
    rg.addColorStop(1, isNight ? '#07121e' : idx < 2 ? '#c5d6e2' : '#173835');
    ctx.fillStyle = rg;
    ctx.fill();

    ctx.beginPath();
    for (let x = 0; x <= STAGE_W; x += 12) {
      const y = ridgeY(x, L.base, L.amp, L.f1, L.f2, L.p);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = isNight ? 'rgba(186, 214, 255, 0.15)' : 'rgba(255, 244, 224, 0.34)';
    ctx.lineWidth = idx === 0 ? 1.5 : 2;
    ctx.stroke();

    // Twin small pagodas perched on Ridge Layer 2
    if (idx === 1) {
      const px = 1024;
      const py = ridgeY(px, L.base, L.amp, L.f1, L.f2, L.p);
      drawTwinPagodas(ctx, px, py, 1.05, isNight);
    }

    // Warm orange hilltop village lights at night on ridges 3 & 4
    if (isNight && (idx === 2 || idx === 3)) {
      const clusters = idx === 2 ? [460, 1080] : [650, 930, 1210];
      clusters.forEach((cx) => {
        for (let k = 0; k < 11; k += 1) {
          const lx = cx + (rng() - 0.5) * 110;
          const crest = ridgeY(lx, L.base, L.amp, L.f1, L.f2, L.p);
          const ly = crest + 18 + rng() * 34;
          if (ly < lakeY - 12) {
            const glowR = 5 + rng() * 9;
            const lg = ctx.createRadialGradient(lx, ly, 0.5, lx, ly, glowR);
            lg.addColorStop(0, k % 3 === 0 ? 'rgba(254, 240, 138, 0.98)' : 'rgba(251, 146, 60, 0.95)');
            lg.addColorStop(0.4, 'rgba(245, 158, 11, 0.48)');
            lg.addColorStop(1, 'rgba(245, 158, 11, 0)');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.arc(lx, ly, glowR, 0, Math.PI * 2);
            ctx.fill();
            villageLights.push({ x: lx, y: ly });
          }
        }
      });
    }

    const mColor = isNight ? `rgba(148, 184, 224, ${L.mist})` : `rgba(255, 250, 244, ${L.mist})`;
    drawMistBand(ctx, L.base + L.amp * 0.48, L.h, mColor);
  });

  return { lakeY, villageLights };
}

function drawScene(isNight: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = STAGE_W;
  canvas.height = STAGE_H;
  const ctx = canvas.getContext('2d')!;
  const rng = mulberry32(20261227);

  const upper = document.createElement('canvas');
  upper.width = STAGE_W;
  upper.height = 644;
  const uctx = upper.getContext('2d')!;
  const { lakeY, villageLights } = drawUpperWorld(uctx, isNight, rng);
  ctx.drawImage(upper, 0, 0);

  // Mirror upper mountains + pagodas + sky into lake
  ctx.save();
  ctx.translate(0, lakeY * 2);
  ctx.scale(1, -1);
  ctx.globalAlpha = 0.86;
  ctx.drawImage(upper, 0, lakeY - 260, STAGE_W, 260, 0, lakeY, STAGE_W, 260);
  ctx.restore();

  const wg = ctx.createLinearGradient(0, lakeY, 0, STAGE_H);
  if (!isNight) {
    wg.addColorStop(0, 'rgba(220, 206, 194, 0.28)');
    wg.addColorStop(0.28, 'rgba(72, 118, 134, 0.34)');
    wg.addColorStop(1, 'rgba(21, 52, 62, 0.56)');
  } else {
    wg.addColorStop(0, 'rgba(30, 58, 95, 0.35)');
    wg.addColorStop(0.45, 'rgba(11, 25, 45, 0.52)');
    wg.addColorStop(1, 'rgba(5, 11, 22, 0.72)');
  }
  ctx.fillStyle = wg;
  ctx.fillRect(0, lakeY, STAGE_W, STAGE_H - lakeY);

  // Sun / moon shimmer streak across lake
  const reflX = isNight ? 1020 : 975;
  for (let i = 0; i < 42; i += 1) {
    const ry = lakeY + 6 + i * 6;
    const rw = (isNight ? 42 : 76) + Math.sin(i * 1.4) * 28 + i * 2.2;
    const alpha = Math.max(0.03, (isNight ? 0.3 : 0.42) * (1 - i / 48));
    ctx.fillStyle = isNight ? `rgba(219, 234, 254, ${alpha})` : `rgba(255, 236, 184, ${alpha})`;
    ctx.fillRect(reflX - rw / 2 + Math.sin(i * 2.1) * 16, ry, rw, 2.2);
  }

  if (isNight) {
    villageLights.forEach((vl, i) => {
      const refY = lakeY + 12 + (i % 7) * 18 + (vl.y - 440) * 0.25;
      if (refY < STAGE_H - 10) {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.22)';
        ctx.fillRect(vl.x - 9, refY, 18, 2.4);
      }
    });
  }

  // Water ripples
  for (let i = 0; i < 65; i += 1) {
    const rx = rng() * STAGE_W;
    const ry = lakeY + 8 + rng() * (STAGE_H - lakeY - 12);
    const rw = 28 + rng() * 110;
    ctx.fillStyle = isNight ? 'rgba(203, 213, 225, 0.08)' : 'rgba(255, 250, 240, 0.22)';
    ctx.fillRect(rx, ry, rw, 1.3);
  }

  // Bottom-left sandy beach
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 742);
  ctx.bezierCurveTo(130, 756, 230, 818, 438, 900);
  ctx.lineTo(0, 900);
  ctx.closePath();
  const sg = ctx.createLinearGradient(0, 745, 390, 900);
  if (!isNight) {
    sg.addColorStop(0, '#ead4b0');
    sg.addColorStop(0.55, '#d5b58a');
    sg.addColorStop(1, '#aa8a62');
  } else {
    sg.addColorStop(0, '#363b47');
    sg.addColorStop(0.6, '#232833');
    sg.addColorStop(1, '#141821');
  }
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 742);
  ctx.bezierCurveTo(130, 756, 230, 818, 438, 900);
  ctx.strokeStyle = isNight ? 'rgba(148, 163, 184, 0.30)' : 'rgba(255, 252, 245, 0.62)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Pine trees framing both sides
  const pineCol = isNight ? '#061019' : '#0f2b27';
  const pineHi = isNight ? 'rgba(148, 184, 224, 0.14)' : 'rgba(246, 208, 148, 0.22)';
  drawPineTree(ctx, 34, 835, 320, pineCol, pineHi);
  drawPineTree(ctx, 98, 868, 255, pineCol, pineHi);
  drawPineTree(ctx, 162, 895, 195, pineCol, pineHi);
  drawPineTree(ctx, -6, 865, 270, pineCol, pineHi);
  drawPineTree(ctx, 1408, 882, 340, pineCol, pineHi);
  drawPineTree(ctx, 1344, 895, 250, pineCol, pineHi);
  drawPineTree(ctx, 1286, 904, 185, pineCol, pineHi);
  drawPineTree(ctx, 1450, 900, 290, pineCol, pineHi);

  return canvas;
}

function makeBlurredCopy(src: HTMLCanvasElement): HTMLCanvasElement {
  const bw = Math.round(STAGE_W / 2);
  const bh = Math.round(STAGE_H / 2);
  const out = document.createElement('canvas');
  out.width = bw;
  out.height = bh;
  const octx = out.getContext('2d')!;
  const pad = 24;
  const tmp = document.createElement('canvas');
  tmp.width = bw + pad * 2;
  tmp.height = bh + pad * 2;
  const tctx = tmp.getContext('2d')!;
  tctx.drawImage(src, 0, 0, STAGE_W, STAGE_H, pad, pad, bw, bh);
  // Clamp-edge padding so blur does not bleed dark corners
  tctx.drawImage(tmp, pad, pad, bw, 1, pad, 0, bw, pad);
  tctx.drawImage(tmp, pad, pad + bh - 1, bw, 1, pad, pad + bh, bw, pad);
  tctx.drawImage(tmp, pad, pad, 1, bh, 0, pad, pad, bh);
  tctx.drawImage(tmp, pad + bw - 1, pad, 1, bh, pad + bw, pad, pad, bh);

  if (typeof (octx as { filter?: string }).filter === 'string') {
    octx.filter = 'blur(10px) saturate(118%)';
    octx.drawImage(tmp, -pad, -pad);
    octx.filter = 'none';
  } else {
    const s1 = document.createElement('canvas');
    s1.width = 180;
    s1.height = 112;
    s1.getContext('2d')!.drawImage(src, 0, 0, 180, 112);
    (octx as CanvasRenderingContext2D).drawImage(s1, 0, 0, bw, bh);
  }
  return out;
}

let cachedBaseTextures: { day: HTMLCanvasElement; night: HTMLCanvasElement } | null = null;
let cachedTextures: MountainTextureSet | null = null;

export function createMountainBaseTextures(): { day: HTMLCanvasElement; night: HTMLCanvasElement } {
  if (cachedBaseTextures) return cachedBaseTextures;
  cachedBaseTextures = {
    day: drawScene(false),
    night: drawScene(true),
  };
  return cachedBaseTextures;
}

export function createMountainTextures(): MountainTextureSet {
  if (cachedTextures) return cachedTextures;
  const base = createMountainBaseTextures();
  cachedTextures = {
    day: base.day,
    dayBlur: makeBlurredCopy(base.day),
    night: base.night,
    nightBlur: makeBlurredCopy(base.night),
  };
  return cachedTextures;
}

export function paintBackdropCanvas(
  target: HTMLCanvasElement,
  source: HTMLCanvasElement,
  maxWidth = STAGE_W,
): void {
  const w = Math.min(STAGE_W, Math.max(360, Math.round(maxWidth)));
  const h = Math.round((w * STAGE_H) / STAGE_W);
  target.width = w;
  target.height = h;
  const ctx = target.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
}
