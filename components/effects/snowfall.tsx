'use client';

import { useEffect, useRef } from 'react';
import { useTheme } from 'next-themes';
import { useSnow } from '@/hooks/use-snow';

const MAX_FLAKES = 55;
const SPRITE_SIZE = 48;
const SOFT_SPRITES = 5;
// Olti qirrali parchalar: har biri — shoxchalarning qirradagi o'rni (0 — markaz, 1 — uchi)
const CRYSTALS = [[0.55], [0.35, 0.68], [0.3, 0.52, 0.74]];
// Har 7-parcha olti qirrali, qolgani momiq qor
const CRYSTAL_EVERY = 7;

interface Flake {
  x: number;
  y: number;
  depth: number;
  size: number;
  speed: number;
  sway: number;
  swaySpeed: number;
  phase: number;
  angle: number;
  spin: number;
  opacity: number;
  sprite: number;
}

const random = (min: number, max: number) => min + Math.random() * (max - min);

function makeFlake(width: number, y: number, crystal: boolean): Flake {
  // 0 — uzoqda, 1 — yaqinda. Darajaga oshirilgani uchun mayda parchalar ko'p, yiriklari kam
  const depth = Math.random() ** 2.5;
  const flake: Flake = {
    x: random(0, width),
    y,
    depth,
    size: 5 + depth * 15,
    speed: (28 + depth * 70) * random(0.85, 1.15),
    sway: random(3, 8) + depth * 10,
    swaySpeed: random(0.5, 1.4),
    phase: random(0, Math.PI * 2),
    angle: random(0, Math.PI * 2),
    spin: 0,
    // Eng yaqinlari fokusdan chiqqandek xiraroq
    opacity: depth > 0.7 ? 0.7 : 0.65 + depth * 0.5,
    sprite: Math.floor(random(0, SOFT_SPRITES)),
  };
  if (!crystal) return flake;
  // Naqshi ko'rinishi uchun yirikroq, yassi bo'lgani uchun sekinroq tushadi
  return {
    ...flake,
    size: 13 + depth * 13,
    speed: flake.speed * 0.75,
    spin: random(-0.6, 0.6),
    opacity: 0.6 + depth * 0.35,
    sprite: SOFT_SPRITES + Math.floor(random(0, CRYSTALS.length)),
  };
}

// Chetlari yumshoq, shakli notekis momiq: bir nechta xira dog' ustma-ust. Bir marta
// chiziladi, keyin rasm sifatida ko'chiriladi
function drawSoft(rgb: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const center = SPRITE_SIZE / 2;
  const blob = (x: number, y: number, radius: number) => {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(${rgb}, 0.75)`);
    gradient.addColorStop(0.4, `rgba(${rgb}, 0.4)`);
    gradient.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  };
  blob(center, center, center * 0.95);
  for (let i = 0; i < 4; i += 1) {
    const angle = random(0, Math.PI * 2);
    const distance = center * random(0.2, 0.45);
    blob(
      center + Math.cos(angle) * distance,
      center + Math.sin(angle) * distance,
      center * random(0.3, 0.5),
    );
  }
  return canvas;
}

function drawCrystal(rgb: string, branches: number[]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const arm = SPRITE_SIZE / 2 - 4;
  ctx.translate(SPRITE_SIZE / 2, SPRITE_SIZE / 2);
  ctx.strokeStyle = `rgb(${rgb})`;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  // Yengil nur — momiq qor yonida keskin ko'rinmasin
  ctx.shadowColor = `rgba(${rgb}, 0.8)`;
  ctx.shadowBlur = 3;
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    ctx.rotate(Math.PI / 3);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -arm);
    for (const at of branches) {
      // Uchiga yaqin shoxchalar kaltaroq
      const length = arm * 0.42 * (1.15 - at);
      ctx.moveTo(-length, -arm * at - length * 0.6);
      ctx.lineTo(0, -arm * at);
      ctx.lineTo(length, -arm * at - length * 0.6);
    }
  }
  ctx.stroke();
  return canvas;
}

// Shamol: sekin kuchayib-susayadigan, goh o'ngga, goh chapga esadigan oqim (px/s)
const windAt = (seconds: number) =>
  Math.sin(seconds * 0.13) * 18 + Math.sin(seconds * 0.37 + 1.3) * 9;

export function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { available, enabled } = useSnow();
  const snowing = available && enabled;
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    // Oq fonda oq qor ko'rinmaydi: yorug' mavzuda soyadagi qordek havorang
    const dark = resolvedTheme === 'dark';
    const softRgb = dark ? '255, 255, 255' : '150, 186, 236';
    const crystalRgb = dark ? '255, 255, 255' : '118, 162, 228';
    const sprites = [
      ...Array.from({ length: SOFT_SPRITES }, () => drawSoft(softRgb)),
      ...CRYSTALS.map((branches) => drawCrystal(crystalRgb, branches)),
    ];
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(MAX_FLAKES, Math.round((width * height) / 22_000));
      flakes = flakes.filter((flake) => flake.x <= width).slice(0, count);
      while (flakes.length < count) {
        const crystal = flakes.length % CRYSTAL_EVERY === 0;
        flakes.push(makeFlake(width, random(-20, height), crystal));
      }
    };

    let frame = 0;
    let last = performance.now();
    const draw = (now: number) => {
      // Boshqa oynadan qaytganda parchalar birdan sakrab ketmasin
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, width, height);
      const wind = windAt(now / 1000);
      flakes.forEach((flake, i) => {
        flake.y += flake.speed * dt;
        flake.x += wind * (0.4 + flake.depth) * dt;
        flake.phase += flake.swaySpeed * dt;
        flake.angle += flake.spin * dt;
        // Shamol chetdan olib chiqqani narigi chetdan qaytadi
        if (flake.x > width + 30) flake.x = -30;
        else if (flake.x < -30) flake.x = width + 30;
        if (flake.y > height + flake.size) {
          flakes[i] = makeFlake(width, -30, flake.sprite >= SOFT_SPRITES);
        }
        ctx.save();
        ctx.globalAlpha = flake.opacity;
        ctx.translate(flake.x + Math.sin(flake.phase) * flake.sway, flake.y);
        ctx.rotate(flake.angle + Math.sin(flake.phase) * 0.4);
        ctx.drawImage(
          sprites[flake.sprite],
          -flake.size / 2,
          -flake.size / 2,
          flake.size,
          flake.size,
        );
        ctx.restore();
      });
      frame = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [snowing, resolvedTheme]);

  if (!snowing) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-40 size-full print:hidden"
    />
  );
}
