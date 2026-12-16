'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api-client';
import { refreshCurrentUser } from '@/hooks/use-auth';
import type { Paginated, Redemption, RedemptionGroup, RedemptionStatus, Reward } from '@/types';

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}

export function useRewards(
  filters: {
    page?: number;
    limit?: number;
    includeInactive?: boolean;
    // Faqat includeInactive bilan: true — faollar, false — faolsizlar, undefined — barchasi
    isActive?: boolean;
    // Nomi yoki tavsifi bo'yicha (bo'sh bo'lsa yuborilmaydi)
    search?: string;
  } = {}
) {
  const { includeInactive, isActive, ...rest } = filters;
  return useQuery({
    queryKey: ['rewards', filters],
    queryFn: () =>
      includeInactive
        ? // Admin katalogi: token bilan yuboriladi, backend faolsizlarini ham qaytaradi
          api.get<Paginated<Reward>>('/rewards', { ...rest, includeInactive: true, isActive })
        : api.get<Paginated<Reward>>('/rewards', rest, { skipAuth: true }),
    placeholderData: (prev) => prev,
  });
}

export function useReward(id: string | undefined) {
  return useQuery({
    queryKey: ['reward', id],
    queryFn: async () => {
      const res = await api.get<{ reward: Reward }>(`/rewards/${id}`, undefined, {
        skipAuth: true,
      });
      return res.reward;
    },
    enabled: !!id,
  });
}

export interface RewardPayload {
  title: string;
  description?: string;
  cost: number;
  stock: number | null;
  premiumOnly?: boolean;
  isActive?: boolean;
}

export function useCreateReward() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: RewardPayload) => {
      const res = await api.post<{ reward: Reward }>('/rewards', payload);
      return res.reward;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rewards'] });
      toast.success('Mukofot yaratildi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Mukofot yaratishda xatolik')),
  });
}

export function useUpdateReward() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<RewardPayload> & { id: string }) => {
      const res = await api.patch<{ reward: Reward }>(`/rewards/${id}`, payload);
      return res.reward;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['rewards'] });
      queryClient.invalidateQueries({ queryKey: ['reward', variables.id] });
      toast.success('Mukofot yangilandi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Mukofotni yangilashda xatolik')),
  });
}

export function useDeleteReward() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/rewards/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rewards'] });
      toast.success("Mukofot o'chirildi");
    },
    onError: (error) => toast.error(errorMessage(error, "Mukofotni o'chirishda xatolik")),
  });
}

// Katalog tartibi: BARCHA mukofotlar (faol va faolsiz) yangi tartibda yuboriladi —
// backend har biriga order = indeks beradi. O'quvchi katalogi shu tartibda chiqadi.
export function useReorderRewards() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (rewardIds: string[]) => api.patch('/rewards/reorder', { rewardIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rewards'] });
      toast.success('Tartib saqlandi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Tartibni saqlashda xatolik')),
  });
}

export function useUploadRewardImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post<{ reward: Reward }>(`/rewards/${id}/image`, formData);
      return res.reward;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['rewards'] });
      queryClient.invalidateQueries({ queryKey: ['reward', variables.id] });
      toast.success('Rasm yuklandi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Rasm yuklashda xatolik')),
  });
}

export function useRedeemReward() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post<{ redemption: Redemption }>(`/rewards/${id}/redeem`);
      return res.redemption;
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['my-redemptions'] });
      queryClient.invalidateQueries({ queryKey: ['rewards'] });
      await refreshCurrentUser();
      toast.success("Mukofotga almashtirish uchun so'rov yuborildi");
    },
    onError: (error) => toast.error(errorMessage(error, 'Mukofotga almashtirishda xatolik')),
  });
}

export function useMyRedemptions(page = 1, limit = 10) {
  return useQuery({
    queryKey: ['my-redemptions', page, limit],
    queryFn: () => api.get<Paginated<Redemption>>('/rewards/redemptions/my', { page, limit }),
  });
}

export function useAllRedemptions(
  filters: {
    // Bir nechta holat vergul bilan: "delivered,rejected"
    status?: RedemptionStatus | `${RedemptionStatus},${RedemptionStatus}`
    page?: number
    limit?: number
    // Student ismi, telefoni yoki sovg'a nomi bo'yicha (bo'sh bo'lsa yuborilmaydi)
    search?: string
  } = {},
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    enabled: options.enabled ?? true,
    queryKey: ['all-redemptions', filters],
    queryFn: () => api.get<Paginated<Redemption>>('/rewards/redemptions', { ...filters }),
    placeholderData: (prev) => prev,
  });
}

// Admin: so'rovlar o'quvchi bo'yicha guruhlangan. Sahifalash o'quvchilar bo'yicha —
// bitta o'quvchining sovg'alari ikki sahifaga bo'linib ketmaydi.
// Kalit 'all-redemptions' bilan boshlanadi — tasdiqlash/rad etish/topshirish uni ham yangilaydi.
export function useGroupedRedemptions(filters: {
  status?: RedemptionStatus | `${RedemptionStatus},${RedemptionStatus}`
  page?: number
  limit?: number
  search?: string
}) {
  return useQuery({
    queryKey: ['all-redemptions', 'grouped', filters],
    queryFn: () =>
      api.get<Paginated<RedemptionGroup>>('/rewards/redemptions/grouped', { ...filters }),
    placeholderData: (prev) => prev,
  });
}

// Bir o'quvchining bir nechta so'rovini birdaniga tasdiqlash yoki topshirish
export function useBulkRedemptions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { action: 'approve' | 'deliver'; ids: string[]; note?: string }) =>
      api.post<{ updated: number; skipped: number }>('/rewards/redemptions/bulk', payload),
    onSuccess: (result, { action }) => {
      queryClient.invalidateQueries({ queryKey: ['all-redemptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      const verb = action === 'approve' ? 'tasdiqlandi' : 'topshirildi deb belgilandi';
      toast.success(`${result.updated} ta so'rov ${verb}`);
      if (result.skipped > 0) {
        toast.info(`${result.skipped} ta so'rov holati o'zgargani uchun o'tkazib yuborildi`);
      }
    },
    onError: (error) => toast.error(errorMessage(error, 'Amalni bajarishda xatolik')),
  });
}

// Bosqich 1: pending -> approved (mukofot hali qo'lda topshirilmagan, navbatga qo'yiladi)
export function useApproveRedemption() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.patch<{ redemption: Redemption }>(`/rewards/redemptions/${id}/approve`);
      return res.redemption;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-redemptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      toast.success("So'rov tasdiqlandi");
    },
    onError: (error) => toast.error(errorMessage(error, 'Tasdiqlashda xatolik')),
  });
}

// pending yoki approved -> rejected. Diamond va (agar cheklangan bo'lsa) stock
// backend tomonidan avtomatik qaytariladi.
export function useRejectRedemption() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const res = await api.patch<{ redemption: Redemption }>(`/rewards/redemptions/${id}/reject`, {
        reason,
      });
      return res.redemption;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-redemptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      toast.success("So'rov rad etildi");
    },
    onError: (error) => toast.error(errorMessage(error, 'Rad etishda xatolik')),
  });
}

// Bosqich 2 (yakuniy): approved -> delivered — mukofot studentga jismonan topshirildi
export function useDeliverRedemption() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) => {
      const res = await api.patch<{ redemption: Redemption }>(
        `/rewards/redemptions/${id}/deliver`,
        { note }
      );
      return res.redemption;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-redemptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      toast.success('Mukofot topshirildi deb belgilandi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Topshirishda xatolik')),
  });
}
