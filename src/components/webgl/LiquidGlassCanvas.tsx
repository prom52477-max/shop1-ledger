import React, { useEffect, useRef } from 'react';
import { createMountainTextures, STAGE_H, STAGE_W } from '../../utils/mountainScene';
import type { ComputedDesktopLayout, GlassRect, LiquidPageIndex } from './liquidLayouts';

interface LiquidGlassCanvasProps {
  page: LiquidPageIndex;
  isNight: boolean;
  layout: ComputedDesktopLayout;
  paused?: boolean;
  onWebglFallback?: (fallback: boolean) => void;
}

interface CardSlot {
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  r: number;
  active: number;
}

const MAX_CARDS = 9;
const MAX_BUFFER_W = 1600;

function padLayout(layout: readonly GlassRect[], viewW: number, viewH: number): CardSlot[] {
  const out: CardSlot[] = [];
  for (let i = 0; i < MAX_CARDS; i += 1) {
    if (i < layout.length) {
      const L = layout[i];
      out.push({ cx: L.x + L.w / 2, cy: L.y + L.h / 2, hw: L.w / 2, hh: L.h / 2, r: L.r, active: 1 });
    } else {
      out.push({ cx: viewW * 0.58, cy: viewH * 0.54, hw: 100, hh: 66, r: 22, active: 0 });
    }
  }
  return out;
}

