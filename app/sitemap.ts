import type { MetadataRoute } from 'next';
import { api } from '@/lib/api-client';
import { SITE_URL } from '@/lib/config';
import type { Paginated } from '@/types';

// Yangi kurs va kitoblar soatiga bir marta qo'shiladi
export const revalidate = 3600;

const STATIC_PATHS = [
  '',
  '/courses',
  '/books',
  '/rewards',
  '/certificates/verify',
  '/donate',
  '/oferta',
  '/maxfiylik-siyosati',
];

async function getEntries(path: '/courses' | '/books'): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  try {
    let page = 1;
    let totalPages = 1;
    do {
      const res = await api.get<Paginated<{ _id: string; updatedAt?: string }>>(
        path,
        { page, limit: 50 },
        { skipAuth: true }
      );
      for (const item of res.items) {
        entries.push({ url: `${SITE_URL}${path}/${item._id}`, lastModified: item.updatedAt });
      }
      totalPages = res.totalPages;
      page += 1;
    } while (page <= totalPages);
  } catch {
    // Server javob bermasa, hech bo'lmasa yig'ilgan sahifalar beriladi
  }
  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [courses, books] = await Promise.all([getEntries('/courses'), getEntries('/books')]);
  return [...STATIC_PATHS.map((path) => ({ url: `${SITE_URL}${path}` })), ...courses, ...books];
}
