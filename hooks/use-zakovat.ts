'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api-client';
import type { Paginated } from '@/types';
import type { ZakovatSet, ZakovatSetPayload, ZakovatSetSummary } from '@/types/zakovat';

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.status === 403) return "Bu amalga ruxsat yo'q";
    return error.message || fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export function useZakovatSets(filters: { search?: string; page?: number; limit?: number; all?: boolean }) {
  return useQuery({
    queryKey: ['zakovat-sets', filters],
    queryFn: () =>
      api.get<Paginated<ZakovatSetSummary>>('/zakovat', {
        search: filters.search,
        page: filters.page,
        limit: filters.limit,
        all: filters.all ? 'true' : undefined,
      }),
    placeholderData: (prev) => prev,
  });
}

export function useZakovatSet(id: string | undefined, options: { editing?: boolean } = {}) {
  return useQuery({
    queryKey: ['zakovat-set', id],
    queryFn: async () => (await api.get<{ set: ZakovatSet }>(`/zakovat/${id}`)).set,
    enabled: !!id,
    // Muharrir ochiq turganda fonda qayta yuklanib, tahrirni bosib ketmasin
    refetchOnWindowFocus: !options.editing,
  });
}

// Xato toast'i chaqiruvchida (422 da kartalar belgilanadi)
export function useSaveZakovatSet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: ZakovatSetPayload & { id?: string }) => {
      const res = id
        ? await api.patch<{ set: ZakovatSet }>(`/zakovat/${id}`, payload)
        : await api.post<{ set: ZakovatSet }>('/zakovat', payload);
      return res.set;
    },
    onSuccess: (set) => {
      queryClient.invalidateQueries({ queryKey: ['zakovat-sets'] });
      queryClient.setQueryData(['zakovat-set', set._id], set);
    },
  });
}

export function useDeleteZakovatSet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/zakovat/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['zakovat-sets'] });
      toast.success("To'plam o'chirildi");
    },
    onError: (error) => toast.error(errorMessage(error, "O'chirishda xatolik")),
  });
}

export function useDuplicateZakovatSet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => (await api.post<{ set: ZakovatSet }>(`/zakovat/${id}/duplicate`)).set,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['zakovat-sets'] });
      toast.success('Nusxa yaratildi');
    },
    onError: (error) => toast.error(errorMessage(error, "Nusxalab bo'lmadi")),
  });
}
