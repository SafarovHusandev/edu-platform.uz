'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Brain,
  Check,
  Eye,
  Flag,
  Loader2,
  Medal,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Settings2,
  Trash2,
  Trophy,
} from 'lucide-react';
import { BoardLayout, boardButton } from '@/components/super-teacher/board-layout';
import { useBoardSound } from '@/components/super-teacher/sound-toggle';
import { Confetti, type ConfettiHandle } from '@/components/board-lesson/confetti';
import { ZakovatWheel } from '@/components/super-teacher/zakovat-wheel';
import { useZakovatSet } from '@/hooks/use-zakovat';
import { ApiError } from '@/lib/api-client';
import { playTone, sounds } from '@/lib/class-roster';
import { cn } from '@/lib/utils';
import type { ZakovatSet } from '@/types/zakovat';

const LIST_HREF = '/super-teacher/zakovat';
// Jamoa nomlari qurilmada eslab qolinadi (sinfdan sinfga o'zgaradi, bazaga yozilmaydi)
const TEAMS_KEY = 'st-zakovat-teams';
// O'yin holati to'plam bo'yicha: sahifa yangilansa ham davom ettirish mumkin
const gameKey = (setId: string) => `st-zakovat-game-${setId}`;
const TEAM_COLORS = ['#D01937', '#1368CE', '#D89E00', '#26890C', '#864CBF', '#0AA3A3', '#E2611B', '#C2185B'];
const MAX_TEAMS = TEAM_COLORS.length;

interface Team {
  id: string;
  name: string;
}

interface Question {
  id: string;
  text: string;
  answer: string;
  comment: string;
}

interface Game {
  // Ochiq savol (to'plamdagi tartib raqami) yoki null — g'ildirak
  current: number | null;
  // Ochilgan savollar id'lari
  played: string[];
  // Strelka oxirgi to'xtagan burchak
  angle: number;
  finished: boolean;
  // savol id → to'g'ri javob bergan jamoalar
  results: Record<string, string[]>;
}

// Intellektual o'yin signallari: muhokama boshlanishi, 10 soniya qoldi, gong
const zkSounds = {
  start: () => playTone(880, 650, 0.16, 0, 'sine'),
  warn: () => {
    playTone(880, 160, 0.14, 0, 'sine');
    playTone(880, 160, 0.14, 260, 'sine');
  },
  gong: () => {
    playTone(147, 2200, 0.24, 0, 'sine');
    playTone(294, 1500, 0.09, 0, 'sine');
    playTone(441, 900, 0.05, 0, 'triangle');
    playTone(623, 700, 0.03, 20, 'sine');
  },
  envelope: () => {
    playTone(1800, 60, 0.03, 0, 'triangle');
    playTone(1400, 70, 0.03, 90, 'triangle');
    playTone(523, 180, 0.12, 500);
    playTone(784, 320, 0.14, 650);
  },
};

const uid = () => Math.random().toString(36).slice(2, 10);

const DEFAULT_TEAMS: Team[] = [
  { id: 't1', name: 'Bilimdonlar' },
  { id: 't2', name: 'Zukkolar' },
];

