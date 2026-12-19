'use client';

import { useEffect, useState, useRef } from 'react';
import { Sun, Moon } from 'lucide-react';

interface InkMaskSet {
  topDrop: string;
  centerPool: string;
  topLeftWash: string;
  rightStarburst: string;
  lowerLeftBurst: string;
  lowerRightDrops: string;
  finalSaturation: string;
}

let cachedInkMasks: InkMaskSet | null = null;

function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a smooth closed SVG path from polar radial samples around (cx, cy)
 * using midpoint quadratic Beziers for organic fluid contours.
 */
function buildSmoothBlobPath(radii: number[], cx = 500, cy = 500): string {
  const count = radii.length;
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < count; i++) {
    const theta = (2 * Math.PI * i) / count;
    const r = radii[i];
    const x = Math.min(988, Math.max(12, cx + r * Math.cos(theta)));
    const y = Math.min(988, Math.max(12, cy + r * Math.sin(theta)));
    pts.push({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
    });
  }

  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: Math.round(((a.x + b.x) / 2) * 10) / 10,
    y: Math.round(((a.y + b.y) / 2) * 10) / 10,
  });

  const firstMid = mid(pts[count - 1], pts[0]);
  let d = `M ${firstMid.x} ${firstMid.y}`;

  for (let i = 0; i < count; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % count];
    const m = mid(curr, next);
    d += ` Q ${curr.x} ${curr.y} ${m.x} ${m.y}`;
  }

  return `${d} Z`;
}

function generateFractalRadii(
  seed: number,
  sampleCount: number,
  baseRadius: number,
  lobeAmplitude: number,
  scallopFreq: number,
  tendrilCount: number
): number[] {
  const rng = createRng(seed);
  const bucketCount = 72;
  const buckets = Array.from({ length: bucketCount }, () => rng() * 2 - 1);

  const sampleNoise = (tNorm: number) => {
    const pos = tNorm * bucketCount;
    const i0 = Math.floor(pos) % bucketCount;
    const i1 = (i0 + 1) % bucketCount;
    const frac = pos - Math.floor(pos);
    const smooth = frac * frac * (3 - 2 * frac);
    return buckets[i0] * (1 - smooth) + buckets[i1] * smooth;
  };

  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const tendrilDirs = Array.from({ length: tendrilCount }, () => rng() * Math.PI * 2);

  const radii: number[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const tNorm = i / sampleCount;
    const theta = tNorm * Math.PI * 2;

    const macro =
      0.24 * Math.sin(2 * theta + p1) +
      0.18 * Math.cos(3 * theta + p2) +
      0.12 * Math.sin(5 * theta + p3) +
      0.06 * Math.sin(scallopFreq * theta + p1);

    let tendril = 0;
    for (let k = 0; k < tendrilDirs.length; k++) {
      const diff = Math.cos(theta - tendrilDirs[k]);
      if (diff > 0) {
        tendril += Math.pow(diff, 12 + (k % 3) * 5) * (0.34 + (k % 2) * 0.14);
      }
    }

    const fiber = 0.09 * sampleNoise(tNorm) + 0.05 * sampleNoise((tNorm * 3) % 1);
    const scale = 1 + lobeAmplitude * (macro + tendril + fiber);
    radii.push(Math.min(465, Math.max(155, baseRadius * scale)));
  }

  return radii;
}

/**
 * Generates a watercolor ink pool SVG with:
 * - Translucent pleated watercolor wash halo + radial flow folds
 * - Mid-tone marbled bleed layer
 * - Dense solid lobulated core + scattered margin flecks
 */
