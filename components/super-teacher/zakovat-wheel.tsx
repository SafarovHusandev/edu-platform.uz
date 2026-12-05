'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Eye, RotateCw } from 'lucide-react';
import { boardButton } from '@/components/super-teacher/board-layout';
import { playTone, sounds } from '@/lib/class-roster';
import { cn } from '@/lib/utils';

// G'ildirak qo'zg'almaydi, markazdagi strelka aylanadi. Burchak: 0° — tepada, soat yo'nalishida.
// Strelka o'ynalgan savolga to'xtasa, soat yo'nalishida keyingi o'ynalmagan savolga suriladi.

const SECTOR_COLORS = ['#1368CE', '#864CBF', '#0AA3A3'];
const PLAYED_COLOR = '#262D52';
const LIGHTS = 32;

// O'yin-shou ruhidagi 16 qadamli kuy (A minor arpedjio) va bas
const MELODY = [440, 523, 659, 523, 587, 698, 880, 698, 659, 784, 988, 784, 659, 523, 494, 523];
const BASS = [110, 147, 165, 123];

const mod = (a: number, m: number) => ((a % m) + m) % m;

function polar(r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: r * Math.sin(rad), y: -r * Math.cos(rad) };
}

function sectorPath(r0: number, r1: number, a0: number, a1: number) {
  const large = a1 - a0 > 180 ? 1 : 0;
  const p0 = polar(r1, a0);
  const p1 = polar(r1, a1);
  const p2 = polar(r0, a1);
  const p3 = polar(r0, a0);
  return `M${p0.x} ${p0.y} A${r1} ${r1} 0 ${large} 1 ${p1.x} ${p1.y} L${p2.x} ${p2.y} A${r0} ${r0} 0 ${large} 0 ${p3.x} ${p3.y}Z`;
}

function sectorFill(i: number, n: number) {
  // Toq sonda oxirgi sektor birinchisi bilan bir xil rangda qolmasin
  if (n % 2 === 1 && i === n - 1) return SECTOR_COLORS[2];
  return SECTOR_COLORS[i % 2];
}

