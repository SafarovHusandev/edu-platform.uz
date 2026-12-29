"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { api, ApiError } from "@/lib/api-client"
import { setTokenCookie } from "@/lib/cookies"
import { useAuthStore } from "@/store/auth-store"
import type { Grade, Paginated, Role, SubRole, Tarif, User } from "@/types"

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return fallback
}

export type LeaderboardResult = Paginated<User> & {
  // Login qilgan student uchun uning o'rni; boshqa rollarda null
  me?: { rank: number; diamonds: number } | null
  // O'quvchisi bor sinflar (filtr tugmalari uchun)
  classes?: { number: number; letter: string; count: number }[]
}

export function useLeaderboard(
  page = 1,
  limit = 10,
  filters: { grade?: number; gradeLetter?: string } = {}
) {
  return useQuery({
    queryKey: ["leaderboard", page, limit, filters],
    queryFn: () => api.get<LeaderboardResult>("/users/leaderboard", { page, limit, ...filters }),
    // Sinf almashganda sahifa sakramasin
    placeholderData: (prev) => prev,
  })
}

export function useUsers(
  filters: {
    page?: number
    limit?: number
    search?: string
    isVerified?: boolean
    isBlocked?: boolean
    role?: Role
    tarif?: Tarif
    grade?: number
    gradeLetter?: string
  } = {},
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    enabled: options.enabled ?? true,
    queryKey: ["admin-users", filters],
    queryFn: () => api.get<Paginated<User>>("/users", { ...filters }),
    placeholderData: (prev) => prev,
    // 422 (noto'g'ri filtr qiymati) qayta urinish bilan tuzalmaydi
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status === 422) && failureCount < 3,
  })
}

export function useUser(id: string | undefined) {
  return useQuery({
    queryKey: ["admin-user", id],
    queryFn: async () => {
      const res = await api.get<{ user: User }>(`/users/${id}`)
      return res.user
    },
    enabled: !!id,
  })
}

export function useToggleUserBlock() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, isBlocked }: { id: string; isBlocked: boolean }) => {
      const res = await api.patch<{ user: User }>(`/users/${id}/block`, { isBlocked })
      return res.user
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] })
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] })
      queryClient.invalidateQueries({ queryKey: ["admin-user", variables.id] })
      toast.success(variables.isBlocked ? "Foydalanuvchi bloklandi" : "Bloki ochildi")
    },
    onError: (error) => toast.error(errorMessage(error, "Amalni bajarishda xatolik")),
  })
}

// Faqat admin/superadmin uchun: ro'yxatdan o'tgan, hali tasdiqlanmagan
// foydalanuvchini tasdiqlaydi — shundan keyingina u tizimga kira oladi.
export function useVerifyUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.patch<{ user: User }>(`/users/${id}/verify`)
      return res.user
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] })
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] })
      queryClient.invalidateQueries({ queryKey: ["admin-user", id] })
      toast.success("Foydalanuvchi tasdiqlandi")
    },
    onError: (error) => toast.error(errorMessage(error, "Foydalanuvchini tasdiqlashda xatolik")),
  })
}

// Admin/superadmin: o'qituvchining sub-roli (null — oddiy o'qituvchi)
export function useSetUserSubRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, subRole }: { id: string; subRole: SubRole | null }) => {
      const res = await api.patch<{ user: User }>(`/users/${id}/sub-role`, { subRole })
      return res.user
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-user", variables.id] })
      toast.success("Sub-rol yangilandi")
      // Ro'yxat yangilanguncha kutiladi: tanlov eski qiymatga qaytib ko'rinmasin
      return queryClient.invalidateQueries({ queryKey: ["admin-users"] })
    },
    onError: (error) => toast.error(errorMessage(error, "Sub-rolni o'zgartirishda xatolik")),
  })
}

export interface AdminUpdateUserPayload {
  id: string
  name?: string
  phone?: string
  role?: Role
  tarif?: Tarif
  grade?: Grade
}

export interface CreateUserPayload {
  name: string
  phone: string
  password: string
  role: Role
  tarif?: Tarif
  grade?: Grade
}

// Faqat superadmin uchun: istalgan rolda (o'quvchi, o'qituvchi, admin,
// bosh admin) yangi foydalanuvchi yaratadi.
export function useCreateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateUserPayload) => {
      const res = await api.post<{ user: User }>("/users", payload)
      return res.user
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] })
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] })
      toast.success("Foydalanuvchi yaratildi")
    },
    onError: (error) => toast.error(errorMessage(error, "Foydalanuvchi yaratishda xatolik")),
  })
}

// Faqat superadmin uchun: /users/:id/block'dan farqli o'laroq, foydalanuvchining
// istalgan maydonini (rol, tarif, sinf va h.k.) tahrirlaydi.
export function useUpdateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...payload }: AdminUpdateUserPayload) => {
      const res = await api.patch<{ user: User }>(`/users/${id}`, payload)
      return res.user
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] })
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] })
      queryClient.invalidateQueries({ queryKey: ["admin-user", variables.id] })
      toast.success("Foydalanuvchi yangilandi")
    },
    onError: (error) => toast.error(errorMessage(error, "Foydalanuvchini yangilashda xatolik")),
  })
}

// Faqat superadmin uchun: foydalanuvchining eski parolini so'ramasdan yangi
// parol o'rnatadi (parolni unutgan foydalanuvchilar uchun). Backend bu
// foydalanuvchining boshqa qurilmalardagi sessiyalarini avtomatik tugatadi va
// unga xabar yuboradi — frontendda alohida hech narsa qilish shart emas.
export function useResetUserPassword() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, newPassword }: { id: string; newPassword: string }) => {
      const res = await api.patch<{ user: User }>(`/users/${id}/reset-password`, { newPassword })
      return res.user
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] })
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] })
      queryClient.invalidateQueries({ queryKey: ["admin-user", variables.id] })
      toast.success("Parol muvaffaqiyatli tiklandi")
    },
    onError: (error) => toast.error(errorMessage(error, "Parolni tiklashda xatolik")),
  })
}

