// Backend barcha pul summalarini tiyinda saqlaydi/qaytaradi (1 so'm = 100 tiyin,
// Multicard bilan bir xil birlik). formatPrice shu qiymatlarni to'g'ridan-to'g'ri
// qabul qiladi va so'mga o'girib ko'rsatadi.
export function toTiyin(som: number) {
  return Math.round(som * 100);
}

export function fromTiyin(tiyin: number) {
  return tiyin / 100;
}

export function formatPrice(tiyinValue: number) {
  if (!tiyinValue) return 'Bepul';
  return `${formatNumber(fromTiyin(tiyinValue))} so'm`;
}

// Balans, daromad, tushum uchun: 0 — "0 so'm" (formatPrice narx uchun, 0 da "Bepul" beradi)
export function formatMoney(tiyinValue: number) {
  return `${formatNumber(fromTiyin(tiyinValue || 0))} so'm`;
}

// "1 000 000" (bo'sh joy — NBSP). Intl.NumberFormat('uz-UZ') ISHLATILMAYDI: Node (SSR)
// va brauzerdagi ICU ma'lumotlari farq qiladi ("1,000" vs "1 000") va hydration xatosi beradi.
export function formatNumber(value: number) {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 100) / 100;
  const [int, frac] = Math.abs(rounded).toString().split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${rounded < 0 ? '-' : ''}${grouped}${frac ? `,${frac}` : ''}`;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

// "01.01.2026"
export function formatDate(value: string | Date) {
  const date = typeof value === 'string' ? new Date(value) : value;
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

// "10:10 01.01.2026"
export function formatDateTime(value: string | Date) {
  const date = typeof value === 'string' ? new Date(value) : value;
  return `${pad(date.getHours())}:${pad(date.getMinutes())} ${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

export function formatRelativeTime(value: string | Date) {
  const date = typeof value === 'string' ? new Date(value) : value;
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffSec < 60) return 'Hozirgina';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} daqiqa oldin`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} soat oldin`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) return 'Kecha';
  if (diffDay < 7) return `${diffDay} kun oldin`;
  if (diffDay < 30) return `${Math.floor(diffDay / 7)} hafta oldin`;
  return formatDate(date);
}

const TASHKENT_TZ = 'Asia/Tashkent';

// datetime-local input qiymati ("2026-08-10T09:00", Toshkent devor vaqti) ->
// backend kutgan ISO8601+offset format. Date.toISOString() ISHLATILMAYDI —
// u UTC'ga o'giradi va Toshkent vaqtini noto'g'ri suradi.
export function tashkentLocalToIso(localValue: string) {
  return `${localValue}:00+05:00`;
}

// ISO satr (istalgan offset bilan) -> datetime-local input uchun Toshkent
// devor vaqti qiymati ("2026-08-10T09:00").
export function isoToTashkentLocal(value: string) {
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TASHKENT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

// Ko'rsatish uchun: "10:10 01.01.2026" (har doim Toshkent vaqtida, ko'ruvchi brauzeridan qat'i nazar)
export function formatTashkentDateTime(value: string | Date) {
  const date = typeof value === 'string' ? new Date(value) : value;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TASHKENT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get('hour')}:${get('minute')} ${get('day')}.${get('month')}.${get('year')}`;
}

// 500 -> "8 daqiqa 20 soniya", 45 -> "45 soniya"
export function formatDuration(durationSeconds: number | null | undefined) {
  if (durationSeconds == null) return null;
  const minutes = Math.floor(durationSeconds / 60);
  const seconds = durationSeconds % 60;
  return minutes > 0 ? `${minutes} daqiqa ${seconds} soniya` : `${seconds} soniya`;
}

// Premium reja kalitini ("30d", "90d", ...) o'qiladigan nomga o'giradi —
// to'lovlar tarixida qaysi reja sotib olinganini ko'rsatish uchun.
export function planKeyToLabel(key: string) {
  const days = parseInt(key, 10);
  if (!Number.isFinite(days)) return key;
  if (days === 30) return '1 oylik';
  if (days === 90) return '3 oylik';
  if (days === 180) return '6 oylik';
  if (days === 365) return '1 yillik';
  if (days > 0 && days % 30 === 0) return `${days / 30} oylik`;
  return `${days} kunlik`;
}

// ISO sanagacha necha kun qolganini hisoblaydi (masalan, premium muddati tugashi).
// Alohida funksiyada — komponent render tanasida to'g'ridan-to'g'ri Date.now()
// chaqirilsa, react-compiler "impure function during render" xatosini beradi.
export function daysUntil(iso: string) {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
}

export function initials(name: string | null | undefined) {
  if (!name) return '?';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

// "2 soat 15 daq qoldi" / "3 kun qoldi"; muddat o'tgan bo'lsa null
export function formatTimeLeft(untilIso: string) {
  const minutes = Math.floor((new Date(untilIso).getTime() - Date.now()) / 60_000);
  if (minutes <= 0) return null;
  const days = Math.floor(minutes / 1440);
  if (days >= 1) return `${days} kun qoldi`;
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} soat ${minutes % 60} daq qoldi` : `${minutes} daq qoldi`;
}

// Fayl hajmi: 14 680 064 -> "14.0 MB"
export function formatFileSize(bytes: number | null | undefined) {
  if (!bytes || bytes <= 0) return null;
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${units[unit]}`;
}