export function ZakovatWheel({
  count,
  played,
  muted,
  initialAngle,
  onAngleChange,
  onOpen,
}: {
  count: number;
  // O'ynalgan sektorlar (savol tartib raqami, 0 dan)
  played: number[];
  muted: boolean;
  initialAngle: number;
  onAngleChange: (angle: number) => void;
  onOpen: (index: number) => void;
}) {
  const [angle, setAngle] = useState(initialAngle);
  const [spinning, setSpinning] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const angleRef = useRef(initialAngle);
  const frame = useRef<number | null>(null);
  const alive = useRef(true);
  const mutedRef = useRef(muted);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, []);

  const w = 360 / count;
  const playedSet = new Set(played);
  const allPlayed = played.length >= count;

  // from → to burchakka aylantirish. music: kuy tezligi strelka tezligiga bog'liq
  const animate = useCallback(
    (from: number, to: number, durationMs: number, music: boolean, ease: (p: number) => number) =>
      new Promise<void>((resolve) => {
        const t0 = performance.now();
        let lastSector = Math.floor(mod(from, 360) / w);
        let lastTick = 0;
        let nextNote = t0;
        let step = 0;
        const loop = (t: number) => {
          if (!alive.current) return resolve();
          const p = Math.min(1, (t - t0) / durationMs);
          const a = from + (to - from) * ease(p);
          angleRef.current = a;
          setAngle(a);

          if (!mutedRef.current) {
            // Sektor chegarasidan o'tganda "chiq"
            const sector = Math.floor(mod(a, 360) / w);
            if (sector !== lastSector && t - lastTick > 28) {
              playTone(1500, 18, 0.05, 0, 'square');
              lastTick = t;
            }
            lastSector = sector;

            if (music && p < 1 && t >= nextNote) {
              const speed = Math.pow(1 - p, 3); // easeOutQuart hosilasi (normallashgan)
              const stepMs = 125 / Math.max(0.22, Math.sqrt(speed));
              playTone(MELODY[step % MELODY.length], stepMs * 0.9, 0.07, 0, 'triangle');
              if (step % 4 === 0) {
                playTone(BASS[(step / 4) % BASS.length], stepMs * 3.6, 0.09, 0, 'sine');
              }
              step += 1;
              nextNote = t + stepMs;
            }
          }

          if (p < 1) frame.current = requestAnimationFrame(loop);
          else resolve();
        };
        frame.current = requestAnimationFrame(loop);
      }),
    [w]
  );

  const spin = useCallback(async () => {
    if (spinning || allPlayed) return;
    setSpinning(true);
    setSelected(null);
    setNotice(null);

    const from = angleRef.current;
    const target = Math.floor(Math.random() * count);
    const landAngle = target * w + w * (0.15 + Math.random() * 0.7);
    const turns = 5 + Math.floor(Math.random() * 3);
    const to = from - mod(from, 360) + turns * 360 + landAngle;
    await animate(from, to, 6200 + Math.random() * 1600, true, (p) => 1 - Math.pow(1 - p, 4));
    if (!alive.current) return;

    let final = target;
    if (playedSet.has(target)) {
      // O'ynalgan savol — soat yo'nalishida keyingi bo'shiga
      do final = (final + 1) % count;
      while (playedSet.has(final));
      setNotice(`${target + 1}-savol o'ynalgan — keyingisi ${final + 1}-savol`);
      await new Promise((r) => setTimeout(r, 700));
      if (!alive.current) return;
      const delta = mod(final * w + w / 2 - mod(to, 360), 360);
      await animate(to, to + delta, 500 + delta * 6, false, (p) =>
        p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
      );
      if (!alive.current) return;
    }

    setSelected(final);
    setSpinning(false);
    onAngleChange(angleRef.current);
    if (!mutedRef.current) sounds.fanfare();
    // playedSet har renderda yangilanadi — bog'liqlik `played` orqali
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinning, allPlayed, count, w, animate, played, onAngleChange]);

  // Klaviatura: Probel — aylantirish, Enter — tanlangan savolni ochish
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input,textarea,button')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        spin();
      } else if (e.key === 'Enter' && selected !== null && !spinning) {
        e.preventDefault();
        onOpen(selected);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [spin, selected, spinning, onOpen]);

  const fontSize = Math.max(7, Math.min(16, 150 / count));
  const lightPhase = Math.floor(angle / 12);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5">
      <div className="relative aspect-square w-[min(64vh,92vw)]">
        <span
          aria-hidden
          className={cn(
            'absolute inset-[8%] rounded-full bg-[#FFD45C]/25 blur-3xl transition-opacity duration-700',
            spinning ? 'opacity-100' : 'opacity-40'
          )}
        />
        <svg viewBox="-110 -110 220 220" className="relative size-full drop-shadow-[0_12px_32px_rgb(0_0_0/0.5)]">
          <defs>
            <radialGradient id="zk-rim" cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#3B4478" />
              <stop offset="100%" stopColor="#0E1330" />
            </radialGradient>
            <linearGradient id="zk-needle" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#B7791F" />
              <stop offset="50%" stopColor="#FFE58A" />
              <stop offset="100%" stopColor="#B7791F" />
            </linearGradient>
            <radialGradient id="zk-hub" cx="40%" cy="35%" r="70%">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="55%" stopColor="#F5B82E" />
              <stop offset="100%" stopColor="#9A5B0B" />
            </radialGradient>
          </defs>

          {/* Gardish va chiroqlar */}
          <circle r="108" fill="url(#zk-rim)" stroke="#FFD45C" strokeWidth="1.5" />
          {Array.from({ length: LIGHTS }, (_, i) => {
            const p = polar(102, (i * 360) / LIGHTS);
            const lit = spinning ? (i + lightPhase) % 2 === 0 : i % 2 === 0;
            return (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r="2.4"
                fill={lit ? '#FFE58A' : '#6B5A2A'}
                style={lit ? { filter: 'drop-shadow(0 0 3px #FFE58A)' } : undefined}
              />
            );
          })}

          {/* Sektorlar */}
          {Array.from({ length: count }, (_, i) => {
            const isPlayed = playedSet.has(i);
            const isSelected = selected === i;
            const label = polar(80, i * w + w / 2);
            return (
              <g
                key={i}
                onClick={() => {
                  if (spinning) return;
                  setSelected(i);
                  setNotice(null);
                  if (!mutedRef.current) sounds.beep();
                }}
                className="cursor-pointer"
              >
                <path
                  d={sectorPath(22, 96, i * w, (i + 1) * w)}
                  fill={isSelected ? '#FFD45C' : isPlayed ? PLAYED_COLOR : sectorFill(i, count)}
                  stroke="#0E1330"
                  strokeWidth="1"
                  className={cn('transition-[fill] duration-300', isSelected && 'animate-pulse')}
                />
                <circle
                  cx={label.x}
                  cy={label.y}
                  r={fontSize * 0.85}
                  fill={isSelected ? '#141B3D' : isPlayed ? 'transparent' : 'rgb(255 255 255 / 0.95)'}
                  stroke={isPlayed && !isSelected ? 'rgb(255 255 255 / 0.25)' : 'none'}
                  strokeWidth="0.8"
                />
                <text
                  x={label.x}
                  y={label.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={fontSize}
                  fontWeight="800"
                  fill={isSelected ? '#FFD45C' : isPlayed ? 'rgb(255 255 255 / 0.35)' : '#141B3D'}
                  className="pointer-events-none font-heading select-none"
                >
                  {i + 1}
                </text>
              </g>
            );
          })}

          {/* Strelka */}
          <g transform={`rotate(${angle})`} className="pointer-events-none">
            <polygon points="0,-92 -6,-6 0,16 6,-6" fill="url(#zk-needle)" stroke="#7A3E00" strokeWidth="0.8" />
            <polygon points="0,-92 -3.2,-74 3.2,-74" fill="#D01937" />
          </g>
          <circle r="17" fill="url(#zk-hub)" stroke="#7A3E00" strokeWidth="1" className="pointer-events-none" />
          <circle r="6" fill="#D01937" stroke="#FFF3B0" strokeWidth="1.2" className="pointer-events-none" />
        </svg>
      </div>

      <p className="min-h-8 text-center text-xl text-white/75">
        {notice ??
          (allPlayed
            ? "Barcha savollar o'ynaldi"
            : selected !== null
              ? `${selected + 1}-savol tanlandi`
              : `${count - played.length} ta savol qoldi`)}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={spin}
          disabled={spinning || allPlayed}
          className={boardButton(selected === null ? 'success' : 'secondary', 'min-h-20 px-10 text-2xl')}
        >
          <RotateCw className={cn('size-7', spinning && 'animate-spin')} />
          {spinning ? 'Aylanmoqda…' : 'Aylantirish'}
        </button>
        {selected !== null && !spinning && (
          <button
            type="button"
            onClick={() => onOpen(selected)}
            className={boardButton('primary', 'min-h-20 px-10 text-2xl')}
          >
            {playedSet.has(selected) ? <Check className="size-7" /> : <Eye className="size-7" />}
            {selected + 1}-savolni ochish
          </button>
        )}
      </div>
    </div>
  );
}