// Faqat superadmin uchun: boshqa foydalanuvchining avatarini yuklaydi/almashtiradi.
export function useAdminUploadAvatar() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const formData = new FormData()
      formData.append("avatar", file)
      const res = await api.post<{ user: User }>(`/users/${id}/avatar`, formData)
      return res.user
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] })
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] })
      queryClient.invalidateQueries({ queryKey: ["admin-user", variables.id] })
      toast.success("Avatar yangilandi")
    },
    onError: (error) => toast.error(errorMessage(error, "Avatar yuklashda xatolik")),
  })
}

// Faqat superadmin uchun: foydalanuvchining avatarini o'chiradi.
export function useAdminDeleteAvatar() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete<{ user: User }>(`/users/${id}/avatar`)
      return res.user
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] })
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] })
      queryClient.invalidateQueries({ queryKey: ["admin-user", id] })
      toast.success("Avatar o'chirildi")
    },
    onError: (error) => toast.error(errorMessage(error, "Avatarni o'chirishda xatolik")),
  })
}

// Faqat superadmin uchun: foydalanuvchini butunlay o'chiradi (qaytarib bo'lmaydi).
export function useDeleteUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] })
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] })
      toast.success("Foydalanuvchi o'chirildi")
    },
    onError: (error) => toast.error(errorMessage(error, "Foydalanuvchini o'chirishda xatolik")),
  })
}

export function useUpdateProfile() {
  return useMutation({
    // O'quvchi uchun backend "name"ni e'tiborsiz qoldiradi — faqat "grade" qo'llanadi
    mutationFn: async (payload: { name?: string; grade?: Grade }) => {
      const res = await api.patch<{ user: User }>("/users/me", payload)
      return res.user
    },
    onSuccess: (user) => {
      useAuthStore.getState().updateUser(user)
      toast.success("Profil yangilandi")
    },
    onError: (error) => toast.error(errorMessage(error, "Profilni yangilashda xatolik")),
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (payload: { oldPassword?: string; newPassword: string }) => {
      const res = await api.patch<{ token: string }>("/users/me/password", payload)
      return res.token
    },
    onSuccess: (token) => {
      // Backend boshqa qurilmalardagi tokenlarni yaroqsiz qiladi, lekin joriy
      // sessiya uchun yangi token qaytaradi — shuni saqlamasak foydalanuvchi
      // keyingi so'rovda darhol tizimdan chiqarib yuboriladi.
      setTokenCookie(token)
      toast.success("Parol muvaffaqiyatli o'zgartirildi")
    },
    onError: (error) => toast.error(errorMessage(error, "Parolni o'zgartirishda xatolik")),
  })
}

export interface TelegramLinkResult {
  token: string
  deepLink: string | null
  expiresAt: string
}

export function useLinkTelegram() {
  return useMutation({
    mutationFn: () => api.post<TelegramLinkResult>("/users/me/telegram/link"),
    onError: (error) => toast.error(errorMessage(error, "Telegramni ulashda xatolik")),
  })
}

// "Telegramni uzishdan oldin parol o'rnating" xatosini alohida qayta ishlash
// kerak (toast o'rniga parol o'rnatish modali ko'rsatiladi) — shu sabab bu
// hookda o'sha holat uchun toast chiqarilmaydi, chaqiruvchi component hal qiladi.
export function useUnlinkTelegram() {
  return useMutation({
    mutationFn: async () => {
      const res = await api.delete<{ user: User }>("/users/me/telegram")
      return res.user
    },
    onSuccess: (user) => {
      useAuthStore.getState().updateUser(user)
      toast.success("Telegram uzildi")
    },
    onError: (error) => {
      if (error instanceof ApiError && error.message.includes("parol o'rnating")) return
      toast.error(errorMessage(error, "Telegramni uzishda xatolik"))
    },
  })
}

export function useUploadAvatar() {
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append("avatar", file)
      const res = await api.post<{ user: User }>("/users/me/avatar", formData)
      return res.user
    },
    onSuccess: (user) => {
      useAuthStore.getState().updateUser(user)
      toast.success("Rasm yangilandi")
    },
    onError: (error) => toast.error(errorMessage(error, "Rasm yuklashda xatolik")),
  })
}

// O'z avatarini o'chirish — DELETE /users/me/avatar, javobda yangilangan user (avatar: null)
export function useDeleteMyAvatar() {
  return useMutation({
    mutationFn: async () => {
      const res = await api.delete<{ user: User }>("/users/me/avatar")
      return res.user
    },
    onSuccess: (user) => {
      useAuthStore.getState().updateUser(user)
      toast.success("Rasm o'chirildi")
    },
    onError: (error) => toast.error(errorMessage(error, "Rasmni o'chirishda xatolik")),
  })
}

export type TeacherOption = Pick<User, "_id" | "name" | "phone" | "avatar">

// Test ulashishda qabul qiluvchini tanlash uchun. Backend ism yoki telefon
// bo'yicha filtrlaydi, so'ragan o'qituvchining o'zini chiqarmaydi, ko'pi bilan 20 ta.
export function useTeachersSearch(search: string, enabled = true) {
  return useQuery({
    queryKey: ["teachers-search", search],
    queryFn: async () => {
      const res = await api.get<{ teachers: TeacherOption[] }>(
        "/users/teachers",
        search ? { search } : undefined
      )
      return res.teachers
    },
    enabled,
    placeholderData: (prev) => prev,
  })
}
