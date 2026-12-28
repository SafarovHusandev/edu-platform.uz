'use client';

import { useAuthStore } from '@/store/auth-store';
import type { PsychTest } from '@/hooks/use-psych-tests';

// Bir xil sahifalar admin (/admin) va psixolog (/teacher) panelida ishlatiladi
export function usePsychBase() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  return {
    base: isAdmin ? '/admin/psych-tests' : '/teacher/psych-tests',
    // Psixolog faqat o'zi yaratgan testni o'zgartiradi (backend ham tekshiradi)
    canEdit: (test: PsychTest) => isAdmin || (!!user && test.createdBy?._id === user._id),
  };
}
