'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { api } from '@/lib/api-client';

// Har bir sahifa ochilganda backendga yengil signal (superadmin monitoringi: qaysi sahifa
// ko'p ishlatiladi, bugun nechta foydalanuvchi faol). Faqat yo'l yuboriladi — query
// parametrlar (PIN, qidiruv) yuborilmaydi. Xato bo'lsa jim o'tkazib yuboriladi.
export function PageViewTracker() {
  const pathname = usePathname();
  const lastSent = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || lastSent.current === pathname) return;
    lastSent.current = pathname;
    api.post('/monitoring/pageview', { path: pathname }).catch(() => {});
  }, [pathname]);

  return null;
}
