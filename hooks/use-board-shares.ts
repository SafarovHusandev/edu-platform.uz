'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api-client';
import type { QuizShareStatus } from '@/types';
import type { BoardShare, BoardShareKind } from '@/types/board-share';

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message || fallback;
  if (error instanceof Error) return error.message;
  return fallback;
}

// Qabul qilingan nusxa shu ro'yxatlarda paydo bo'ladi
const LIST_KEYS: Record<BoardShareKind, string> = {
  'board-lesson': 'board-lessons',
  zakovat: 'zakovat-sets',
  'live-quiz': 'live-quizzes',
};

export function useBoardShares(
  direction: 'incoming' | 'outgoing',
  filters: { status?: QuizShareStatus; kind?: BoardShareKind } = {},
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    enabled: options.enabled ?? true,
    queryKey: ['board-shares', direction, filters.status ?? 'all', filters.kind ?? 'all'],
    queryFn: async () => {
      const res = await api.get<{ shares: BoardShare[] }>(`/board-shares/${direction}`, {
        status: filters.status,
        kind: filters.kind,
      });
      return res.shares;
    },
  });
}

export function useShareBoardItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { kind: BoardShareKind; itemId: string; toTeacherPhone: string }) =>
      api.post('/board-shares', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['board-shares', 'outgoing'] });
      toast.success('Ulashildi — qabul qiluvchi tasdiqlashi kutilmoqda');
    },
    onError: (error) => toast.error(errorMessage(error, 'Ulashishda xatolik')),
  });
}

export function useAcceptBoardShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (share: Pick<BoardShare, '_id' | 'kind'>) => {
      const res = await api.patch<{ clonedItem: { _id: string; title: string } }>(
        `/board-shares/${share._id}/accept`
      );
      return res.clonedItem;
    },
    onSuccess: (_data, share) => {
      queryClient.invalidateQueries({ queryKey: ['board-shares'] });
      queryClient.invalidateQueries({ queryKey: [LIST_KEYS[share.kind]] });
      toast.success("Qabul qilindi — nusxa ro'yxatingizga qo'shildi");
    },
    onError: (error) => toast.error(errorMessage(error, 'Qabul qilishda xatolik')),
  });
}

export function useRejectBoardShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (shareId: string) => api.patch(`/board-shares/${shareId}/reject`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['board-shares'] });
      toast.success('Ulashish rad etildi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Rad etishda xatolik')),
  });
}
