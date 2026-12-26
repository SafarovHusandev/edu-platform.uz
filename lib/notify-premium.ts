import { toast } from 'sonner';

const FALLBACK_MESSAGE =
  'Bu davr uchun bepul foydalanishlar tugadi. Cheklovsiz ishlatish uchun Premium oling';

// Tarif limiti tugaganda (403 PREMIUM_REQUIRED): xabar + "Premium olish" tugmasi
export function notifyPremiumRequired(message?: string) {
  toast.error(message || FALLBACK_MESSAGE, {
    duration: 10000,
    action: { label: 'Premium olish', onClick: () => window.location.assign('/premium') },
  });
}