function toCentered(r: GlassRect): [number, number, number, number] {
  return [r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2];
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const VERT_SRC = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    vUv.y = 1.0 - vUv.y;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

// Optimized SDF shader: single mapCards per pixel, 2-tap forward normal,
// skipped drop-shadow evaluations inside glass, aspect-preserving cover UV.
const FRAG_SRC = `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D uTexDay;
  uniform sampler2D uTexDayBlur;
  uniform sampler2D uTexNight;
  uniform sampler2D uTexNightBlur;

  uniform vec2 uRes;
  uniform vec2 uTexRes;
  uniform float uNight;
  uniform float uMeltK;
  uniform vec2 uMouse;
  uniform float uMouseActive;

  uniform vec4 uSidebarRect;
  uniform vec4 uTopBarRect;
  uniform float uSidebarR;
  uniform float uTopBarR;

  uniform vec4 uCardRect[9];
  uniform vec2 uCardMeta[9];

  vec2 coverUv(vec2 uv) {
    float viewAspect = uRes.x / max(uRes.y, 1.0);
    float texAspect = uTexRes.x / max(uTexRes.y, 1.0);
    vec2 scale = viewAspect > texAspect
      ? vec2(1.0, texAspect / viewAspect)
      : vec2(viewAspect / texAspect, 1.0);
    return (uv - 0.5) * scale + 0.5;
  }

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  float sminPoly(float a, float b, float k) {
    if (k <= 0.001) return min(a, b);
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  float mapCards(vec2 p) {
    float d = 10000.0;
    for (int i = 0; i < 9; i++) {
      float act = uCardMeta[i].y;
      if (act > 0.01) {
        vec2 b = uCardRect[i].zw * mix(0.25, 1.0, act);
        float r = min(uCardMeta[i].x, min(b.x, b.y));
        float di = sdRoundBox(p - uCardRect[i].xy, b, r) + (1.0 - act) * 24.0;
        d = sminPoly(d, di, uMeltK);
      }
    }
    return d;
  }

  float mapAll(vec2 p) {
    float dc = mapCards(p);
    float ds = sdRoundBox(p - uSidebarRect.xy, uSidebarRect.zw, uSidebarR);
    float dt = sdRoundBox(p - uTopBarRect.xy, uTopBarRect.zw, uTopBarR);
    return min(dc, min(ds, dt));
  }

  vec3 sampleBg(vec2 uv) {
    vec2 cUv = clamp(uv, 0.001, 0.999);
    return mix(texture2D(uTexDay, cUv).rgb, texture2D(uTexNight, cUv).rgb, uNight);
  }

  vec3 sampleBlur(vec2 uv) {
    vec2 cUv = clamp(uv, 0.001, 0.999);
    return mix(texture2D(uTexDayBlur, cUv).rgb, texture2D(uTexNightBlur, cUv).rgb, uNight);
  }

  void main() {
    vec2 p = vUv * uRes;
    vec2 bgUv = coverUv(vUv);

    float dc = mapCards(p);
    float ds = sdRoundBox(p - uSidebarRect.xy, uSidebarRect.zw, uSidebarR);
    float dt = sdRoundBox(p - uTopBarRect.xy, uTopBarRect.zw, uTopBarR);
    float d = min(dc, min(ds, dt));

    vec3 outside = vec3(0.0);
    if (d > -1.5) {
      vec3 bg = sampleBg(bgUv);
      float shadow = exp(-max(d, 0.0) * 0.060) * mix(0.24, 0.44, uNight);
      float dShift = mapAll(p - vec2(0.0, 9.0));
      float dropShadow = exp(-max(dShift, 0.0) * 0.048) * mix(0.18, 0.34, uNight);
      outside = bg * (1.0 - clamp(shadow * 0.45 + dropShadow * 0.55, 0.0, 0.58));
      if (d > 1.2) {
        gl_FragColor = vec4(outside, 1.0);
        return;
      }
    }

    // 2-tap forward difference SDF normal (half the SDF cost of central difference)
    float eps = 2.0;
    vec2 grad = vec2(
      mapAll(p + vec2(eps, 0.0)) - d,
      mapAll(p + vec2(0.0, eps)) - d
    );
    vec2 n = normalize(grad + vec2(0.0001));

    // Edge lens refraction + subtle RGB chromatic dispersion
    float insideDist = max(-d, 0.0);
    float edgeBand = exp(-insideDist * 0.065);
    float meltBoost = 1.0 + (uMeltK / 150.0) * 0.65;
    vec2 refractOffset = -n * edgeBand * (36.0 * meltBoost) / uRes;

    float rC = sampleBlur(bgUv + refractOffset * 0.84).r;
    float gC = sampleBlur(bgUv + refractOffset * 1.00).g;
    float bC = sampleBlur(bgUv + refractOffset * 1.16).b;
    vec3 glassSample = vec3(rC, gC, bC);

    float lum = dot(glassSample, vec3(0.299, 0.587, 0.114));
    float dayWhiteAmt = clamp(mix(0.78, 0.50, smoothstep(0.20, 0.78, lum)), 0.46, 0.80);
    vec3 dayGlass = mix(glassSample, vec3(0.985, 0.992, 1.0), dayWhiteAmt);

    vec3 nightBase = vec3(0.048, 0.095, 0.175);
    vec3 nightGlass = mix(glassSample * 0.56, nightBase, 0.64);
    vec3 glassCol = mix(dayGlass, nightGlass, uNight);

    if (dc < 0.0 && uMeltK > 1.0) {
      float pulse = (uMeltK / 150.0) * 0.14 * edgeBand;
      glassCol += mix(vec3(0.85, 0.95, 1.0), vec3(0.35, 0.65, 1.0), uNight) * pulse;
    }

    float rimLine = exp(-insideDist * 0.28);
    float topLeft = clamp(dot(-n, normalize(vec2(0.72, 0.69))), 0.0, 1.0);
    float bottomRight = clamp(dot(n, normalize(vec2(0.72, 0.69))), 0.0, 1.0);
    float spec = rimLine * (topLeft * mix(0.62, 0.42, uNight) + bottomRight * mix(0.18, 0.16, uNight));
    glassCol += vec3(1.0) * spec;

    float hairline = smoothstep(2.4, 0.0, abs(d + 1.0));
    glassCol = mix(glassCol, mix(vec3(1.0), vec3(0.78, 0.88, 1.0), uNight), hairline * mix(0.55, 0.28, uNight));

    float mdr = length(p - uMouse) / 210.0;
    float mouseGlow = exp(-mdr * mdr) * uMouseActive;
    glassCol += mix(vec3(1.0, 0.99, 0.97), vec3(0.68, 0.84, 1.0), uNight) * mouseGlow * mix(0.17, 0.15, uNight);

    float alpha = smoothstep(1.1, -1.1, d);
    gl_FragColor = vec4(mix(outside, glassCol, alpha), 1.0);
  }
`;

export const LiquidGlassCanvas: React.FC<LiquidGlassCanvasProps> = ({
  page,
  isNight,
  layout,
  paused = false,
  onWebglFallback,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scheduleDrawRef = useRef<() => void>(() => {});
  const pausedRef = useRef(paused);
  const layoutRef = useRef(layout);

  const animRef = useRef({
    curCards: padLayout(layout.pages[page], layout.viewW, layout.viewH),
    fromCards: padLayout(layout.pages[page], layout.viewW, layout.viewH),
    toCards: padLayout(layout.pages[page], layout.viewW, layout.viewH),
    melting: false,
    meltStart: 0,
    nightCur: isNight ? 1 : 0,
    nightFrom: isNight ? 1 : 0,
    nightTarget: isNight ? 1 : 0,
    nightStart: 0,
    nightAnimating: false,
    mouseX: layout.viewW * 0.5,
    mouseY: layout.viewH * 0.5,
    mouseActive: 0,
    lastPage: page,
    lastNight: isNight,
    dirtyLayout: true,
  });

  // Trigger Melt transition when page changes
  useEffect(() => {
    const st = animRef.current;
    if (st.lastPage === page) return;
    st.lastPage = page;
    st.fromCards = st.curCards.map((c) => ({ ...c }));
    st.toCards = padLayout(layoutRef.current.pages[page], layoutRef.current.viewW, layoutRef.current.viewH);
    st.meltStart = performance.now();
    st.melting = true;
    scheduleDrawRef.current();
  }, [page]);

  // Trigger 1.4s Day/Night crossfade
  useEffect(() => {
    const st = animRef.current;
    const target = isNight ? 1 : 0;
    if (st.lastNight === isNight) return;
    st.lastNight = isNight;
    st.nightFrom = st.nightCur;
    st.nightTarget = target;
    st.nightStart = performance.now();
    st.nightAnimating = true;
    scheduleDrawRef.current();
  }, [isNight]);

  // Update dynamic viewport layout cleanly on resize
  useEffect(() => {
    layoutRef.current = layout;
    const st = animRef.current;
    const nextCards = padLayout(layout.pages[page], layout.viewW, layout.viewH);
    st.toCards = nextCards;
    if (!st.melting) {
      st.curCards = nextCards.map((c) => ({ ...c }));
    }
    st.dirtyLayout = true;
    scheduleDrawRef.current();
  }, [layout, page]);

  // Pause redraws while full-screen modal covers the shader; refresh once when unpaused
  useEffect(() => {
    const wasPaused = pausedRef.current;
    pausedRef.current = paused;
    if (wasPaused && !paused) {
      scheduleDrawRef.current();
    }
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
    } catch {
      gl = null;
    }

    if (!gl) {
      onWebglFallback?.(true);
      return undefined;
    }

    const compile = (type: number, src: string) => {
      const sh = gl!.createShader(type);
      if (!sh) return null;
      gl!.shaderSource(sh, src);
      gl!.compileShader(sh);
      if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS)) {
        gl!.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      onWebglFallback?.(true);
      return undefined;
    }

    const prog = gl.createProgram();
    if (!prog) {
      onWebglFallback?.(true);
      return undefined;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      onWebglFallback?.(true);
      return undefined;
    }
    onWebglFallback?.(false);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const textures = createMountainTextures();
    const uploadTex = (unit: number, source: HTMLCanvasElement) => {
      const tex = gl!.createTexture();
      gl!.activeTexture(gl!.TEXTURE0 + unit);
      gl!.bindTexture(gl!.TEXTURE_2D, tex);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, source);
      return tex;
    };

    const texRefs = [
      uploadTex(0, textures.day),
      uploadTex(1, textures.dayBlur),
      uploadTex(2, textures.night),
      uploadTex(3, textures.nightBlur),
    ];

    gl.uniform1i(gl.getUniformLocation(prog, 'uTexDay'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTexDayBlur'), 1);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTexNight'), 2);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTexNightBlur'), 3);
    gl.uniform2f(gl.getUniformLocation(prog, 'uTexRes'), STAGE_W, STAGE_H);

    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uSidebarRect = gl.getUniformLocation(prog, 'uSidebarRect');
    const uTopBarRect = gl.getUniformLocation(prog, 'uTopBarRect');
    const uSidebarR = gl.getUniformLocation(prog, 'uSidebarR');
    const uTopBarR = gl.getUniformLocation(prog, 'uTopBarR');
    const uNight = gl.getUniformLocation(prog, 'uNight');
    const uMeltK = gl.getUniformLocation(prog, 'uMeltK');
    const uMouse = gl.getUniformLocation(prog, 'uMouse');
    const uMouseActive = gl.getUniformLocation(prog, 'uMouseActive');
    const uCardRect = gl.getUniformLocation(prog, 'uCardRect');
    const uCardMeta = gl.getUniformLocation(prog, 'uCardMeta');

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const meltDuration = reducedMotion ? 200 : 1050;
    const nightDuration = reducedMotion ? 220 : 1350;

    const rectArr = new Float32Array(MAX_CARDS * 4);
    const metaArr = new Float32Array(MAX_CARDS * 2);
    let rafId = 0;
    let resScale = 1;
    let lastFrameAt = 0;
    let frameSamples = 0;
    let frameDeltaSum = 0;
    let failedOut = false;

    const syncLayoutUniforms = () => {
      const L = layoutRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const scaleDown = L.viewW * dpr > MAX_BUFFER_W ? MAX_BUFFER_W / (L.viewW * dpr) : 1;
      const bw = Math.max(1, Math.round(L.viewW * dpr * scaleDown * resScale));
      const bh = Math.max(1, Math.round(L.viewH * dpr * scaleDown * resScale));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      gl!.viewport(0, 0, canvas.width, canvas.height);
      gl!.uniform2f(uRes, L.viewW, L.viewH);
      gl!.uniform4fv(uSidebarRect, toCentered(L.sidebarRect));
      gl!.uniform4fv(uTopBarRect, toCentered(L.topbarRect));
      gl!.uniform1f(uSidebarR, L.sidebarRect.r);
      gl!.uniform1f(uTopBarR, L.topbarRect.r);
      animRef.current.dirtyLayout = false;
    };

    const draw = (now: number) => {
      rafId = 0;
      if (document.hidden || failedOut) return;
      const st = animRef.current;

      // Automatic frame-time watchdog during transitions: drop buffer scale or fall back smoothly
      if ((st.melting || st.nightAnimating) && lastFrameAt > 0) {
        const dt = now - lastFrameAt;
        if (dt > 0 && dt < 500) {
          frameDeltaSum += dt;
          frameSamples += 1;
          if (frameSamples >= 6) {
            const avg = frameDeltaSum / frameSamples;
            frameSamples = 0;
            frameDeltaSum = 0;
            if (avg > 45 && resScale > 0.65) {
              resScale = 0.65;
              st.dirtyLayout = true;
            } else if (avg > 55 && resScale <= 0.65) {
              failedOut = true;
              onWebglFallback?.(true);
              return;
            }
          }
        }
      } else {
        frameSamples = 0;
        frameDeltaSum = 0;
      }
      lastFrameAt = (st.melting || st.nightAnimating) ? now : 0;

      if (st.dirtyLayout) {
        syncLayoutUniforms();
      }

      if (st.nightAnimating) {
        const p = clamp01((now - st.nightStart) / nightDuration);
        st.nightCur = lerp(st.nightFrom, st.nightTarget, easeInOutCubic(p));
        if (p >= 1) {
          st.nightCur = st.nightTarget;
          st.nightAnimating = false;
        }
      }

      let meltK = 0;
      if (st.melting) {
        const p = clamp01((now - st.meltStart) / meltDuration);
        const bell = Math.sin(Math.pow(p, 0.92) * Math.PI);
        meltK = reducedMotion ? 0 : Math.pow(Math.max(0, bell), 1.35) * 150.0;

        for (let i = 0; i < MAX_CARDS; i += 1) {
          const delay = reducedMotion ? 0 : i * 0.025;
          const localP = clamp01((p - delay) / (1 - (reducedMotion ? 0 : MAX_CARDS * 0.025)));
          const e = easeInOutCubic(localP);
          const a = st.fromCards[i];
          const b = st.toCards[i];
          st.curCards[i] = {
            cx: lerp(a.cx, b.cx, e),
            cy: lerp(a.cy, b.cy, e),
            hw: lerp(a.hw, b.hw, e),
            hh: lerp(a.hh, b.hh, e),
            r: lerp(a.r, b.r, e),
            active: lerp(a.active, b.active, e),
          };
        }

        if (p >= 1) {
          st.melting = false;
          st.curCards = st.toCards.map((c) => ({ ...c }));
          meltK = 0;
        }
      }

      for (let i = 0; i < MAX_CARDS; i += 1) {
        const c = st.curCards[i];
        rectArr[i * 4 + 0] = c.cx;
        rectArr[i * 4 + 1] = c.cy;
        rectArr[i * 4 + 2] = c.hw;
        rectArr[i * 4 + 3] = c.hh;
        metaArr[i * 2 + 0] = c.r;
        metaArr[i * 2 + 1] = c.active;
      }

      gl!.uniform1f(uNight, st.nightCur);
      gl!.uniform1f(uMeltK, meltK);
      gl!.uniform2f(uMouse, st.mouseX, st.mouseY);
      gl!.uniform1f(uMouseActive, st.mouseActive);
      gl!.uniform4fv(uCardRect, rectArr);
      gl!.uniform2fv(uCardMeta, metaArr);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);

      // Demand-driven loop: 0% GPU usage when idle or behind a modal
      if ((st.melting || st.nightAnimating) && !pausedRef.current && !document.hidden) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const scheduleDraw = () => {
      if (rafId !== 0 || document.hidden || failedOut) return;
      rafId = window.requestAnimationFrame(draw);
    };
    scheduleDrawRef.current = scheduleDraw;

    const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    let lastMouseAt = 0;
    const onMouseMove = (e: MouseEvent) => {
      if (pausedRef.current || isCoarsePointer) return;
      const now = performance.now();
      if (now - lastMouseAt < 32) return;
      lastMouseAt = now;
      animRef.current.mouseX = e.clientX;
      animRef.current.mouseY = e.clientY;
      animRef.current.mouseActive = 1;
      scheduleDraw();
    };
    const onMouseLeave = () => {
      if (pausedRef.current || isCoarsePointer) return;
      animRef.current.mouseActive = 0;
      scheduleDraw();
    };
    const onVisibility = () => {
      if (!document.hidden) scheduleDraw();
    };

    if (!isCoarsePointer) {
      window.addEventListener('mousemove', onMouseMove, { passive: true });
      window.addEventListener('mouseleave', onMouseLeave);
    }
    document.addEventListener('visibilitychange', onVisibility);

    syncLayoutUniforms();
    scheduleDraw();

    return () => {
      scheduleDrawRef.current = () => {};
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      if (!isCoarsePointer) {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseleave', onMouseLeave);
      }
      document.removeEventListener('visibilitychange', onVisibility);
      texRefs.forEach((t) => gl?.deleteTexture(t));
      gl?.deleteBuffer(buf);
      gl?.deleteProgram(prog);
      gl?.deleteShader(vs);
      gl?.deleteShader(fs);
    };
  }, [onWebglFallback]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 w-full h-full block z-[1]"
    />
  );
};
