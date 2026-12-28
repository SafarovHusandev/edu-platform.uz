'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface SnowState {
  enabled: boolean;
  toggle: () => void;
}

// Foydalanuvchi qorni o'chirsa, shu brauzerda o'chiqligicha qoladi
export const useSnowStore = create<SnowState>()(
  persist(
    (set) => ({
      enabled: true,
      toggle: () => set((state) => ({ enabled: !state.enabled })),
    }),
    { name: 'epu-snow', storage: createJSONStorage(() => localStorage) },
  ),
);
