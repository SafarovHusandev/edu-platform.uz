'use client';

import { Suspense, useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, Hourglass, Keyboard, Loader2, LogIn, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { Confetti, type ConfettiHandle } from '@/components/board-lesson/confetti';
import { useCountdown } from '@/components/live-quiz/board-views';
import {
  AvatarArt,
  DEFAULT_AVATAR,
  LIVE_AVATARS,
  PlayerAvatar,
  readSavedAvatar,
  saveAvatar,
} from '@/components/live-quiz/player-avatars';
import { TypingField, type TypingInitial } from '@/components/super-teacher/typing-field';
import { RankMedal } from '@/components/ui/rank-medal';
import { useLiveSocket, type LiveCall } from '@/hooks/use-live-socket';
import { useWakeLock } from '@/hooks/use-wake-lock';
import { liveErrorMessage } from '@/lib/live-quiz';
import {
  TYPING_LIMITS,
  TYPING_SOCKET_URL,
  clearTypingKey,
  formatClock,
  formatSeconds,
  readTypingKey,
  writeTypingKey,
  type TypingPlayerSnapshot,
  type TypingRaceInfo,
  type TypingStanding,
} from '@/lib/typing-race';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';

type Screen = 'pin' | 'connecting' | 'name' | 'lobby' | 'race' | 'done' | 'result' | 'kicked';

const EMPTY: TypingInitial = { progress: 0, keystrokes: 0, errors: 0 };

const bigButton =
  'flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-white px-6 text-lg font-bold text-[#141B3D] transition-transform active:scale-[0.98] disabled:opacity-50';

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 px-5 py-10 text-center">
      {children}
    </div>
  );
}

