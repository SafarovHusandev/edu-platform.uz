'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { logAttemptViolation } from '@/hooks/use-quizzes';
import type { AttemptViolationKind } from '@/types';

// Brauzer Alt+Tab, Ctrl+T, Win kabi tizim tugmalarini bloklashga ruxsat bermaydi —
// shuning uchun o'quvchi test oynasidan chiqqani ANIQLANADI: boshqa tab/ilova
// (visibilitychange), boshqa oyna (blur), to'liq ekrandan chiqish (fullscreenchange).
// Har bir chiqish — bitta qoidabuzarlik: backendga yoziladi, o'quvchiga ogohlantirish
// ko'rsatiladi, limitga yetganda test avtomatik yakunlanadi.

// Bundan qisqa chiqishlar hisobga olinmaydi (brauzerning o'zidagi tasodifiy fokus
// almashishlari uchun)
const MIN_LEAVE_MS = 500;
// To'liq ekrandan chiqish shu vaqt ichida tab/oyna almashishi bilan birga kelsa
// (masalan to'liq ekranda Ctrl+T) — ikki marta emas, bitta qoidabuzarlik sanaladi
const FULLSCREEN_MERGE_MS = 1500;
// Skrinshot tugmasidan keyin savollar shuncha vaqt xira turadi
const SCREENSHOT_GUARD_MS = 1500;

export interface ProctoringWarning {
  kind: AttemptViolationKind;
  count: number;
  durationMs: number | null;
}

interface Options {
  attemptId: string | null;
  enabled: boolean;
  // 0 — avtomatik yakunlanmaydi
  maxViolations: number;
  // Sahifa yangilanganda serverdagi son bilan davom etish uchun
  initialCount: number;
  // Test yuborilayotgan paytda yangi qoidabuzarlik sanalmaydi
  paused?: boolean;
  onLimitReached: () => void;
}

function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

export function isFullscreenSupported() {
  return (
    typeof document !== 'undefined' &&
    document.fullscreenEnabled === true &&
    typeof document.documentElement.requestFullscreen === 'function'
  );
}

// "Testni boshlash" bosilgan paytda (foydalanuvchi harakati ichida) chaqiriladi —
// brauzer to'liq ekranga faqat shunday ruxsat beradi
export function requestQuizFullscreen() {
  if (!isFullscreenSupported() || document.fullscreenElement) return;
  document.documentElement.requestFullscreen().catch(() => {
    // rad etildi — test baribir davom etadi, ustida "To'liq ekranga o'tish" chiqadi
  });
}

