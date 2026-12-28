// ?redirect= foydalanuvchi (havola) tomonidan beriladi — faqat o'z saytimizdagi yo'l
// qabul qilinadi. Aks holda /login?redirect=https://... kirgandan keyin begona saytga olib borardi.
const BASE = 'http://internal.invalid';

export function safeRedirect(value: string | null | undefined, fallback = '/dashboard') {
  if (!value || !value.startsWith('/')) return fallback;
  try {
    const url = new URL(value, BASE);
    // "//evil.com", "/\evil.com" boshqa origin beradi; "/.//evil.com" esa "//evil.com" yo'liga aylanadi
    if (url.origin !== BASE || url.pathname.startsWith('//')) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
