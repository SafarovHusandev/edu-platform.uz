'use client';

import { useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { useSnowStore } from '@/store/snow-store';

const WINTER_MONTHS = [11, 0, 1]; // dekabr, yanvar, fevral
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

// Diqqatni chalg'itmasin: test ishlash, jonli viktorina, doska va yozish mashqida qor yog'maydi
const QUIET_PAGES = [
  /^\/student\/(quizzes|psych-tests)\/[^/]+$/,
  /^\/teacher\/assigned-quizzes\/[^/]+$/,
  /^\/(live|typing)(\/|$)/,
  /^\/super-teacher\/(board|groups|random-picker|timer|typing)(\/|$)/,
];

function subscribeMotion(callback: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}

const canSnow = () =>
  WINTER_MONTHS.includes(new Date().getMonth()) && !window.matchMedia(REDUCED_MOTION).matches;

/** `available` — shu sahifada hozir qor yog'ishi mumkinmi, `enabled` — foydalanuvchi tanlovi */
export function useSnow() {
  const pathname = usePathname();
  const seasonal = useSyncExternalStore(subscribeMotion, canSnow, () => false);
  const enabled = useSnowStore((s) => s.enabled);
  const toggle = useSnowStore((s) => s.toggle);
  return {
    available: seasonal && !QUIET_PAGES.some((page) => page.test(pathname)),
    enabled,
    toggle,
  };
}
