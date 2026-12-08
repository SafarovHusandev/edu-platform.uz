'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Eye, RotateCw } from 'lucide-react';
import { boardButton } from '@/components/super-teacher/board-layout';
import { playTone, sounds } from '@/lib/class-roster';
import { cn } from '@/lib/utils';

// O'yin stoli: sektorlarda konvertlar yotadi, markazdagi strelka aylanadi. Burchak: 0° — tepada, soat yo'nalishida.
// Strelka o'ynalgan savolga to'xtasa, soat yo'nalishida keyingi o'ynalmagan savolga suriladi.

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

  // Konvert o'lchami sektor kengligiga bog'liq (ko'p savolda konvert o'rniga muhr)
  const ENV_R = 70;
  const envW = Math.min(34, ((2 * Math.PI * ENV_R) / count) * 0.66);
  const envH = envW * 0.68;
  const showEnvelope = envW >= 10;
  const sealR = showEnvelope ? Math.max(4.2, envW * 0.24) : Math.max(3.6, Math.min(9, 90 / count));
  const fontSize = sealR * 1.05;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5">
      <div className="relative aspect-square w-[min(64vh,92vw)]">
        {/* Stol ustidagi projektor nuri */}
        <span
          aria-hidden
          className={cn(
            'absolute inset-[4%] rounded-full bg-[radial-gradient(circle,rgb(255_228_160/0.28),transparent_68%)] blur-2xl transition-opacity duration-700',
            spinning ? 'opacity-100' : 'opacity-60'
          )}
        />
        <svg viewBox="-110 -110 220 220" className="relative size-full drop-shadow-[0_18px_40px_rgb(0_0_0/0.65)]">
          <defs>
            <radialGradient id="zk-table" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#2A2F4F" />
              <stop offset="70%" stopColor="#141831" />
              <stop offset="100%" stopColor="#0A0D1F" />
            </radialGradient>
            <linearGradient id="zk-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF0B3" />
              <stop offset="35%" stopColor="#E0A93A" />
              <stop offset="65%" stopColor="#8A5A12" />
              <stop offset="100%" stopColor="#F5CB62" />
            </linearGradient>
            <linearGradient id="zk-paper" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFDF5" />
              <stop offset="100%" stopColor="#E9DFC4" />
            </linearGradient>
            <linearGradient id="zk-paper-on" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="100%" stopColor="#F2B53A" />
            </linearGradient>
            <linearGradient id="zk-needle" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6E7491" />
              <stop offset="50%" stopColor="#F4F6FF" />
              <stop offset="100%" stopColor="#6E7491" />
            </linearGradient>
            <radialGradient id="zk-hub" cx="38%" cy="32%" r="75%">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="50%" stopColor="#D9A030" />
              <stop offset="100%" stopColor="#6B3F06" />
            </radialGradient>
            <filter id="zk-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Stol gardishi */}
          <circle r="108" fill="url(#zk-gold)" />
          <circle r="104.5" fill="#0A0D1F" />
          <circle r="103" fill="url(#zk-table)" stroke="url(#zk-gold)" strokeWidth="0.6" />

          {/* Sektorlar: navbatma-navbat ikki xil to'q rang, chegaralari oltin chiziq */}
          {Array.from({ length: count }, (_, i) => (
            <path
              key={`s${i}`}
              d={sectorPath(26, 101, i * w, (i + 1) * w)}
              fill={selected === i ? 'rgb(255 212 92 / 0.16)' : i % 2 ? 'rgb(255 255 255 / 0.035)' : 'rgb(0 0 0 / 0.18)'}
              className="transition-[fill] duration-300"
            />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const p0 = polar(26, i * w);
            const p1 = polar(103, i * w);
            return (
              <line
                key={`l${i}`}
                x1={p0.x}
                y1={p0.y}
                x2={p1.x}
                y2={p1.y}
                stroke="#C9963A"
                strokeOpacity="0.55"
                strokeWidth="0.5"
              />
            );
          })}
          {/* Gardishdagi sektor raqamlari */}
          {count <= 36 &&
            Array.from({ length: count }, (_, i) => {
              const p = polar(94, i * w + w / 2);
              return (
                <text
                  key={`n${i}`}
                  x={p.x}
                  y={p.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="5"
                  fontWeight="700"
                  fill={playedSet.has(i) ? 'rgb(201 150 58 / 0.35)' : '#C9963A'}
                  className="pointer-events-none font-heading select-none"
                >
                  {i + 1}
                </text>
              );
            })}

          {/* Konvertlar */}
          {Array.from({ length: count }, (_, i) => {
            const isPlayed = playedSet.has(i);
            const isSelected = selected === i;
            const mid = i * w + w / 2;
            const r = isSelected ? ENV_R + 4 : ENV_R;
            const c = polar(r, mid);
            const seal = polar(r - envH * 0.08, mid);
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
                {/* Bosish maydoni — butun sektor */}
                <path d={sectorPath(26, 101, i * w, (i + 1) * w)} fill="transparent" />
                {isPlayed && !isSelected ? (
                  // Ochilgan konvert stoldan olingan — faqat iz qoladi
                  showEnvelope ? (
                    <rect
                      x={c.x - envW / 2}
                      y={c.y - envH / 2}
                      width={envW}
                      height={envH}
                      rx="1.2"
                      transform={`rotate(${mid} ${c.x} ${c.y})`}
                      fill="none"
                      stroke="rgb(255 255 255 / 0.14)"
                      strokeWidth="0.6"
                      strokeDasharray="1.6 1.4"
                    />
                  ) : (
                    <circle cx={c.x} cy={c.y} r={sealR} fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="0.6" />
                  )
                ) : (
                  <g filter={isSelected ? 'url(#zk-glow)' : undefined} className={cn(isSelected && 'animate-pulse')}>
                    {showEnvelope && (
                      <g transform={`rotate(${mid} ${c.x} ${c.y})`}>
                        <rect
                          x={c.x - envW / 2}
                          y={c.y - envH / 2}
                          width={envW}
                          height={envH}
                          rx="1.2"
                          fill={isSelected ? 'url(#zk-paper-on)' : 'url(#zk-paper)'}
                          stroke={isSelected ? '#8A5A12' : '#B9A67A'}
                          strokeWidth="0.5"
                        />
                        {/* Qopqoq: tashqi tomondan markazga qaragan uchburchak */}
                        <path
                          d={`M${c.x - envW / 2} ${c.y - envH / 2} L${c.x} ${c.y + envH * 0.12} L${c.x + envW / 2} ${c.y - envH / 2}`}
                          fill="none"
                          stroke={isSelected ? '#8A5A12' : '#B9A67A'}
                          strokeWidth="0.6"
                          strokeLinejoin="round"
                        />
                        <path
                          d={`M${c.x - envW / 2} ${c.y + envH / 2} L${c.x - envW * 0.1} ${c.y + envH * 0.02} M${c.x + envW / 2} ${c.y + envH / 2} L${c.x + envW * 0.1} ${c.y + envH * 0.02}`}
                          stroke={isSelected ? '#8A5A12' : '#CDBD95'}
                          strokeWidth="0.4"
                        />
                      </g>
                    )}
                    {/* Muhr va savol raqami (har doim to'g'ri o'qiladi) */}
                    <circle
                      cx={seal.x}
                      cy={seal.y}
                      r={sealR}
                      fill={isSelected ? '#141B3D' : '#B3122E'}
                      stroke={isSelected ? '#FFD45C' : '#7A0A1E'}
                      strokeWidth="0.6"
                    />
                    <text
                      x={seal.x}
                      y={seal.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={fontSize}
                      fontWeight="800"
                      fill={isSelected ? '#FFD45C' : '#FFF6E0'}
                      className="pointer-events-none font-heading select-none"
                    >
                      {i + 1}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Markaz: strelka (volchok) */}
          <circle r="26" fill="#0A0D1F" stroke="url(#zk-gold)" strokeWidth="1.2" className="pointer-events-none" />
          <circle r="22" fill="url(#zk-table)" className="pointer-events-none" />
          <g transform={`rotate(${angle})`} className="pointer-events-none">
            {/* Soyasi */}
            <polygon points="2,-86 -3,-4 2,30 7,-4" fill="rgb(0 0 0 / 0.45)" />
            {/* Orqa qismi (qarshi og'irlik) */}
            <polygon points="0,30 -4.5,4 4.5,4" fill="#3A3F5E" stroke="#1C2040" strokeWidth="0.6" />
            {/* Uchi */}
            <polygon points="0,-90 -4.6,-6 0,4 4.6,-6" fill="url(#zk-needle)" stroke="#2D3252" strokeWidth="0.6" />
            <polygon points="0,-90 -2.6,-72 2.6,-72" fill="#D01937" />
          </g>
          <circle r="11" fill="url(#zk-hub)" stroke="#6B3F06" strokeWidth="0.8" className="pointer-events-none" />
          <circle r="4" fill="#141B3D" stroke="#FFF3B0" strokeWidth="0.8" className="pointer-events-none" />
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
