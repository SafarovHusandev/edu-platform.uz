'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, ApiError } from '@/lib/api-client';
import type { Paginated } from '@/types';
import type {
  ChildAttempt,
  ChildCertificate,
  ChildCourse,
  ChildDiamondEntry,
  ChildDiamondSummary,
  ChildRedemption,
  ChildSummary,
  LinkedParent,
  ParentChildItem,
  ParentLinkCode,
  ParentLinkRecord,
} from '@/types/parent';

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message || fallback;
  if (error instanceof Error) return error.message;
  return fallback;
}

// ── O'quvchi ──

export function useMyParentCode() {
  return useQuery({
    queryKey: ['parents', 'my-code'],
    queryFn: async () => (await api.get<{ code: ParentLinkCode | null }>('/parents/my-code')).code,
  });
}

export function useRegenerateParentCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => (await api.post<{ code: ParentLinkCode }>('/parents/my-code')).code,
    onSuccess: (code) => queryClient.setQueryData(['parents', 'my-code'], code),
    onError: (error) => toast.error(errorMessage(error, 'Kod yaratishda xatolik')),
  });
}

export function useMyParents() {
  return useQuery({
    queryKey: ['parents', 'my-parents'],
    queryFn: async () => (await api.get<{ parents: LinkedParent[] }>('/parents/my-parents')).parents,
  });
}

// ── Ota-ona ──

export function useMyChildren() {
  return useQuery({
    queryKey: ['parents', 'children'],
    queryFn: async () =>
      (await api.get<{ children: ParentChildItem[] }>('/parents/children')).children,
  });
}

export function useLinkChild() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api.post('/parents/link', { code }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parents', 'children'] });
      toast.success('Farzand ulandi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Ulashda xatolik')),
  });
}

export function useUnlinkChild() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (studentId: string) => api.delete(`/parents/children/${studentId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parents', 'children'] });
      toast.success('Farzand uzildi');
    },
    onError: (error) => toast.error(errorMessage(error, 'Uzishda xatolik')),
  });
}

export function useChildSummary(studentId: string) {
  return useQuery({
    queryKey: ['parents', 'child', studentId],
    queryFn: () => api.get<ChildSummary>(`/parents/children/${studentId}`),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
  });
}

export function useChildAttempts(studentId: string, page: number, limit = 10) {
  return useQuery({
    queryKey: ['parents', 'child', studentId, 'attempts', page, limit],
    placeholderData: keepPreviousData,
    // api-client { attempts, meta } javobini o'zi Paginated'ga ({ items, total, ... }) aylantiradi
    queryFn: () =>
      api.get<Paginated<ChildAttempt>>(`/parents/children/${studentId}/attempts`, { page, limit }),
  });
}

export function useChildDiamonds(studentId: string, page: number, limit = 8) {
  return useQuery({
    queryKey: ['parents', 'child', studentId, 'diamonds', page, limit],
    placeholderData: keepPreviousData,
    // { history, summary, meta } → Paginated + summary (api-client saqlaydi)
    queryFn: () =>
      api.get<Paginated<ChildDiamondEntry> & { summary: ChildDiamondSummary }>(
        `/parents/children/${studentId}/diamonds`,
        { page, limit }
      ),
  });
}

export function useChildRewards(studentId: string, page: number, limit = 8) {
  return useQuery({
    queryKey: ['parents', 'child', studentId, 'rewards', page, limit],
    placeholderData: keepPreviousData,
    queryFn: () =>
      api.get<Paginated<ChildRedemption>>(`/parents/children/${studentId}/rewards`, {
        page,
        limit,
      }),
  });
}

export function useChildCourses(studentId: string, page: number, limit = 6) {
  return useQuery({
    queryKey: ['parents', 'child', studentId, 'courses', page, limit],
    placeholderData: keepPreviousData,
    queryFn: () =>
      api.get<Paginated<ChildCourse>>(`/parents/children/${studentId}/courses`, { page, limit }),
  });
}

export function useChildCertificates(studentId: string, page: number, limit = 6) {
  return useQuery({
    queryKey: ['parents', 'child', studentId, 'certificates', page, limit],
    placeholderData: keepPreviousData,
    queryFn: () =>
      api.get<Paginated<ChildCertificate>>(`/parents/children/${studentId}/certificates`, {
        page,
        limit,
      }),
  });
}

// ── Admin ──

export function useParentLinks(filter: { parent?: string; student?: string }, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['parents', 'links', filter.parent ?? null, filter.student ?? null],
    queryFn: async () =>
      (await api.get<{ links: ParentLinkRecord[] }>('/parents/links', filter)).links,
  });
}

export function useAdminLinkParent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      parentId?: string;
      parentPhone?: string;
      studentId?: string;
      studentPhone?: string;
    }) => api.post('/parents/links', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parents', 'links'] });
      toast.success("Ota-ona o'quvchiga ulandi");
    },
    onError: (error) => toast.error(errorMessage(error, 'Ulashda xatolik')),
  });
}

export function useAdminUnlinkParent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) => api.delete(`/parents/links/${linkId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parents', 'links'] });
      toast.success("Bog'lanish o'chirildi");
    },
    onError: (error) => toast.error(errorMessage(error, "O'chirishda xatolik")),
  });
}
