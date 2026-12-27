import React, { useEffect, useRef } from 'react';
import { createMountainTextures, STAGE_H, STAGE_W } from '../../utils/mountainScene';
import {
  LIQUID_LAYOUTS,
  SIDEBAR_RECT,
  TOPBAR_RECT,
  type GlassRect,
  type LiquidPageIndex,
} from './liquidLayouts';

interface LiquidGlassCanvasProps {
  page: LiquidPageIndex;
  isNight: boolean;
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

function padLayout(layout: readonly GlassRect[]): CardSlot[] {
  const out: CardSlot[] = [];
  for (let i = 0; i < MAX_CARDS; i += 1) {
    if (i < layout.length) {
      const L = layout[i];
      out.push({ cx: L.x + L.w / 2, cy: L.y + L.h / 2, hw: L.w / 2, hh: L.h / 2, r: L.r, active: 1 });
    } else {
      out.push({ cx: 846, cy: 490, hw: 110, hh: 70, r: 24, active: 0 });
    }
  }
  return out;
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

const FRAG_SRC = `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D uTexDay;
  uniform sampler2D uTexDayBlur;
  uniform sampler2D uTexNight;
  uniform sampler2D uTexNightBlur;

  uniform vec2 uRes;
  uniform float uNight;
  uniform float uMeltK;
  uniform vec2 uMouse;
  uniform float uMouseActive;
  uniform float uTime;

  uniform vec4 uSidebarRect;
  uniform vec4 uTopBarRect;
  uniform float uSidebarR;
  uniform float uTopBarR;

  uniform vec4 uCardRect[9];
  uniform vec2 uCardMeta[9];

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
    vec3 bg = sampleBg(vUv);

    float d = mapAll(p);
    float dc = mapCards(p);

    // Soft ambient + directional drop shadow outside glass
    float shadow = exp(-max(d, 0.0) * 0.060) * mix(0.24, 0.44, uNight);
    float dShift = mapAll(p - vec2(0.0, 9.0));
    float dropShadow = exp(-max(dShift, 0.0) * 0.048) * mix(0.18, 0.34, uNight);
    vec3 outside = bg * (1.0 - clamp(shadow * 0.45 + dropShadow * 0.55, 0.0, 0.58));

    if (d > 1.2) {
      gl_FragColor = vec4(outside, 1.0);
      return;
    }

    // Finite-difference SDF normal
    float eps = 2.0;
    vec2 grad = vec2(
      mapAll(p + vec2(eps, 0.0)) - mapAll(p - vec2(eps, 0.0)),
      mapAll(p + vec2(0.0, eps)) - mapAll(p - vec2(0.0, eps))
    );
    vec2 n = normalize(grad + vec2(0.0001));

    // Strong edge lens refraction + subtle RGB chromatic dispersion
    float insideDist = max(-d, 0.0);
    float edgeBand = exp(-insideDist * 0.065);
    float meltBoost = 1.0 + (uMeltK / 150.0) * 0.65;
    vec2 refractOffset = -n * edgeBand * (36.0 * meltBoost) / uRes;

    float rC = sampleBlur(vUv + refractOffset * 0.84).r;
    float gC = sampleBlur(vUv + refractOffset * 1.00).g;
    float bC = sampleBlur(vUv + refractOffset * 1.16).b;
    vec3 glassSample = vec3(rC, gC, bC);

    // Adaptive frosted tint: boost white over darker mountain/lake pixels in morning mode
    float lum = dot(glassSample, vec3(0.299, 0.587, 0.114));
    float dayWhiteAmt = clamp(mix(0.76, 0.48, smoothstep(0.20, 0.78, lum)), 0.44, 0.78);
    vec3 dayGlass = mix(glassSample, vec3(0.985, 0.992, 1.0), dayWhiteAmt);

    vec3 nightBase = vec3(0.048, 0.095, 0.175);
    vec3 nightGlass = mix(glassSample * 0.58, nightBase, 0.62);

    vec3 glassCol = mix(dayGlass, nightGlass, uNight);

    // Liquid pulse highlight during Melt
    if (dc < 0.0 && uMeltK > 1.0) {
      float pulse = (uMeltK / 150.0) * 0.14 * edgeBand;
      glassCol += mix(vec3(0.85, 0.95, 1.0), vec3(0.35, 0.65, 1.0), uNight) * pulse;
    }

    // Top-left specular bevel reflection
    float rimLine = exp(-insideDist * 0.28);
    float topLeft = clamp(dot(-n, normalize(vec2(0.72, 0.69))), 0.0, 1.0);
    float bottomRight = clamp(dot(n, normalize(vec2(0.72, 0.69))), 0.0, 1.0);
    float spec = rimLine * (topLeft * mix(0.62, 0.42, uNight) + bottomRight * mix(0.18, 0.16, uNight));
    glassCol += vec3(1.0) * spec;

    float hairline = smoothstep(2.4, 0.0, abs(d + 1.0));
    glassCol = mix(glassCol, mix(vec3(1.0), vec3(0.78, 0.88, 1.0), uNight), hairline * mix(0.55, 0.28, uNight));

    // Mouse-reactive glossy sheen
    float md = length(p - uMouse);
    float mouseGlow = exp(-md * md / 44000.0) * uMouseActive;
    glassCol += mix(vec3(1.0, 0.99, 0.97), vec3(0.68, 0.84, 1.0), uNight) * mouseGlow * mix(0.17, 0.15, uNight);

    float alpha = smoothstep(1.1, -1.1, d);
    gl_FragColor = vec4(mix(outside, glassCol, alpha), 1.0);
  }
`;

export const LiquidGlassCanvas: React.FC<LiquidGlassCanvasProps> = ({
  page,
  isNight,
  onWebglFallback,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const animRef = useRef({
    curCards: padLayout(LIQUID_LAYOUTS[0]),
    fromCards: padLayout(LIQUID_LAYOUTS[0]),
    toCards: padLayout(LIQUID_LAYOUTS[0]),
    melting: false,
    meltStart: 0,
    nightCur: isNight ? 1 : 0,
    nightFrom: isNight ? 1 : 0,
    nightTarget: isNight ? 1 : 0,
    nightStart: 0,
    nightAnimating: false,
    mouseX: 720,
    mouseY: 450,
    mouseActive: 0,
    lastPage: page,
    lastNight: isNight,
  });

  // Trigger Melt transition when page changes
  useEffect(() => {
    const st = animRef.current;
    if (st.lastPage === page) return;
    st.lastPage = page;
    st.fromCards = st.curCards.map((c) => ({ ...c }));
    st.toCards = padLayout(LIQUID_LAYOUTS[page]);
    st.meltStart = performance.now();
    st.melting = true;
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
  }, [isNight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: true, preserveDrawingBuffer: false });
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

    const toCentered = (r: GlassRect) => [r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2];
    gl.uniform2f(gl.getUniformLocation(prog, 'uRes'), STAGE_W, STAGE_H);
    gl.uniform4fv(gl.getUniformLocation(prog, 'uSidebarRect'), toCentered(SIDEBAR_RECT));
    gl.uniform4fv(gl.getUniformLocation(prog, 'uTopBarRect'), toCentered(TOPBAR_RECT));
    gl.uniform1f(gl.getUniformLocation(prog, 'uSidebarR'), SIDEBAR_RECT.r);
    gl.uniform1f(gl.getUniformLocation(prog, 'uTopBarR'), TOPBAR_RECT.r);

    const uNight = gl.getUniformLocation(prog, 'uNight');
    const uMeltK = gl.getUniformLocation(prog, 'uMeltK');
    const uMouse = gl.getUniformLocation(prog, 'uMouse');
    const uMouseActive = gl.getUniformLocation(prog, 'uMouseActive');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uCardRect = gl.getUniformLocation(prog, 'uCardRect');
    const uCardMeta = gl.getUniformLocation(prog, 'uCardMeta');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = STAGE_W * dpr;
    canvas.height = STAGE_H * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const meltDuration = reducedMotion ? 220 : 1100;
    const nightDuration = reducedMotion ? 240 : 1400;

    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = ((e.clientX - rect.left) / rect.width) * STAGE_W;
      const y = ((e.clientY - rect.top) / rect.height) * STAGE_H;
      animRef.current.mouseX = x;
      animRef.current.mouseY = y;
      animRef.current.mouseActive = x >= 0 && x <= STAGE_W && y >= 0 && y <= STAGE_H ? 1 : 0;
    };
    const onMouseLeave = () => {
      animRef.current.mouseActive = 0;
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseleave', onMouseLeave);

    const rectArr = new Float32Array(MAX_CARDS * 4);
    const metaArr = new Float32Array(MAX_CARDS * 2);
    let rafId = 0;

    const draw = (now: number) => {
      const st = animRef.current;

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
      gl!.uniform1f(uTime, now * 0.001);
      gl!.uniform4fv(uCardRect, rectArr);
      gl!.uniform2fv(uCardMeta, metaArr);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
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
      width={STAGE_W}
      height={STAGE_H}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-[1440px] h-[900px] block z-[1]"
    />
  );
};
