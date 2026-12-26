export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'https://edu-server.husandev.uz/api/v1';

export const ASSET_URL = process.env.NEXT_PUBLIC_ASSET_URL ?? 'https://edu-server.husandev.uz';

// Backend deepLink qaytarmagan holatlar uchun zaxira (bot username sozlanmagan bo'lsa)
export const TELEGRAM_BOT_USERNAME =
  process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? 'edu_platform_uz_bot';

// Platformaning rasmiy Telegram kanali (yangiliklar, e'lonlar)
export const TELEGRAM_CHANNEL_URL = 'https://t.me/edu_Platform_Uz';

// Saytning asosiy manzili — sitemap, robots va ulashish (Open Graph) havolalari uchun
export const SITE_URL = 'https://edu-platform.uz';

// Maktablar demo so'raydigan aloqa: Telegram akkaunt va ofertadagi rasmiy telefon
export const CONTACT_TELEGRAM_URL = 'https://t.me/Safarov_KH';
export const CONTACT_PHONE = '+998906762920';
export const CONTACT_PHONE_LABEL = '+998 90 676 29 20';

export function resolveAssetUrl(path?: string | null) {
  if (!path) return undefined;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${ASSET_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

// GET /books/:id/download faylni to'g'ridan-to'g'ri qaytaradi (JSON emas),
// shuning uchun lib/api-client orqali emas, oddiy link/window.open bilan ochiladi.
export function bookDownloadUrl(id: string) {
  return `${API_URL}/books/${id}/download`;
}

// Ommaviy sayt manzili — jonli viktorina QR kodi va "telefonda oching" matni uchun.
// Sozlanmagan bo'lsa, brauzerdagi joriy domen olinadi.
export function getFrontendUrl() {
  const fromEnv = process.env.NEXT_PUBLIC_FRONTEND_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  if (typeof window !== 'undefined') return window.location.origin;
  return 'https://husandev.uz';
}
