export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'https://edu-server.husandev.uz/api/v1';

export const ASSET_URL = process.env.NEXT_PUBLIC_ASSET_URL ?? 'https://edu-server.husandev.uz';

// Backend deepLink qaytarmagan holatlar uchun zaxira (bot username sozlanmagan bo'lsa)
export const TELEGRAM_BOT_USERNAME =
  process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? 'client_register_bot';

// Platformaning rasmiy Telegram kanali (yangiliklar, e'lonlar)
export const TELEGRAM_CHANNEL_URL = 'https://t.me/edu_Platform_Uz';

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
