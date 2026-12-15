'use client';

import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Flag,
  Loader2,
  Play,
  RotateCcw,
  Shuffle,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Confetti, type ConfettiHandle } from '@/components/board-lesson/confetti';
import { useCountdown } from '@/components/live-quiz/board-views';
import { PlayerAvatar } from '@/components/live-quiz/player-avatars';
import { BoardLayout, boardButton } from '@/components/super-teacher/board-layout';
import { BoardPremiumRequired } from '@/components/super-teacher/premium-required';
import { TOOL_USAGE_KEY } from '@/hooks/use-tool-usage';
import { RankMedal } from '@/components/ui/rank-medal';
import { useLiveSocket, type LiveCall } from '@/hooks/use-live-socket';
import { getFrontendUrl } from '@/lib/config';
import { liveErrorMessage } from '@/lib/live-quiz';
import {
  TYPING_DURATIONS,
  TYPING_LEVELS,
  TYPING_LIMITS,
  TYPING_SOCKET_URL,
  formatClock,
  formatSeconds,
  type TypingHostSnapshot,
  type TypingLevel,
  type TypingPlayer,
  type TypingRaceInfo,
  type TypingStanding,
} from '@/lib/typing-race';
import { cn } from '@/lib/utils';

const HUB_HREF = '/super-teacher';

const chip = (active: boolean) =>
  cn(
    'min-h-14 rounded-2xl px-5 text-lg font-bold transition-colors active:scale-[0.97]',
    active ? 'bg-white text-[#141B3D]' : 'bg-white/15 text-white'
  );

// ---------- Tayyorgarlik: PIN, matn, o'quvchilar ----------