function createWatercolorPoolSvg(seed: number, coreScale = 1.0): string {
  const rng = createRng(seed);
  const washRadii = generateFractalRadii(seed + 11, 200, 345, 0.42, 11, 6);
  const midRadii = generateFractalRadii(seed + 37, 200, 290, 0.56, 9, 7);
  const coreRadii = generateFractalRadii(seed + 73, 200, 240 * coreScale, 0.68, 7, 8);

  const washPath = buildSmoothBlobPath(washRadii);
  const midPath = buildSmoothBlobPath(midRadii);
  const corePath = buildSmoothBlobPath(coreRadii);

  // Pleated radial watercolor flow wedges inside the outer wash
  const pleats: string[] = [];
  const pleatCount = 26;
  for (let i = 0; i < pleatCount; i++) {
    const a = (2 * Math.PI * i) / pleatCount + (rng() - 0.5) * 0.12;
    const len = 280 + rng() * 165;
    const spread = 0.035 + rng() * 0.05;
    const x1 = 500 + len * Math.cos(a - spread);
    const y1 = 500 + len * Math.sin(a - spread);
    const x2 = 500 + len * Math.cos(a + spread);
    const y2 = 500 + len * Math.sin(a + spread);
    const alpha = (0.12 + rng() * 0.16).toFixed(2);
    pleats.push(
      `<path d="M 500 500 L ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="#000" fill-opacity="${alpha}"/>`
    );
  }

  // Scattered spatter flecks around the core
  const flecks: string[] = [];
  for (let i = 0; i < 24; i++) {
    const a = rng() * Math.PI * 2;
    const dist = 230 + rng() * 215;
    const dx = Math.min(980, Math.max(20, 500 + dist * Math.cos(a)));
    const dy = Math.min(980, Math.max(20, 500 + dist * Math.sin(a)));
    const rx = 2.5 + rng() * 9;
    const ry = rx * (0.45 + rng() * 0.55);
    const rot = Math.round((a * 180) / Math.PI);
    const alpha = rng() > 0.35 ? '0.92' : '0.48';
    flecks.push(
      `<ellipse cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(${rot} ${dx.toFixed(1)} ${dy.toFixed(1)})" fill="#000" fill-opacity="${alpha}"/>`
    );
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><path d="${washPath}" fill="#000" fill-opacity="0.28"/>${pleats.join('')}<path d="${midPath}" fill="#000" fill-opacity="0.54"/><path d="${corePath}" fill="#000"/>${flecks.join('')}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Generates a fuzzy, spiky radial capillary starburst SVG (like ink soaking into paper fibers).
 */
function createStarburstSvg(seed: number): string {
  const rng = createRng(seed);
  const haloRadii = generateFractalRadii(seed + 19, 180, 290, 0.45, 13, 8);
  const coreRadii = generateFractalRadii(seed + 53, 180, 200, 0.65, 11, 9);

  const haloPath = buildSmoothBlobPath(haloRadii);
  const corePath = buildSmoothBlobPath(coreRadii);

  // Radiating sharp paper-fiber capillary spikes
  const spikes: string[] = [];
  const spikeCount = 58;
  for (let i = 0; i < spikeCount; i++) {
    const a = (2 * Math.PI * i) / spikeCount + (rng() - 0.5) * 0.08;
    const innerR = 135 + rng() * 55;
    const outerR = 260 + rng() * 215;
    const baseHalfW = 0.025 + rng() * 0.035;
    const xL = 500 + innerR * Math.cos(a - baseHalfW);
    const yL = 500 + innerR * Math.sin(a - baseHalfW);
    const xR = 500 + innerR * Math.cos(a + baseHalfW);
    const yR = 500 + innerR * Math.sin(a + baseHalfW);
    const xTip = Math.min(988, Math.max(12, 500 + outerR * Math.cos(a)));
    const yTip = Math.min(988, Math.max(12, 500 + outerR * Math.sin(a)));
    const alpha = (0.45 + rng() * 0.55).toFixed(2);
    spikes.push(
      `<path d="M ${xL.toFixed(1)} ${yL.toFixed(1)} L ${xTip.toFixed(1)} ${yTip.toFixed(1)} L ${xR.toFixed(1)} ${yR.toFixed(1)} Z" fill="#000" fill-opacity="${alpha}"/>`
    );
  }

  // Satellite droplets around starburst
  const drops: string[] = [];
  for (let i = 0; i < 22; i++) {
    const a = rng() * Math.PI * 2;
    const dist = 250 + rng() * 220;
    const dx = Math.min(980, Math.max(20, 500 + dist * Math.cos(a)));
    const dy = Math.min(980, Math.max(20, 500 + dist * Math.sin(a)));
    const r = 2 + rng() * 8;
    const alpha = (0.5 + rng() * 0.5).toFixed(2);
    drops.push(
      `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${r.toFixed(1)}" fill="#000" fill-opacity="${alpha}"/>`
    );
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><path d="${haloPath}" fill="#000" fill-opacity="0.30"/>${spikes.join('')}<path d="${corePath}" fill="#000"/>${drops.join('')}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Generates a scattered cluster of independent mini-starbursts & blotches
 * that bloom simultaneously and merge into a solid mass.
 */
function createDropletClusterSvg(seed: number): string {
  const rng = createRng(seed);
  const items: string[] = [];

  // Central growing base so the cluster merges cleanly at full scale
  const baseRadii = generateFractalRadii(seed + 7, 160, 235, 0.52, 9, 6);
  items.push(`<path d="${buildSmoothBlobPath(baseRadii)}" fill="#000" fill-opacity="0.92"/>`);

  // 12 independent spiky satellite blotches distributed across the tile
  for (let i = 0; i < 12; i++) {
    const a = (2 * Math.PI * i) / 12 + (rng() - 0.5) * 0.35;
    const dist = 160 + rng() * 230;
    const cx = Math.min(890, Math.max(110, 500 + dist * Math.cos(a)));
    const cy = Math.min(890, Math.max(110, 500 + dist * Math.sin(a)));
    const subR = 36 + rng() * 54;
    const subRadii = generateFractalRadii(seed + 100 + i * 17, 48, subR, 0.45, 7, 5).map(
      (r) => Math.min(115, r * 0.32)
    );
    const haloRadii = subRadii.map((r) => r * 1.38);
    items.push(
      `<path d="${buildSmoothBlobPath(haloRadii, cx, cy)}" fill="#000" fill-opacity="0.34"/>`
    );
    items.push(`<path d="${buildSmoothBlobPath(subRadii, cx, cy)}" fill="#000"/>`);
  }

  // Fine ink speckles
  for (let i = 0; i < 30; i++) {
    const a = rng() * Math.PI * 2;
    const dist = 90 + rng() * 380;
    const dx = Math.min(980, Math.max(20, 500 + dist * Math.cos(a)));
    const dy = Math.min(980, Math.max(20, 500 + dist * Math.sin(a)));
    const r = 2 + rng() * 7;
    items.push(
      `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${r.toFixed(1)}" fill="#000" fill-opacity="${(0.45 + rng() * 0.55).toFixed(2)}"/>`
    );
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">${items.join('')}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function getInkMaskUrls(): InkMaskSet {
  if (!cachedInkMasks) {
    cachedInkMasks = {
      topDrop: createWatercolorPoolSvg(104729, 1.05),
      centerPool: createWatercolorPoolSvg(224737, 1.12),
      topLeftWash: createWatercolorPoolSvg(350377, 0.96),
      rightStarburst: createStarburstSvg(479001),
      lowerLeftBurst: createStarburstSvg(611953),
      lowerRightDrops: createDropletClusterSvg(791907),
      finalSaturation: createWatercolorPoolSvg(912481, 1.22),
    };
  }
  return cachedInkMasks;
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);
  const isTransitioningRef = useRef(false);

  useEffect(() => {
    setMounted(true);
    const isDark = document.documentElement.classList.contains('dark');
    setTheme(isDark ? 'dark' : 'light');
  }, []);

  const toggleTheme = () => {
    if (isTransitioningRef.current) return;

    const nextTheme = theme === 'light' ? 'dark' : 'light';
    const isToDark = nextTheme === 'dark';

    const applyTheme = () => {
      if (nextTheme === 'dark') {
        document.documentElement.classList.add('dark');
        localStorage.setItem('theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('theme', 'light');
      }
      setTheme(nextTheme);
    };

    const hasViewTransitions =
      typeof document !== 'undefined' &&
      'startViewTransition' in document &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!hasViewTransitions) {
      applyTheme();
      return;
    }

    isTransitioningRef.current = true;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxDim = Math.max(vw, vh);
    const diag = Math.hypot(vw, vh);

    const DURATION = 3000;
    const masks = getInkMaskUrls();

    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--ink-mask-1', masks.topDrop);
    rootStyle.setProperty('--ink-mask-2', masks.centerPool);
    rootStyle.setProperty('--ink-mask-3', masks.topLeftWash);
    rootStyle.setProperty('--ink-mask-4', masks.rightStarburst);
    rootStyle.setProperty('--ink-mask-5', masks.lowerLeftBurst);
    rootStyle.setProperty('--ink-mask-6', masks.lowerRightDrops);
    rootStyle.setProperty('--ink-mask-7', masks.finalSaturation);
    document.documentElement.dataset.themeTransition = isToDark ? 'to-dark' : 'to-light';

    const cleanup = () => {
      for (let i = 1; i <= 7; i++) {
        rootStyle.removeProperty(`--ink-mask-${i}`);
      }
      delete document.documentElement.dataset.themeTransition;
      isTransitioningRef.current = false;
    };

    const transition = document.startViewTransition(() => {
      applyTheme();
    });

    transition.ready
      .then(() => {
        // Multi-point origins matching "Realistic and Natural Ink Drop Reveal Matte Transition 01":
        // 1: Top-center-right drop (59% X, 2% Y)
        // 2: Upper-center main pool (50% X, 34% Y)
        // 3: Top-left marbled wash (18% X, 18% Y)
        // 4: Right-side spiky starburst (78% X, 38% Y)
        // 5: Lower-left starburst burst (18% X, 82% Y)
        // 6: Lower-right droplet scatter (78% X, 80% Y)
        // 7: Central saturation lock-in (50% X, 50% Y)
        const anchors = [
          { x: vw * 0.59, y: vh * 0.02, maxSize: diag * 3.8 },
          { x: vw * 0.50, y: vh * 0.34, maxSize: diag * 3.6 },
          { x: vw * 0.18, y: vh * 0.18, maxSize: maxDim * 2.9 },
          { x: vw * 0.78, y: vh * 0.38, maxSize: maxDim * 2.5 },
          { x: vw * 0.18, y: vh * 0.82, maxSize: maxDim * 2.7 },
          { x: vw * 0.78, y: vh * 0.80, maxSize: maxDim * 2.6 },
          { x: vw * 0.50, y: vh * 0.50, maxSize: diag * 4.8 },
        ];

        // Frame-by-frame staggered growth ratios matching the 0% -> 100% video progression
        const timeline: Array<{
          offset: number;
          scales: [number, number, number, number, number, number, number];
          filter: string;
        }> = [
          {
            offset: 0.0,
            scales: [0, 0, 0, 0, 0, 0, 0],
            filter: isToDark ? 'brightness(0.08) contrast(1.3)' : 'brightness(2.5) contrast(0.45)',
          },
          {
            offset: 0.08,
            scales: [0.16, 0.03, 0, 0.04, 0, 0, 0],
            filter: isToDark ? 'brightness(0.12) contrast(1.25)' : 'brightness(2.3) contrast(0.52)',
          },
          {
            offset: 0.2,
            scales: [0.34, 0.22, 0.08, 0.18, 0, 0.06, 0],
            filter: isToDark ? 'brightness(0.24) contrast(1.18)' : 'brightness(1.9) contrast(0.65)',
          },
          {
            offset: 0.36,
            scales: [0.52, 0.44, 0.28, 0.36, 0.16, 0.20, 0],
            filter: isToDark ? 'brightness(0.42) contrast(1.12)' : 'brightness(1.5) contrast(0.80)',
          },
          {
            offset: 0.54,
            scales: [0.72, 0.68, 0.54, 0.58, 0.48, 0.44, 0.08],
            filter: isToDark ? 'brightness(0.68) contrast(1.06)' : 'brightness(1.22) contrast(0.90)',
          },
          {
            offset: 0.72,
            scales: [0.88, 0.86, 0.78, 0.82, 0.76, 0.72, 0.46],
            filter: isToDark ? 'brightness(0.88) contrast(1.02)' : 'brightness(1.08) contrast(0.96)',
          },
          {
            offset: 0.88,
            scales: [0.96, 0.96, 0.94, 0.95, 0.93, 0.92, 0.82],
            filter: 'brightness(1) contrast(1)',
          },
          {
            offset: 1.0,
            scales: [1, 1, 1, 1, 1, 1, 1],
            filter: 'brightness(1) contrast(1)',
          },
        ];

        const keyframes: Keyframe[] = timeline.map(({ offset, scales, filter }) => {
          const sizes: string[] = [];
          const positions: string[] = [];

          for (let i = 0; i < anchors.length; i++) {
            const size = Math.round(anchors[i].maxSize * scales[i]);
            sizes.push(`${size}px ${size}px`);
            const px = (anchors[i].x - size / 2).toFixed(1);
            const py = (anchors[i].y - size / 2).toFixed(1);
            positions.push(`${px}px ${py}px`);
          }

          return {
            offset,
            maskSize: sizes.join(', '),
            maskPosition: positions.join(', '),
            filter,
          };
        });

        const anim = document.documentElement.animate(keyframes, {
          duration: DURATION,
          easing: 'cubic-bezier(0.37, 0, 0.63, 1)',
          pseudoElement: '::view-transition-new(root)',
        });

        anim.finished
          .then(() => {
            try {
              transition.skipTransition();
            } catch {
              // ignore if transition already ended
            }
            cleanup();
          })
          .catch(() => {
            try {
              transition.skipTransition();
            } catch {
              // ignore if transition already ended
            }
            cleanup();
          });

        transition.finished.then(cleanup).catch(cleanup);
      })
      .catch(() => {
        cleanup();
      });
  };

  if (!mounted) {
    return (
      <div className="w-[44px] h-[44px] border border-border flex items-center justify-center rounded-[2px]" />
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="relative overflow-hidden w-[44px] h-[44px] border border-border bg-card text-foreground hover:bg-secondary focus:outline-none flex items-center justify-center rounded-[2px] cursor-pointer transition-colors duration-150 active:scale-95"
      aria-label="Toggle theme"
      title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
    >
      <span className="relative z-10 transition-transform duration-300 transform">
        {theme === 'light' ? (
          <Moon className="w-5 h-5 text-foreground transition-transform duration-300 hover:-rotate-12" />
        ) : (
          <Sun className="w-5 h-5 text-foreground transition-transform duration-300 hover:rotate-45" />
        )}
      </span>
    </button>
  );
}