function TypingPlayer() {
  const initialPin = (useSearchParams().get('pin') ?? '').replace(/\D/g, '').slice(0, 6);
  const userName = useAuthStore((s) => s.user?.name);

  const [pinInput, setPinInput] = useState(initialPin);
  // QR orqali kelganda darhol ulanadi
  const [pin, setPin] = useState<string | null>(initialPin.length === 6 ? initialPin : null);
  const [screen, setScreen] = useState<Screen>(initialPin.length === 6 ? 'connecting' : 'pin');
  const [pinError, setPinError] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [avatar, setAvatar] = useState(DEFAULT_AVATAR);
  const [joining, setJoining] = useState(false);
  const [me, setMe] = useState<{ name: string; avatar?: string | null } | null>(null);
  const [race, setRace] = useState<(TypingRaceInfo & { offset: number }) | null>(null);
  const [initial, setInitial] = useState<TypingInitial>(EMPTY);
  const [result, setResult] = useState<{ entry: TypingStanding; total: number } | null>(null);
  const confettiRef = useRef<ConfettiHandle>(null);

  useWakeLock(screen !== 'pin');

  const backToPin = useCallback((error?: string) => {
    setPin(null);
    setScreen('pin');
    setPinError(error ?? null);
  }, []);

  const showRace = useCallback((info: TypingRaceInfo, start: TypingInitial) => {
    setRace({ ...info, offset: info.serverNow - Date.now() });
    setInitial(start);
    setResult(null);
    setScreen('race');
  }, []);

  const applySnapshot = useCallback(
    (snap: TypingPlayerSnapshot) => {
      setMe({ name: snap.name, avatar: snap.avatar });
      if (snap.race && !snap.finished) showRace(snap.race, snap);
      else if (snap.race) {
        setRace({ ...snap.race, offset: snap.race.serverNow - Date.now() });
        setScreen('done');
      } else if (snap.result) {
        setResult({ entry: snap.result, total: snap.totalPlayers });
        setScreen('result');
      } else setScreen('lobby');
    },
    [showRace]
  );

  // Har bir ulanishda (qayta ulanishda ham): kalit bo'lsa o'yinga qaytadi, bo'lmasa ism so'raydi
  const onConnect = async (call: LiveCall) => {
    if (!pin) return;
    const playerKey = readTypingKey(pin);
    if (playerKey) {
      const res = await call<{ game?: TypingPlayerSnapshot }>('player:rejoin', { pin, playerKey });
      if (res.ok && res.game) return applySnapshot(res.game);
      if (res.code === 'PLAYER_NOT_FOUND' || res.code === 'GAME_NOT_FOUND') clearTypingKey(pin);
      else {
        toast.error(liveErrorMessage(res.code, res.message));
        return;
      }
    }
    const res = await call('player:check', { pin });
    if (!res.ok) return backToPin(liveErrorMessage(res.code, res.message));
    setNameInput((v) => v || (userName ?? '').slice(0, TYPING_LIMITS.nameMax));
    setAvatar(readSavedAvatar());
    setScreen('name');
  };

  const { call, status: connection } = useLiveSocket({
    url: TYPING_SOCKET_URL,
    enabled: !!pin && screen !== 'pin' && screen !== 'kicked',
    onConnect,
    handlers: {
      'race:start': (d: { race: TypingRaceInfo }) => showRace(d.race, EMPTY),
      'race:end': (d: { result: TypingStanding; totalPlayers: number }) => {
        setResult({ entry: d.result, total: d.totalPlayers });
        setScreen('result');
        if (d.result.rank <= 3 && d.result.progress > 0) {
          window.setTimeout(() => confettiRef.current?.celebrate(), 300);
        }
      },
      'player:kicked': () => {
        if (pin) clearTypingKey(pin);
        setScreen('kicked');
      },
      'game:closed': () => {
        if (pin) clearTypingKey(pin);
        backToPin("O'yin yopildi");
      },
    },
  });

  const beforeStart =
    useCountdown(screen === 'race' ? race?.startsAt : null, race?.offset ?? 0) ?? 0;
  const remaining =
    useCountdown(screen === 'race' || screen === 'done' ? race?.endsAt : null, race?.offset ?? 0) ??
    0;

  function submitPin(e: React.FormEvent) {
    e.preventDefault();
    setPinError(null);
    setPin(pinInput);
    setScreen('connecting');
  }

  async function submitName(e: React.FormEvent) {
    e.preventDefault();
    const name = nameInput.trim();
    if (!pin || !name) return setNameError('Ism kiriting');
    setJoining(true);
    const res = await call<{ playerKey?: string; game?: TypingPlayerSnapshot }>('player:join', {
      pin,
      name,
      avatar,
    });
    setJoining(false);
    if (res.ok && res.playerKey && res.game) {
      writeTypingKey(pin, res.playerKey);
      saveAvatar(avatar);
      applySnapshot(res.game);
    } else if (res.code === 'GAME_NOT_FOUND') backToPin(liveErrorMessage(res.code));
    else setNameError(liveErrorMessage(res.code, res.message));
  }

  let content: React.ReactNode;

  if (screen === 'pin') {
    content = (
      <Centered>
        <Keyboard className="size-14 text-[#FFC62E]" />
        <h1 className="font-heading text-3xl font-bold">Tez yoz</h1>
        <form onSubmit={submitPin} className="flex w-full max-w-sm flex-col gap-3">
          <label htmlFor="typing-pin" className="text-lg text-white/75">
            Doskadagi PIN kodni kiriting
          </label>
          <input
            id="typing-pin"
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
              setPinError(null);
            }}
            inputMode="numeric"
            autoComplete="off"
            placeholder="000000"
            aria-invalid={!!pinError}
            className="h-20 w-full rounded-2xl border-4 border-transparent bg-white text-center font-heading text-5xl font-bold tracking-[0.25em] text-[#141B3D] outline-none placeholder:text-[#141B3D]/20 focus:border-[#FFC62E] aria-invalid:border-[#FF4D5E]"
          />
          {pinError && (
            <p role="alert" className="text-lg font-semibold text-[#FF8592]">
              {pinError}
            </p>
          )}
          <button type="submit" className={bigButton} disabled={pinInput.length !== 6}>
            <LogIn className="size-6" /> Kirish
          </button>
        </form>
        <Link
          href="/live"
          className="text-base font-semibold text-white/60 underline-offset-4 transition-colors hover:text-white hover:underline"
        >
          Jonli viktorinaga kirish &rarr;
        </Link>
      </Centered>
    );
  } else if (screen === 'name') {
    content = (
      <Centered>
        <h1 className="font-heading text-3xl font-bold">Ismingiz</h1>
        <form onSubmit={submitName} className="flex w-full max-w-sm flex-col gap-3">
          <input
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value);
              setNameError(null);
            }}
            maxLength={TYPING_LIMITS.nameMax}
            autoComplete="nickname"
            autoFocus
            placeholder="Ism Familiya"
            aria-label="Ismingiz"
            aria-invalid={!!nameError}
            className="h-16 w-full rounded-2xl border-4 border-transparent bg-white px-5 text-center text-2xl font-bold text-[#141B3D] outline-none placeholder:text-[#141B3D]/30 focus:border-[#FFC62E] aria-invalid:border-[#FF4D5E]"
          />
          {nameError && (
            <p role="alert" className="font-semibold text-[#FF8592]">
              {nameError}
            </p>
          )}
          <div
            className="grid max-h-[40vh] grid-cols-6 gap-2 overflow-y-auto p-2 sm:grid-cols-8 md:-mx-16"
            role="radiogroup"
            aria-label="Ikonka"
          >
            {LIVE_AVATARS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="radio"
                aria-checked={item.key === avatar}
                aria-label={item.label}
                onClick={() => setAvatar(item.key)}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-2xl transition-transform active:scale-95',
                  item.bg,
                  item.key === avatar
                    ? 'scale-105 ring-4 ring-white'
                    : 'opacity-70 hover:opacity-100'
                )}
              >
                <AvatarArt avatarKey={item.key} className="size-[82%]" />
              </button>
            ))}
          </div>
          <button
            type="submit"
            className={bigButton}
            disabled={joining || connection !== 'connected'}
          >
            {joining ? <Loader2 className="size-6 animate-spin" /> : <Check className="size-6" />}
            Qo&apos;shilish
          </button>
        </form>
      </Centered>
    );
  } else if (screen === 'lobby') {
    content = (
      <Centered>
        <PlayerAvatar avatar={me?.avatar} className="size-24" />
        <h1 className="font-heading text-2xl font-bold">Siz qo&apos;shildingiz!</h1>
        <p className="rounded-2xl bg-white/10 px-6 py-3 text-2xl font-bold">{me?.name}</p>
        <p className="text-xl text-white/80">O&apos;qituvchi boshlashini kuting</p>
      </Centered>
    );
  } else if (screen === 'race' && race) {
    const open = beforeStart <= 0;
    content = (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-4 lg:py-8">
        <div className="flex items-center justify-between gap-3 text-xl font-bold">
          <span className="truncate">{me?.name}</span>
          <span
            role="timer"
            className={cn(
              'shrink-0 rounded-full px-4 py-1.5 tabular-nums',
              !open
                ? 'bg-[#FFC62E] text-[#141B3D]'
                : remaining <= 10_000
                  ? 'bg-[#D01937]'
                  : 'bg-white/15'
            )}
          >
            {open ? formatClock(remaining) : `Boshlanishiga ${Math.ceil(beforeStart / 1000)}`}
          </span>
        </div>
        <TypingField
          key={race.startsAt}
          race={race}
          initial={initial}
          open={open}
          call={call}
          onFinished={() => setScreen((s) => (s === 'race' ? 'done' : s))}
        />
      </div>
    );
  } else if (screen === 'done') {
    content = (
      <Centered>
        <Check className="size-24 rounded-full bg-[#26890C] p-4" strokeWidth={3} />
        <h1 className="font-heading text-3xl font-bold">Barakalla, yozib bo&apos;ldingiz!</h1>
        <p className="flex items-center gap-2 text-xl text-white/80">
          <Hourglass className="size-6" /> Boshqalar tugatishini kuting · {formatClock(remaining)}
        </p>
      </Centered>
    );
  } else if (screen === 'result' && result) {
    const { entry, total } = result;
    content = (
      <Centered>
        {entry.rank <= 3 && <RankMedal rank={entry.rank} className="size-28" />}
        <h1 className="font-heading text-4xl font-bold">{entry.rank}-o&apos;rin</h1>
        <p className="text-lg text-white/70">{total} ishtirokchidan</p>
        <dl className="grid w-full max-w-sm grid-cols-3 gap-3">
          {[
            ['Tezlik', `${entry.cpm}`, 'belgi/daq'],
            ['Aniqlik', `${entry.accuracy}%`, "to'g'ri"],
            entry.finishedMs != null
              ? ['Vaqt', formatSeconds(entry.finishedMs), 'tugatdi']
              : ['Yozildi', `${entry.percent}%`, 'matndan'],
          ].map(([label, value, hint]) => (
            <div key={label} className="rounded-2xl bg-white/10 p-3">
              <dt className="text-sm text-white/65">{label}</dt>
              <dd className="font-heading text-2xl font-bold tabular-nums">{value}</dd>
              <dd className="text-xs text-white/65">{hint}</dd>
            </div>
          ))}
        </dl>
        <p className="text-white/75">Keyingi poygani kuting</p>
      </Centered>
    );
  } else if (screen === 'kicked') {
    content = (
      <Centered>
        <UserX className="size-16" />
        <p className="text-2xl font-bold">Siz o&apos;yindan chiqarildingiz</p>
        <button type="button" className={cn(bigButton, 'max-w-sm')} onClick={() => backToPin()}>
          Qaytadan kirish
        </button>
      </Centered>
    );
  } else {
    content = (
      <Centered>
        <Loader2 className="size-12 animate-spin" />
        <p className="text-xl">Ulanmoqda…</p>
        <button
          type="button"
          className="min-h-14 px-4 text-white/70 underline"
          onClick={() => backToPin()}
        >
          Boshqa PIN
        </button>
      </Centered>
    );
  }

  return (
    <>
      {connection === 'reconnecting' && screen !== 'pin' && screen !== 'kicked' && (
        <div
          role="status"
          className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-[#B07800] px-4 py-2.5 font-bold"
        >
          <Loader2 className="size-5 animate-spin" /> Qayta ulanmoqda…
        </div>
      )}
      <main className="flex flex-1 flex-col">{content}</main>
      <Confetti ref={confettiRef} />
    </>
  );
}

export default function TypingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="size-10 animate-spin" />
        </div>
      }
    >
      <TypingPlayer />
    </Suspense>
  );
}