function Setup({
  pin,
  players,
  text,
  setText,
  duration,
  setDuration,
  busy,
  onStart,
  onKick,
}: {
  pin: string;
  players: TypingPlayer[];
  text: string;
  setText: (text: string) => void;
  duration: number;
  setDuration: (sec: number) => void;
  busy: boolean;
  onStart: () => void;
  onKick: (player: TypingPlayer) => void;
}) {
  const frontend = getFrontendUrl();
  const length = text.trim().length;
  const textOk = length >= TYPING_LIMITS.textMin && length <= TYPING_LIMITS.textMax;
  const level = TYPING_LEVELS.find((l) => l.texts.includes(text))?.key;

  // Shu darajadagi keyingi matn
  function pickText(key: TypingLevel) {
    const { texts } = TYPING_LEVELS.find((l) => l.key === key)!;
    setText(texts[(texts.indexOf(text) + 1) % texts.length]);
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <h1 className="font-heading text-[clamp(1.75rem,3vw,3rem)] font-bold">Tez yoz</h1>
      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-center gap-3 rounded-3xl bg-white/10 p-6 text-center">
          <p className="text-lg text-white/80">
            Oching:{' '}
            <strong className="text-white">{frontend.replace(/^https?:\/\//, '')}/typing</strong>
          </p>
          <p className="rounded-2xl bg-white px-6 py-2 font-heading text-[clamp(3rem,5vw,5rem)] font-bold leading-none text-[#141B3D] tabular-nums">
            {pin.slice(0, 3)} {pin.slice(3)}
          </p>
          <div className="rounded-2xl bg-white p-4">
            <QRCodeSVG
              value={`${frontend}/typing?pin=${pin}`}
              size={220}
              className="size-[clamp(10rem,15vw,15rem)]"
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-20 text-white/70">Matn</span>
            {TYPING_LEVELS.map((l) => (
              <button
                key={l.key}
                type="button"
                aria-pressed={l.key === level}
                className={chip(l.key === level)}
                onClick={() => pickText(l.key)}
              >
                {l.label}
              </button>
            ))}
            {level && (
              <button
                type="button"
                className={cn(chip(false), 'flex items-center gap-2')}
                onClick={() => pickText(level)}
              >
                <Shuffle className="size-5" /> Boshqa matn
              </button>
            )}
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={TYPING_LIMITS.textMax}
            aria-label="Poyga matni"
            placeholder="O'z matningizni yozing…"
            className="min-h-40 w-full flex-1 resize-none rounded-2xl bg-white p-5 text-2xl leading-relaxed text-[#141B3D] outline-none focus-visible:ring-4 focus-visible:ring-[#FFC62E]"
          />
          <p className={cn('text-base', textOk ? 'text-white/65' : 'font-semibold text-[#FF8592]')}>
            {length} / {TYPING_LIMITS.textMax} belgi
            {length < TYPING_LIMITS.textMin && ` — kamida ${TYPING_LIMITS.textMin} ta bo'lsin`}.
            Matnni o&apos;zingiz tahrirlashingiz mumkin.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-20 text-white/70">Vaqt</span>
            {TYPING_DURATIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                aria-pressed={sec === duration}
                className={chip(sec === duration)}
                onClick={() => setDuration(sec)}
              >
                {sec / 60} daqiqa
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5">
        <p className="flex items-center gap-3 text-[clamp(1.5rem,2.2vw,2.25rem)] font-bold">
          <Users className="size-[1.1em]" />
          <span className="tabular-nums">{players.length}</span> ishtirokchi
        </p>
        <button
          type="button"
          className={boardButton('success', 'min-h-20 px-12 text-[clamp(1.5rem,2.2vw,2.25rem)]')}
          disabled={busy || !textOk || players.length === 0}
          onClick={onStart}
        >
          {busy ? <Loader2 className="size-8 animate-spin" /> : <Play className="size-8" />}{' '}
          Boshlash
        </button>
      </div>

      {players.length === 0 ? (
        <p className="text-center text-2xl text-white/60">
          O&apos;quvchilar qo&apos;shilishini kuting…
        </p>
      ) : (
        <ul className="flex flex-wrap justify-center gap-3" aria-label="Qo'shilgan ishtirokchilar">
          {players.map((player) => (
            <li
              key={player.id}
              className={cn(
                'live-pop-in flex min-h-16 items-center gap-3 rounded-2xl bg-white/15 py-2 pl-3 pr-2 text-2xl font-bold',
                !player.connected && 'text-white/40'
              )}
            >
              <PlayerAvatar avatar={player.avatar} className="size-12" />
              {player.name}
              {!player.connected && <WifiOff className="size-5" aria-label="Ulanish uzilgan" />}
              <button
                type="button"
                aria-label={`${player.name} — chiqarish`}
                className="flex size-12 items-center justify-center rounded-xl text-white/60 hover:bg-white/15"
                onClick={() => onKick(player)}
              >
                <X className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- Poyga yo'laklari ----------

const RANK_COLORS = ['bg-[#FFC62E]', 'bg-[#C9D1DE]', 'bg-[#D9844A]'];

// DOM tartibi o'zgarmaydi (id bo'yicha), o'rni esa translate bilan siljiydi —
// o'quvchi boshqasini quvib o'tganda yo'lak silliq ko'chadi
function Lanes({ standings }: { standings: TypingStanding[] }) {
  const n = standings.length;
  const wide = window.innerWidth >= 1024;
  const cols = wide && n > 8 ? 2 : 1;
  const rows = Math.ceil(n / cols);
  const rowHeight = n <= 5 ? 104 : n <= 16 ? 84 : 72;
  const ordered = [...standings].sort((a, b) => (a.id < b.id ? -1 : 1));

  return (
    <ol className="relative" style={{ height: rows * rowHeight }}>
      {ordered.map((s) => {
        const index = s.rank - 1;
        const done = s.finishedMs != null;
        return (
          <li
            key={s.id}
            className="absolute left-0 top-0 px-2 transition-transform duration-500 ease-out motion-reduce:transition-none"
            style={{
              width: `${100 / cols}%`,
              height: rowHeight,
              transform: `translate(${Math.floor(index / rows) * 100}%, ${(index % rows) * rowHeight}px)`,
            }}
          >
            <div
              className={cn(
                'flex h-[calc(100%-10px)] items-center gap-3 rounded-2xl px-4',
                done ? 'bg-[#26890C]/45' : 'bg-white/10',
                !s.connected && 'opacity-45'
              )}
            >
              <span className="w-9 shrink-0 text-center font-heading text-2xl font-bold tabular-nums">
                {s.rank <= 3 && s.progress > 0 ? (
                  <RankMedal rank={s.rank} className="size-9" />
                ) : (
                  s.rank
                )}
              </span>
              <PlayerAvatar avatar={s.avatar} className="size-11" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-xl font-bold">{s.name}</span>
                  <span className="shrink-0 text-base tabular-nums text-white/85">
                    {s.finishedMs != null && (
                      <strong className="text-white">{formatSeconds(s.finishedMs)} · </strong>
                    )}
                    <strong className="text-white">{s.cpm}</strong> belgi/daq · {s.accuracy}% aniq
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={s.name}
                  aria-valuenow={s.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-4 overflow-hidden rounded-full bg-black/30"
                >
                  <div
                    className={cn(
                      'h-full rounded-full transition-[width] duration-500 ease-out',
                      RANK_COLORS[index] ?? 'bg-[#4CC9F0]'
                    )}
                    style={{ width: `${s.percent}%` }}
                  />
                </div>
              </div>
              <span className="w-24 shrink-0 text-right font-heading text-2xl font-bold tabular-nums">
                {s.percent}%
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ---------- Sahifa ----------

export default function TypingBoardPage() {
  const [pin, setPin] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  // Standart tarifda oylik bepul limit tugagan (host:open → PREMIUM_REQUIRED)
  const [premiumMessage, setPremiumMessage] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const [view, setView] = useState<'setup' | 'running' | 'finished'>('setup');
  const [players, setPlayers] = useState<TypingPlayer[]>([]);
  const [race, setRace] = useState<(TypingRaceInfo & { offset: number }) | null>(null);
  const [standings, setStandings] = useState<TypingStanding[]>([]);
  const [text, setText] = useState(TYPING_LEVELS[0].texts[0]);
  const [duration, setDuration] = useState<number>(120);
  const [busy, setBusy] = useState(false);
  const confettiRef = useRef<ConfettiHandle>(null);

  const showRace = (info: TypingRaceInfo, list: TypingStanding[]) => {
    setRace({ ...info, offset: info.serverNow - Date.now() });
    setStandings(list);
  };

  const onConnect = async (call: LiveCall) => {
    const res = await call<{ game?: TypingHostSnapshot }>('host:open');
    if (!res.ok || !res.game) {
      if (res.code === 'UNAUTHORIZED') setFatal(liveErrorMessage(res.code));
      else if (res.code === 'PREMIUM_REQUIRED') setPremiumMessage(res.message ?? '');
      else toast.error(liveErrorMessage(res.code, res.message));
      return;
    }
    const { game } = res;
    queryClient.invalidateQueries({ queryKey: TOOL_USAGE_KEY });
    setPin(game.pin);
    setPlayers(game.players);
    if (game.race) showRace(game.race, game.standings);
    if (game.status === 'running') setView('running');
    // Uzilish paytida poyga tugagan bo'lsa — natija; aks holda joriy ko'rinish qoladi
    else if (game.status === 'finished') setView((v) => (v === 'running' ? 'finished' : v));
    else setView('setup');
  };

  const { call, status: connection } = useLiveSocket({
    url: TYPING_SOCKET_URL,
    onConnect,
    handlers: {
      'lobby:players': (d: { players: TypingPlayer[] }) => setPlayers(d.players),
      'race:start': (d: { race: TypingRaceInfo; standings: TypingStanding[] }) => {
        showRace(d.race, d.standings);
        setView('running');
      },
      'race:progress': (d: { standings: TypingStanding[] }) => setStandings(d.standings),
      'race:end': (d: { standings: TypingStanding[] }) => {
        setStandings(d.standings);
        setView('finished');
        if (d.standings[0]?.progress) {
          window.setTimeout(() => confettiRef.current?.celebrate(), 300);
        }
      },
    },
  });

  const running = view === 'running';
  const beforeStart = useCountdown(running ? race?.startsAt : null, race?.offset ?? 0) ?? 0;
  const remaining = useCountdown(running ? race?.endsAt : null, race?.offset ?? 0) ?? 0;

  async function hostCall(event: string, payload?: Record<string, unknown>) {
    setBusy(true);
    const res = await call(event, payload);
    setBusy(false);
    if (res.ok) return;
    toast.error(liveErrorMessage(res.code, res.message));
    // Xona serverda o'chgan (uzoq turib qolgan yoki server qayta ishga tushgan) — yangisini ochamiz
    if (res.code === 'NOT_HOST') await onConnect(call);
  }

  return (
    <BoardLayout
      exitHref={HUB_HREF}
      onExit={() => !running || window.confirm('Poyga davom etmoqda. Doskadan chiqasizmi?')}
      controls={
        running && (
          <button
            type="button"
            className={boardButton('secondary', 'min-h-14 px-4 text-lg sm:min-h-16 sm:px-5')}
            disabled={busy}
            onClick={() => hostCall('host:stop')}
          >
            <Flag className="size-6" /> Yakunlash
          </button>
        )
      }
    >
      {connection === 'reconnecting' && (
        <div
          role="status"
          className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-[#B07800] px-4 py-3 font-bold"
        >
          <Loader2 className="size-6 animate-spin" /> Qayta ulanmoqda…
        </div>
      )}
      <Confetti ref={confettiRef} />

      {premiumMessage !== null ? (
        <BoardPremiumRequired message={premiumMessage} backHref={HUB_HREF} />
      ) : fatal ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <AlertTriangle className="size-20 text-[#FFC62E]" />
          <p className="text-3xl font-bold">{fatal}</p>
        </div>
      ) : !pin ? (
        <div className="flex flex-1 items-center justify-center gap-4 text-3xl">
          <Loader2 className="size-10 animate-spin" /> Ulanmoqda…
        </div>
      ) : view === 'setup' ? (
        <Setup
          pin={pin}
          players={players}
          text={text}
          setText={setText}
          duration={duration}
          setDuration={setDuration}
          busy={busy}
          onStart={() => hostCall('host:start', { text, durationSec: duration })}
          onKick={(p) => hostCall('host:kick', { playerId: p.id })}
        />
      ) : running && beforeStart > 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <p className="text-4xl font-bold">Tayyorlaning!</p>
          <p
            key={Math.ceil(beforeStart / 1000)}
            role="timer"
            className="live-pop-in font-heading text-[clamp(8rem,28vw,20rem)] font-bold leading-none text-[#FFC62E]"
          >
            {Math.ceil(beforeStart / 1000)}
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-heading text-[clamp(1.75rem,3vw,3rem)] font-bold">
              {running ? 'Kim tezroq?' : 'Natijalar'}
            </h1>
            {running ? (
              <span
                role="timer"
                className={cn(
                  'rounded-full px-6 py-2 font-heading text-[clamp(1.75rem,3vw,3rem)] font-bold tabular-nums',
                  remaining <= 10_000 ? 'bg-[#D01937]' : 'bg-white/15'
                )}
              >
                {formatClock(remaining)}
              </span>
            ) : (
              <button
                type="button"
                className={boardButton('success')}
                onClick={() => setView('setup')}
              >
                <RotateCcw className="size-6" /> Yana poyga
              </button>
            )}
          </div>
          <Lanes standings={standings} />
        </div>
      )}
    </BoardLayout>
  );
}