export function exitQuizFullscreen() {
  if (typeof document !== 'undefined' && document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

export function useQuizProctoring({
  attemptId,
  enabled,
  maxViolations,
  initialCount,
  paused = false,
  onLimitReached,
}: Options) {
  const active = enabled && !!attemptId;

  const [count, setCount] = useState(initialCount);
  const [countFor, setCountFor] = useState(attemptId);
  if (countFor !== attemptId) {
    setCountFor(attemptId);
    setCount(initialCount);
  }

  const [warning, setWarning] = useState<ProctoringWarning | null>(null);
  // Oyna hozir fokusda emas (boshqa oyna, skrinshot vositasi, yonma-yon ochilgan
  // ChatGPT) — savollar darhol xiralashtiriladi, qisqa chiqishlar ham
  const [isAway, setIsAway] = useState(false);
  // PrintScreen / Win+Shift+S / Cmd+Shift+3-5 bosilganda savollar vaqtincha yashiriladi
  const [screenshotGuard, setScreenshotGuard] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && !!document.fullscreenElement
  );
  const [fullscreenSupported] = useState(isFullscreenSupported);

  const countRef = useRef(initialCount);
  const pausedRef = useRef(paused);
  const limitFiredRef = useRef(false);
  const onLimitRef = useRef(onLimitReached);
  useEffect(() => {
    pausedRef.current = paused;
    onLimitRef.current = onLimitReached;
  });
  useEffect(() => {
    countRef.current = initialCount;
    limitFiredRef.current = false;
    // faqat yangi urinish boshlanganda qayta o'rnatiladi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId]);

  const record = useCallback(
    (kind: AttemptViolationKind, durationMs: number | null) => {
      if (!attemptId || pausedRef.current || limitFiredRef.current) return;
      const next = countRef.current + 1;
      countRef.current = next;
      setCount(next);
      void logAttemptViolation(attemptId, { kind, durationMs });

      if (maxViolations > 0 && next >= maxViolations) {
        limitFiredRef.current = true;
        setWarning(null);
        onLimitRef.current();
        return;
      }
      setWarning({ kind, count: next, durationMs });
    },
    [attemptId, maxViolations]
  );

  useEffect(() => {
    if (!active) return;

    let leftAt: number | null = null;
    let leftKind: AttemptViolationKind = 'window_blur';
    let lastLeaveEndedAt = 0;
    let fullscreenTimer: ReturnType<typeof setTimeout> | null = null;
    let guardTimer: ReturnType<typeof setTimeout> | null = null;
    // Win / Cmd yoki Shift bosib turilibdi — Win+Shift+S (yoki Cmd+Shift+3/4/5)
    // kombinatsiyasi boshlanishi mumkin. Tugmalar qaysi tartibda bosilsa ham
    // birinchisidayoq yashiramiz: S bosilgan zahoti Windows ekranni "muzlatib" oladi
    const heldKeys = new Set<'meta' | 'shift'>();

    const showGuard = () => {
      if (guardTimer) clearTimeout(guardTimer);
      guardTimer = null;
      setScreenshotGuard(true);
    };
    const hideGuardLater = () => {
      if (guardTimer) clearTimeout(guardTimer);
      guardTimer = setTimeout(() => {
        guardTimer = null;
        if (heldKeys.size === 0) setScreenshotGuard(false);
      }, SCREENSHOT_GUARD_MS);
    };
    // Windows'da PrintScreen tasvirni buferga yozadi — uni bo'sh matn bilan almashtiramiz
    const wipeClipboard = () => {
      navigator.clipboard?.writeText('').catch(() => {});
    };

    const cancelFullscreenTimer = () => {
      if (fullscreenTimer) clearTimeout(fullscreenTimer);
      fullscreenTimer = null;
    };

    const startLeave = (kind: AttemptViolationKind) => {
      // to'liq ekrandan chiqish shu chiqishning bir qismi — alohida sanalmaydi
      cancelFullscreenTimer();
      setIsAway(true);
      if (leftAt === null) {
        leftAt = Date.now();
        leftKind = kind;
      } else if (kind === 'tab_hidden') {
        // Avval blur, keyin hidden keladi — aniqrog'ini saqlaymiz
        leftKind = kind;
      }
    };

    const endLeave = () => {
      if (leftAt === null) return;
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return;
      setIsAway(false);
      const durationMs = Date.now() - leftAt;
      const kind = leftKind;
      leftAt = null;
      lastLeaveEndedAt = Date.now();
      if (durationMs >= MIN_LEAVE_MS) record(kind, durationMs);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') startLeave('tab_hidden');
      else endLeave();
    };
    const onBlur = () => startLeave('window_blur');
    const onFocus = () => {
      // Skrinshot vositasi fokusni olib qo'yganda keyup kelmay qoladi — tozalaymiz
      if (heldKeys.size > 0) {
        heldKeys.clear();
        hideGuardLater();
      }
      endLeave();
    };

    const onFullscreenChange = () => {
      const inFullscreen = !!document.fullscreenElement;
      setIsFullscreen(inFullscreen);
      if (inFullscreen) {
        cancelFullscreenTimer();
        return;
      }
      if (leftAt !== null || Date.now() - lastLeaveEndedAt < FULLSCREEN_MERGE_MS) return;
      // Ba'zan fullscreenchange tab almashishidan oldin keladi — biroz kutamiz
      cancelFullscreenTimer();
      fullscreenTimer = setTimeout(() => {
        fullscreenTimer = null;
        if (leftAt === null && !document.fullscreenElement) record('fullscreen_exit', null);
      }, FULLSCREEN_MERGE_MS);
    };

    // Nusxalash, chop etish, sahifa kodini ko'rish va dasturchi vositalarini ochish
    // tugmalarini to'samiz (Ctrl+T / Alt+Tab'ni esa brauzer bloklashga qo'ymaydi)
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const mod = event.ctrlKey || event.metaKey;
      if (key === 'printscreen') {
        event.preventDefault();
        showGuard();
        wipeClipboard();
        hideGuardLater();
        return;
      }
      // Win+Shift+S, Win+PrtSc (Windows) va Cmd+Shift+3/4/5 (macOS)
      if (key === 'meta' || key === 'os' || event.metaKey) {
        heldKeys.add('meta');
        showGuard();
      }
      // Javob yozish maydonida Shift katta harf uchun kerak — u yerda hisobga olmaymiz
      if (key === 'shift' && !isEditable(event.target)) {
        heldKeys.add('shift');
        showGuard();
      }
      const blocked =
        key === 'f12' ||
        (mod && ['c', 'x', 'p', 's', 'u'].includes(key)) ||
        (mod && event.shiftKey && ['i', 'j', 'c'].includes(key));
      if (blocked) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      // Windows'da PrintScreen uchun ko'pincha faqat keyup keladi
      if (key === 'printscreen') {
        showGuard();
        wipeClipboard();
        hideGuardLater();
      } else if (key === 'meta' || key === 'os' || key === 'shift') {
        heldKeys.delete(key === 'shift' ? 'shift' : 'meta');
        if (heldKeys.size === 0) hideGuardLater();
      }
    };
    const preventDefault = (event: Event) => event.preventDefault();

    // Effekt sahifa allaqachon fokussiz holatda ulansa (masalan, boshqa oynada qoldi)
    if (document.visibilityState === 'hidden') startLeave('tab_hidden');
    else if (!document.hasFocus()) startLeave('window_blur');

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('copy', preventDefault);
    document.addEventListener('cut', preventDefault);
    document.addEventListener('contextmenu', preventDefault);

    return () => {
      cancelFullscreenTimer();
      if (guardTimer) clearTimeout(guardTimer);
      setIsAway(false);
      setScreenshotGuard(false);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('copy', preventDefault);
      document.removeEventListener('cut', preventDefault);
      document.removeEventListener('contextmenu', preventDefault);
    };
  }, [active, record]);

  // Test tugagach (yoki nazorat o'chirilsa) to'liq ekrandan chiqamiz
  useEffect(() => {
    if (!active) return;
    return () => exitQuizFullscreen();
  }, [active]);

  const enterFullscreen = useCallback(() => {
    if (!isFullscreenSupported()) return;
    document.documentElement
      .requestFullscreen()
      .then(() => setIsFullscreen(true))
      .catch(() => {});
  }, []);

  return {
    violationCount: active ? count : 0,
    warning: active ? warning : null,
    dismissWarning: () => setWarning(null),
    isAway: active && isAway,
    // Savollarni xiralashtirish kerak: oyna fokusda emas yoki skrinshot tugmasi bosildi
    isHidden: active && (isAway || screenshotGuard),
    // To'liq ekran talab qilinadi, lekin hozir unda emas — savollar yopiladi
    needsFullscreen: active && fullscreenSupported && !isFullscreen,
    enterFullscreen,
  };
}

export const VIOLATION_KIND_LABELS: Record<AttemptViolationKind, string> = {
  tab_hidden: "Boshqa tab yoki ilovaga o'tdi",
  window_blur: "Boshqa oynaga o'tdi",
  fullscreen_exit: "To'liq ekrandan chiqdi",
};
