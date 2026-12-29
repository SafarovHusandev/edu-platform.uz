'use client';

import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth-store';
import { SUPER_TEACHER_ROLES } from '@/components/super-teacher/modules';

// Super-ustoz asboblari: standart tarifdagi o'qituvchi har birini oyiga `limit` marta
// ishlatadi (backend: GET /tool-usage). Premium va admin uchun unlimited: true.
export type LimitedTool = 'live_quiz' | 'typing_race' | 'board_lesson' | 'ai_lesson';

export interface ToolUsage {
  unlimited: boolean;
  limit: number;
  resetsAt: string;
  tools: Record<LimitedTool, { used: number; remaining: number | null }>;
}

export const TOOL_USAGE_KEY = ['tool-usage'] as const;

export function useToolUsage() {
  const role = useAuthStore((s) => s.user?.role);
  return useQuery({
    queryKey: TOOL_USAGE_KEY,
    queryFn: async () => (await api.get<{ usage: ToolUsage }>('/tool-usage')).usage,
    enabled: !!role && SUPER_TEACHER_ROLES.includes(role),
  });
}

// Asbobni ishga tushirishda limit tugaganini bildiruvchi javob
export function isPremiumRequired(error: unknown): error is ApiError {
  return error instanceof ApiError && error.code === 'PREMIUM_REQUIRED';
}
