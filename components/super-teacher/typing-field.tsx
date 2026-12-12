'use client';

import { useEffect, useRef, useState } from 'react';
import type { LiveCall } from '@/hooks/use-live-socket';
import { correctPrefix, normalizeTyped, type TypingRaceInfo } from '@/lib/typing-race';
import { cn } from '@/lib/utils';

const SEND_EVERY_MS = 450;
const RETRY_MS = 1000;
// Bu kodlarda qayta yuborishdan foyda yo'q
const FINAL_CODES = new Set(['RACE_CLOSED', 'PLAYER_NOT_FOUND']);

export interface TypingInitial {
  progress: number;
  keystrokes: number;
  errors: number;
}

// Matn + yozish maydoni. Har bir poyga uchun alohida `key` (startsAt) bilan chiziladi.
export function TypingField({
  race,
  initial,
  open,
  call,
  onFinished,
}: {
  race: TypingRaceInfo;
  initial: TypingInitial;
  // false — sanoq ketmoqda, yozilgani hisobga olinmaydi
  open: boolean;
  call: LiveCall;
  onFinished: () => void;
}) {
  const { text, startsAt } = race;
  const [value, setValue] = useState(() => text.slice(0, initial.progress));
  const latest = useRef({
    typed: text.slice(0, initial.progress),
    keystrokes: initial.keystrokes,
    errors: initial.errors,
  });
  const sender = useRef({ timer: 0, busy: false, dirty: false, stopped: false });
  const boxRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);
  const onFinishedRef = useRef(onFinished);

  useEffect(() => {
    onFinishedRef.current = onFinished;
  });

  useEffect(() => {
    const state = sender.current;
    state.stopped = false;
    return () => {
      state.stopped = true;
      window.clearTimeout(state.timer);
      state.timer = 0;
    };
  }, []);

  const typed = normalizeTyped(value);
  const ok = correctPrefix(text, typed);
  const wrongEnd = Math.max(ok, Math.min(typed.length, text.length));
  const hasError = typed.length > ok;

  // Joriy harf doim ko'rinib tursin (uzun matnda)
  useEffect(() => {
    const box = boxRef.current;
    const caret = caretRef.current;
    if (box && caret) box.scrollTop = caret.offsetTop - box.clientHeight / 3;
  }, [ok]);

  function schedule(delay: number) {
    const state = sender.current;
    state.dirty = true;
    if (state.timer || state.busy || state.stopped) return;
    state.timer = window.setTimeout(flush, delay);
  }

  async function flush() {
    const state = sender.current;
    state.timer = 0;
    state.dirty = false;
    state.busy = true;
    const res = await call<{ finished?: boolean }>('player:progress', {
      startsAt,
      ...latest.current,
    });
    state.busy = false;
    if (state.stopped) return;
    if (!res.ok) {
      if (!res.code || !FINAL_CODES.has(res.code)) schedule(RETRY_MS);
      return;
    }
    if (res.finished) {
      state.stopped = true;
      onFinishedRef.current();
      return;
    }
    const complete = correctPrefix(text, latest.current.typed) === text.length;
    // Matn to'liq, lekin server hali qabul qilmagan (tezlik chegarasi) — qayta so'raymiz
    if (complete) schedule(state.dirty ? 0 : RETRY_MS);
    else if (state.dirty) schedule(SEND_EVERY_MS);
  }

  function change(raw: string) {
    if (!open) return;
    const prev = latest.current;
    const next = normalizeTyped(raw);
    const nextOk = correctPrefix(text, next);
    const added = Math.max(0, next.length - prev.typed.length);
    const wrong = Math.min(added, next.length - nextOk);
    latest.current = {
      typed: next,
      keystrokes: prev.keystrokes + added,
      errors: prev.errors + wrong,
    };
    setValue(raw);
    if (nextOk === text.length) {
      window.clearTimeout(sender.current.timer);
      sender.current.timer = 0;
      schedule(0);
    } else {
      schedule(SEND_EVERY_MS);
    }
  }

  const block = (e: React.SyntheticEvent) => e.preventDefault();

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={boxRef}
        onCopy={block}
        className="relative max-h-[30svh] overflow-y-auto rounded-2xl bg-white/10 p-4 text-[clamp(1.25rem,1rem+1.2vw,2.25rem)] leading-relaxed font-medium select-none lg:max-h-[45svh] lg:p-6"
      >
        <span className="text-[#5BE08A]">{text.slice(0, ok)}</span>
        <span className="rounded bg-[#D01937] text-white">{text.slice(ok, wrongEnd)}</span>
        <span ref={caretRef} className="rounded bg-[#FFC62E] text-[#141B3D]">
          {text.slice(wrongEnd, wrongEnd + 1)}
        </span>
        <span className="text-white/80">{text.slice(wrongEnd + 1)}</span>
      </div>
      <textarea
        value={value}
        onChange={(e) => change(e.target.value)}
        onPaste={block}
        onDrop={block}
        autoFocus
        rows={3}
        maxLength={text.length + 20}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        data-gramm="false"
        aria-label="Matnni shu yerga yozing"
        aria-invalid={hasError}
        placeholder={open ? 'Shu yerga yozing…' : 'Tayyorlaning…'}
        className={cn(
          'w-full resize-none rounded-2xl border-4 bg-white p-4 text-[clamp(1.125rem,1rem+0.8vw,1.75rem)] font-medium text-[#141B3D] outline-none placeholder:text-[#141B3D]/35',
          hasError ? 'border-[#FF4D5E]' : 'border-transparent focus:border-[#FFC62E]'
        )}
      />
      <p role="status" className="min-h-6 font-semibold text-[#FF8592]">
        {hasError && "Xato bor — qizil joyni o'chirib, to'g'rilang"}
      </p>
    </div>
  );
}
