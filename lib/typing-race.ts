import { ASSET_URL } from '@/lib/config';

export const TYPING_SOCKET_URL = `${ASSET_URL}/typing-race`;

export const TYPING_LIMITS = { textMin: 20, textMax: 1000, nameMax: 24 } as const;

export const TYPING_DURATIONS = [60, 120, 180, 300] as const;

export interface TypingPlayer {
  id: string;
  name: string;
  avatar?: string | null;
  connected: boolean;
}

export interface TypingStanding extends TypingPlayer {
  rank: number;
  progress: number;
  percent: number;
  // To'g'ri yozilgan belgi/daqiqa
  cpm: number;
  accuracy: number;
  finishedMs: number | null;
}

export interface TypingRaceInfo {
  text: string;
  startsAt: number;
  endsAt: number;
  serverNow: number;
}

export interface TypingHostSnapshot {
  pin: string;
  status: 'lobby' | 'running' | 'finished';
  players: TypingPlayer[];
  race: TypingRaceInfo | null;
  standings: TypingStanding[];
}

export interface TypingPlayerSnapshot {
  status: 'lobby' | 'running' | 'finished';
  name: string;
  avatar?: string | null;
  race: TypingRaceInfo | null;
  progress: number;
  keystrokes: number;
  errors: number;
  finished: boolean;
  result: TypingStanding | null;
  totalPlayers: number;
}

// Telefon klaviaturalari o'/g' tutug'ini turlicha yozadi — solishtirishdan oldin bittaga keltiramiz.
// Backend: typingRace.manager.js dagi normalizeTyped bilan bir xil bo'lishi kerak.
export function normalizeTyped(raw: string) {
  return raw
    .normalize('NFC')
    .replace(/[‘’‛ʻʼ`´′]/g, "'")
    .replace(/[“”„«»]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/\s/g, ' ');
}

export function correctPrefix(text: string, typed: string) {
  const n = Math.min(text.length, typed.length);
  let i = 0;
  while (i < n && text[i] === typed[i]) i++;
  return i;
}

export function formatSeconds(ms: number) {
  return `${(ms / 1000).toFixed(1)} s`;
}

export function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

const keyName = (pin: string) => `typing:${pin}`;

export function readTypingKey(pin: string) {
  try {
    return sessionStorage.getItem(keyName(pin));
  } catch {
    return null;
  }
}

export function writeTypingKey(pin: string, key: string) {
  try {
    sessionStorage.setItem(keyName(pin), key);
  } catch {
    // sessionStorage yopiq — sahifa yangilansa qaytadan ism kiritiladi
  }
}

export function clearTypingKey(pin: string) {
  try {
    sessionStorage.removeItem(keyName(pin));
  } catch {
    // e'tiborsiz
  }
}

export type TypingLevel = 'easy' | 'medium' | 'hard';

export const TYPING_LEVELS: { key: TypingLevel; label: string; texts: string[] }[] = [
  {
    key: 'easy',
    label: 'Oson',
    texts: [
      'bugun havo juda ochiq va iliq. bolalar hovlida koptok tepib quvnoq kulishdi.',
      'mening uyim katta daryo yonida. har kuni ertalab qushlar sayraydi.',
      "kitob eng yaxshi sovg'a. men har oqshom yangi ertak o'qiyman.",
      'biz maktabga erta keldik. ustoz bizga yangi mavzuni tushuntirdi.',
      "bahor kelsa daraxtlar gullaydi. dalalar yam-yashil bo'ladi.",
    ],
  },
  {
    key: 'medium',
    label: "O'rta",
    texts: [
      "Samarqand dunyodagi eng qadimgi shaharlardan biridir. Registon maydonini ko'rish uchun har yili minglab sayyohlar keladi.",
      "Suv hayot manbai hisoblanadi. Har bir tomchini asrash kelajak avlod oldidagi burchimizdir, shuning uchun jo'mrakni ochiq qoldirmang.",
      "Do'stlik insonga kuch beradi. Haqiqiy do'st qiyin kunda yoningda turadi, xatoingni aytadi va yutug'ingdan chin dildan quvonadi.",
      "Al-Xorazmiy algebra faniga asos solgan buyuk olimdir. Algoritm so'zi ham aynan uning nomidan kelib chiqqan.",
      "Sport bilan shug'ullangan inson sog'lom va tetik bo'ladi. Har kuni ertalab badantarbiya qilishni odat qiling.",
    ],
  },
  {
    key: 'hard',
    label: 'Qiyin',
    texts: [
      "Ulug'bek o'z rasadxonasida 1018 ta yulduzning joylashuvini aniqlagan. U yil uzunligini 365 kun, 6 soat, 10 daqiqa va 8 soniya deb hisoblagan!",
      "Yorug'lik tezligi sekundiga taxminan 300 000 km ga teng: Quyosh nuri Yerga 8 daqiqa-yu 20 soniyada yetib keladi. Tasavvur qilyapsizmi, bu qanchalik tez?",
      "\"Bilim - eng katta boylik\", - deydi xalqimiz. Darhaqiqat, oltinni o'g'irlash mumkin, lekin o'rganilgan hunar va ilmni hech kim tortib ololmaydi; u sarflagan sari ko'payadi.",
      "O'zbekiston Respublikasi 1991-yil 31-avgustda mustaqil deb e'lon qilindi. Mamlakat 12 ta viloyat, Qoraqalpog'iston Respublikasi va Toshkent shahridan iborat.",
    ],
  },
];