function load<T>(key: string, fallback: T): T {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(key) : null;
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

const inputClass =
  'w-full rounded-xl bg-white/10 px-4 py-3 text-lg text-white placeholder:text-white/40 outline-none focus:ring-2 focus:ring-white/50';

function teamColor(teams: Team[], id: string) {
  const i = teams.findIndex((t) => t.id === id);
  return TEAM_COLORS[(i < 0 ? 0 : i) % TEAM_COLORS.length];
}

function scoresOf(teams: Team[], results: Game['results']) {
  const map: Record<string, number> = Object.fromEntries(teams.map((t) => [t.id, 0]));
  Object.values(results).forEach((ids) =>
    ids.forEach((id) => {
      if (id in map) map[id] += 1;
    })
  );
  return map;
}

// ───────────────────────────── Jamoalar ─────────────────────────────

function TeamsScreen({
  set,
  teams,
  onChange,
  onStart,
  hasSavedGame,
  onResume,
}: {
  set: ZakovatSet;
  teams: Team[];
  onChange: (teams: Team[]) => void;
  onStart: () => void;
  hasSavedGame: boolean;
  onResume: () => void;
}) {
  const canStart = teams.filter((t) => t.name.trim()).length >= 2;
  const meta = [set.subject, set.grade ? `${set.grade}-sinf` : null, `${set.questions.length} savol`, `${set.seconds} soniya`]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6">
      <div className="flex flex-wrap items-center gap-4 pr-0 lg:pr-64">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-[#FFD45C] text-[#141B3D]">
          <Brain className="size-9" />
        </span>
        <div className="min-w-0">
          <h1 className="font-heading text-4xl leading-tight font-bold sm:text-5xl">{set.title}</h1>
          <p className="text-lg text-white/60">{meta}</p>
        </div>
      </div>

      <section className="flex flex-col gap-3 rounded-[24px] bg-white/5 p-5">
        <h2 className="flex items-center justify-between font-heading text-2xl font-bold">
          Jamoalar
          <span className="text-base font-semibold text-white/50">
            {teams.length}/{MAX_TEAMS}
          </span>
        </h2>
        {teams.map((team, i) => (
          <div key={team.id} className="flex items-center gap-2">
            <span
              className="size-10 shrink-0 rounded-xl"
              style={{ backgroundColor: TEAM_COLORS[i % TEAM_COLORS.length] }}
            />
            <input
              value={team.name}
              onChange={(e) => onChange(teams.map((t) => (t.id === team.id ? { ...t, name: e.target.value } : t)))}
              placeholder={`${i + 1}-jamoa nomi`}
              maxLength={30}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => onChange(teams.filter((t) => t.id !== team.id))}
              disabled={teams.length <= 2}
              className={boardButton('secondary', 'min-h-12 min-w-12 shrink-0 px-0')}
              aria-label="Jamoani o'chirish"
            >
              <Trash2 className="size-5" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => onChange([...teams, { id: uid(), name: `${teams.length + 1}-jamoa` }])}
          disabled={teams.length >= MAX_TEAMS}
          className={boardButton('secondary', 'min-h-14 text-lg')}
        >
          <Plus className="size-6" /> Jamoa qo&apos;shish
        </button>
      </section>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {hasSavedGame && (
          <button type="button" onClick={onResume} className={boardButton('secondary', 'min-h-20 px-8 text-2xl')}>
            <RotateCcw className="size-7" /> Davom ettirish
          </button>
        )}
        <button
          type="button"
          onClick={onStart}
          disabled={!canStart}
          className={boardButton('success', 'min-h-20 px-12 text-2xl')}
        >
          <Play className="size-7" /> {hasSavedGame ? "Yangi o'yin" : "O'yinni boshlash"}
        </button>
        <Link href={`/super-teacher/zakovat/${set._id}/edit`} className={boardButton('secondary', 'text-lg')}>
          <Pencil className="size-6" /> Savollarni tahrirlash
        </Link>
        {!canStart && <p className="w-full text-center text-base text-white/60">Kamida 2 ta jamoa kerak</p>}
      </div>
    </div>
  );
}

function ScoreStrip({ teams, scores }: { teams: Team[]; scores: Record<string, number> }) {
  return (
    <div className="flex flex-wrap gap-2">
      {teams.map((t, i) => (
        <span
          key={t.id}
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-lg font-bold"
          style={{ backgroundColor: TEAM_COLORS[i % TEAM_COLORS.length] }}
        >
          <span className="max-w-40 truncate">{t.name}</span>
          <span className="rounded-lg bg-black/25 px-2 tabular-nums">{scores[t.id] ?? 0}</span>
        </span>
      ))}
    </div>
  );
}

// ───────────────────────────── Savol ─────────────────────────────

type TimerStatus = 'idle' | 'running' | 'paused' | 'done';

function QuestionStage({
  question,
  number,
  allPlayed,
  seconds,
  muted,
  teams,
  correct,
  scores,
  onToggle,
  onNext,
}: {
  question: Question;
  // G'ildirakdagi raqami (1 dan)
  number: number;
  // Bu savoldan keyin o'ynalmagan savol qolmadi
  allPlayed: boolean;
  seconds: number;
  muted: boolean;
  teams: Team[];
  correct: string[];
  scores: Record<string, number>;
  onToggle: (teamId: string) => void;
  onNext: () => void;
}) {
  const [status, setStatus] = useState<TimerStatus>('idle');
  const [endAt, setEndAt] = useState(0);
  const [remainingMs, setRemainingMs] = useState(seconds * 1000);
  const [now, setNow] = useState(0);
  // Avval javob berilgan savolga qaytilsa, javob ochiq turadi
  const [revealed, setRevealed] = useState(correct.length > 0);
  // Konvert ochilishi — faqat savol birinchi marta ochilganda
  const [intro, setIntro] = useState(correct.length === 0);
  const lastBeep = useRef<number | null>(null);

  useEffect(() => {
    if (!intro) return;
    if (!muted) zkSounds.envelope();
    const t = window.setTimeout(() => setIntro(false), 1900);
    return () => window.clearTimeout(t);
    // Faqat ochilganda bir marta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leftMs = status === 'running' ? Math.max(0, endAt - now) : remainingMs;
  const leftSec = Math.ceil(leftMs / 1000);
  const progress = status === 'idle' ? 1 : leftMs / (seconds * 1000);
  const warning = status === 'running' && leftSec <= 10;

  const start = useCallback(() => {
    const ms = status === 'paused' ? remainingMs : seconds * 1000;
    const t = Date.now();
    setNow(t);
    setEndAt(t + ms);
    lastBeep.current = null;
    setStatus('running');
    if (!muted) zkSounds.start();
  }, [status, remainingMs, seconds, muted]);

  const pause = useCallback(() => {
    setRemainingMs(Math.max(0, endAt - Date.now()));
    setStatus('paused');
  }, [endAt]);

  const reveal = useCallback(() => {
    if (status === 'running') pause();
    setRevealed(true);
    if (!muted) sounds.win();
  }, [status, pause, muted]);

  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [status]);

  useEffect(() => {
    if (status !== 'running') return;
    if (leftMs <= 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus('done');
      setRemainingMs(0);
      if (!muted) zkSounds.gong();
      return;
    }
    if (leftSec === 10 && seconds > 10 && lastBeep.current !== leftSec) {
      lastBeep.current = leftSec;
      if (!muted) zkSounds.warn();
    } else if (leftSec <= 5 && lastBeep.current !== leftSec) {
      lastBeep.current = leftSec;
      if (!muted) sounds.tick();
    }
  }, [status, leftMs, leftSec, muted, seconds]);

  // Klaviatura: Probel — taymer, Enter — javob / keyingi savol
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input,textarea,button')) return;
      if (intro) {
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          setIntro(false);
        }
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (status === 'running') pause();
        else if (status !== 'done' && !revealed) start();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!revealed) reveal();
        else onNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [intro, status, revealed, start, pause, reveal, onNext]);

  if (intro) {
    return (
      <button
        type="button"
        onClick={() => setIntro(false)}
        className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-8 text-center"
        aria-label="Savolni ko'rsatish"
      >
        <div className="zk-envelope relative h-[min(30vh,46vw)] w-[min(44vh,68vw)]">
          <span className="zk-letter absolute inset-x-[7%] top-[8%] bottom-[6%] flex items-center justify-center rounded-lg bg-[#FFFDF5] font-heading text-[min(9vh,13vw)] font-black text-[#141B3D] shadow-lg">
            {number}
          </span>
          <span className="absolute inset-0 rounded-xl bg-linear-to-b from-[#F3E9CF] to-[#D9C9A0] [clip-path:polygon(0_0,50%_58%,100%_0,100%_100%,0_100%)] shadow-[0_20px_50px_rgb(0_0_0/0.5)]" />
          <span className="zk-flap absolute inset-x-0 top-0 h-[60%] origin-top bg-linear-to-b from-[#FFF8E4] to-[#E6D8B2] [clip-path:polygon(0_0,100%_0,50%_100%)]" />
          <span className="zk-seal absolute top-[46%] left-1/2 flex size-[min(7vh,11vw)] -translate-x-1/2 items-center justify-center rounded-full bg-[#B3122E] ring-4 ring-[#7A0A1E]/60" />
        </div>
        <p className="lb-fade-up font-heading text-[clamp(2rem,4.5vw,4rem)] font-bold text-[#FFD45C]" style={{ animationDelay: '300ms' }}>
          Diqqat, savol!
        </p>
      </button>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      {/* Yuqori qism: savol raqami va jamoalar hisobi */}
      <div className="flex flex-wrap items-center gap-3 pr-0 lg:pr-64">
        <span className="rounded-2xl bg-[#FFD45C] px-5 py-3 font-heading text-2xl font-bold text-[#141B3D] tabular-nums">
          {number}-savol
        </span>
        <ScoreStrip teams={teams} scores={scores} />
      </div>

      {/* Savol */}
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <p className="max-w-5xl font-heading text-[clamp(1.75rem,3.6vw,3.25rem)] leading-tight font-bold whitespace-pre-line">
          {question.text}
        </p>

        {!revealed ? (
          <div className="flex w-full max-w-4xl flex-col items-center gap-4">
            <span
              className={cn(
                'font-heading text-[min(14vw,20vh)] leading-none font-bold tabular-nums transition-colors',
                warning && 'text-[#FFB020]',
                status === 'done' && 'text-[#FF5A72]'
              )}
              role="timer"
            >
              {status === 'idle' ? seconds : leftSec}
            </span>
            {status === 'running' && leftSec <= 10 && seconds > 10 && (
              <p className="font-heading text-2xl font-bold text-[#FFB020]">10 soniya qoldi — javobni yozing!</p>
            )}
            <div className="h-4 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={cn(
                  'h-full rounded-full transition-[width] duration-200 ease-linear',
                  warning || status === 'done' ? 'bg-[#FFB020]' : 'bg-white'
                )}
                style={{ width: `${progress * 100}%` }}
              />
            </div>
            {status === 'done' && (
              <p className="font-heading text-3xl font-bold">Vaqt tugadi! Javoblarni yig&apos;ing</p>
            )}
          </div>
        ) : (
          <div className="flex w-full max-w-4xl flex-col gap-5">
            <div className="rounded-[24px] bg-[#26890C] px-6 py-5 shadow-xl shadow-black/30">
              <p className="text-base font-semibold tracking-wide text-white/75 uppercase">To&apos;g&apos;ri javob</p>
              <p className="font-heading text-[clamp(1.75rem,3.4vw,3rem)] leading-tight font-bold">
                {question.answer}
              </p>
              {question.comment.trim() && (
                <p className="mt-2 text-xl leading-snug text-white/85">{question.comment}</p>
              )}
            </div>
            <div className="flex flex-col gap-3">
              <p className="text-lg text-white/70">To&apos;g&apos;ri javob bergan jamoalarni belgilang</p>
              <div className="flex flex-wrap justify-center gap-3">
                {teams.map((t, i) => {
                  const on = correct.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        if (!on && !muted) sounds.beep();
                        onToggle(t.id);
                      }}
                      aria-pressed={on}
                      className={cn(
                        boardButton('secondary', 'min-h-16 text-xl'),
                        on ? 'ring-4 ring-white' : 'opacity-60'
                      )}
                      style={on ? { backgroundColor: TEAM_COLORS[i % TEAM_COLORS.length] } : undefined}
                    >
                      {on ? <Check className="size-6" /> : <span className="size-6" />}
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Boshqaruv */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onNext}
          className={boardButton('secondary', 'px-0')}
          aria-label="G'ildirakka qaytish"
          title="G'ildirakka qaytish"
        >
          <ArrowLeft className="size-7" />
        </button>
        {!revealed && (
          <>
            {status === 'running' ? (
              <button type="button" onClick={pause} className={boardButton('primary', 'min-h-20 px-10 text-2xl')}>
                <Pause className="size-7" /> Pauza
              </button>
            ) : (
              status !== 'done' && (
                <button type="button" onClick={start} className={boardButton('success', 'min-h-20 px-10 text-2xl')}>
                  <Play className="size-7" /> {status === 'paused' ? 'Davom etish' : 'Vaqtni boshlash'}
                </button>
              )
            )}
            <button
              type="button"
              onClick={reveal}
              className={boardButton(status === 'done' ? 'primary' : 'secondary', 'min-h-20 px-10 text-2xl')}
            >
              <Eye className="size-7" /> Javobni ko&apos;rsatish
            </button>
          </>
        )}
        {revealed && (
          <button type="button" onClick={onNext} className={boardButton('primary', 'min-h-20 px-12 text-2xl')}>
            {allPlayed ? (
              <>
                <Flag className="size-7" /> Natijalar
              </>
            ) : (
              <>
                <RotateCw className="size-7" /> G&apos;ildirakka
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

// ───────────────────────────── Natijalar ─────────────────────────────

function FinalScreen({
  teams,
  scores,
  total,
  muted,
  onReplay,
  onSetup,
  onBack,
}: {
  teams: Team[];
  scores: Record<string, number>;
  total: number;
  muted: boolean;
  onReplay: () => void;
  onSetup: () => void;
  onBack: () => void;
}) {
  const confetti = useRef<ConfettiHandle>(null);
  const ranked = [...teams].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));
  const best = scores[ranked[0]?.id] ?? 0;
  const winners = ranked.filter((t) => (scores[t.id] ?? 0) === best);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (best > 0) confetti.current?.celebrate();
      if (!muted) sounds.fanfare();
    }, 300);
    return () => window.clearTimeout(t);
    // Faqat ekran ochilganda bir marta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Teng ball — bir xil o'rin
  const distinct = [...new Set(ranked.map((t) => scores[t.id] ?? 0))];

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-8 text-center">
      <Confetti ref={confetti} />
      <Trophy className="size-24 text-[#FFD45C] drop-shadow-[0_4px_24px_rgb(255_212_92/0.6)]" />
      <div>
        <p className="text-xl text-white/60">
          {best === 0 ? "Hech kim ball to'plamadi" : winners.length > 1 ? "G'oliblar" : "G'olib"}
        </p>
        {best > 0 && (
          <h1 className="font-heading text-5xl font-bold sm:text-6xl">
            {winners.map((w) => w.name).join(' va ')}
          </h1>
        )}
      </div>

      <ol className="flex w-full flex-col gap-3">
        {ranked.map((t) => {
          const score = scores[t.id] ?? 0;
          const place = distinct.indexOf(score) + 1;
          const top = score === best && best > 0;
          return (
            <li
              key={t.id}
              className={cn(
                'flex items-center gap-4 rounded-[20px] px-5 py-4 text-left',
                top && 'ring-4 ring-[#FFD45C]'
              )}
              style={{ backgroundColor: teamColor(teams, t.id) }}
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-black/25 font-heading text-2xl font-bold">
                {top ? <Medal className="size-7 text-[#FFD45C]" /> : place}
              </span>
              <span className="min-w-0 flex-1 truncate font-heading text-3xl font-bold">{t.name}</span>
              <span className="font-heading text-4xl font-bold tabular-nums">
                {score}
                <span className="text-xl text-white/70"> / {total}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onBack} className={boardButton('secondary', 'text-lg')}>
          <ArrowLeft className="size-6" /> Savollarga qaytish
        </button>
        <button type="button" onClick={onReplay} className={boardButton('primary', 'min-h-20 px-10 text-2xl')}>
          <RotateCcw className="size-7" /> Qayta o&apos;ynash
        </button>
        <button type="button" onClick={onSetup} className={boardButton('secondary', 'text-lg')}>
          <Settings2 className="size-6" /> Sozlash
        </button>
      </div>
    </div>
  );
}

// ───────────────────────────── Sahifa ─────────────────────────────

function ZakovatGame({ set }: { set: ZakovatSet }) {
  const { muted, button: soundButton } = useBoardSound();
  const key = gameKey(set._id);
  const [teamsDraft, setTeamsDraft] = useState<Team[]>(() => load(TEAMS_KEY, DEFAULT_TEAMS));
  const [game, setGame] = useState<Game | null>(() => load<Game | null>(key, null));
  const [playing, setPlaying] = useState(false);

  useEffect(() => save(TEAMS_KEY, teamsDraft), [teamsDraft]);
  useEffect(() => save(key, game), [key, game]);

  const questions: Question[] = set.questions.map((q) => ({
    id: q._id,
    text: q.text,
    answer: q.answer,
    comment: q.comment ?? '',
  }));
  const teams = teamsDraft.filter((t) => t.name.trim());

  const startNew = () => {
    setGame({ current: null, played: [], angle: 0, finished: false, results: {} });
    setPlaying(true);
  };

  if (!playing || !game) {
    return (
      <BoardLayout exitHref={LIST_HREF} controls={soundButton}>
        <TeamsScreen
          set={set}
          teams={teamsDraft}
          onChange={setTeamsDraft}
          onStart={startNew}
          hasSavedGame={!!game && !game.finished}
          onResume={() => setPlaying(true)}
        />
      </BoardLayout>
    );
  }

  const scores = scoresOf(teams, game.results);
  const playedIdx = questions.flatMap((q, i) => (game.played.includes(q.id) ? [i] : []));
  const allPlayed = playedIdx.length >= questions.length;
  const question = game.current !== null ? questions[game.current] : undefined;

  if (game.finished) {
    return (
      <BoardLayout exitHref={LIST_HREF} controls={soundButton}>
        <FinalScreen
          teams={teams}
          scores={scores}
          total={questions.length}
          muted={muted}
          onReplay={startNew}
          onSetup={() => {
            setGame(null);
            setPlaying(false);
          }}
          onBack={() => setGame({ ...game, finished: false, current: null })}
        />
      </BoardLayout>
    );
  }

  const controls = (
    <>
      {!question && (
        <button
          type="button"
          onClick={() => setGame({ ...game, finished: true })}
          className={boardButton('secondary', 'min-h-14 min-w-14 px-0 sm:min-h-16 sm:min-w-16')}
          aria-label="O'yinni yakunlash"
          title="O'yinni yakunlash"
        >
          <Flag className="size-7" />
        </button>
      )}
      <button
        type="button"
        onClick={() => setPlaying(false)}
        className={boardButton('secondary', 'min-h-14 min-w-14 px-0 sm:min-h-16 sm:min-w-16')}
        aria-label="Jamoalar"
        title="Jamoalar"
      >
        <Settings2 className="size-7" />
      </button>
      {soundButton}
    </>
  );

  if (!question) {
    return (
      <BoardLayout exitHref={LIST_HREF} controls={controls}>
        <div className="flex flex-1 flex-col gap-4">
          <div className="pr-0 lg:pr-80">
            <ScoreStrip teams={teams} scores={scores} />
          </div>
          <ZakovatWheel
            count={questions.length}
            played={playedIdx}
            muted={muted}
            initialAngle={game.angle}
            onAngleChange={(angle) => setGame((g) => (g ? { ...g, angle } : g))}
            onOpen={(i) =>
              setGame((g) =>
                g
                  ? {
                      ...g,
                      current: i,
                      played: g.played.includes(questions[i].id) ? g.played : [...g.played, questions[i].id],
                    }
                  : g
              )
            }
          />
        </div>
      </BoardLayout>
    );
  }

  return (
    <BoardLayout exitHref={LIST_HREF} controls={controls}>
      <QuestionStage
        key={question.id}
        question={question}
        number={(game.current ?? 0) + 1}
        allPlayed={allPlayed}
        seconds={set.seconds}
        muted={muted}
        teams={teams}
        correct={game.results[question.id] ?? []}
        scores={scores}
        onToggle={(teamId) => {
          const list = game.results[question.id] ?? [];
          const next = list.includes(teamId) ? list.filter((id) => id !== teamId) : [...list, teamId];
          setGame({ ...game, results: { ...game.results, [question.id]: next } });
        }}
        onNext={() => setGame({ ...game, current: null, finished: allPlayed })}
      />
    </BoardLayout>
  );
}

export default function ZakovatBoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: set, isLoading, isError, error, refetch } = useZakovatSet(id);

  if (isLoading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-[#141B3D]">
        <Loader2 className="size-12 animate-spin text-white" />
      </div>
    );
  }

  if (isError || !set) {
    const status = error instanceof ApiError ? error.status : 0;
    return (
      <BoardLayout exitHref={LIST_HREF}>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <h1 className="font-heading text-5xl font-bold">
            {status === 404
              ? "To'plam topilmadi"
              : status === 403
                ? "Ruxsat yo'q"
                : "To'plamni yuklab bo'lmadi"}
          </h1>
          {status !== 404 && status !== 403 && (
            <button type="button" onClick={() => refetch()} className={boardButton('primary')}>
              <RotateCcw className="size-6" /> Qayta urinish
            </button>
          )}
        </div>
      </BoardLayout>
    );
  }

  if (!set.questions.length) {
    return (
      <BoardLayout exitHref={LIST_HREF}>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <h1 className="font-heading text-5xl font-bold">To&apos;plamda hali savol yo&apos;q</h1>
          <Link href={`/super-teacher/zakovat/${set._id}/edit`} className={boardButton('primary')}>
            <Pencil className="size-6" /> Tahrirlash
          </Link>
        </div>
      </BoardLayout>
    );
  }

  return <ZakovatGame key={set._id} set={set} />;
}
