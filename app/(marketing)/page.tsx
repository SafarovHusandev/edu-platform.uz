import type { Metadata } from 'next';
import { LandingAudience } from '@/components/marketing/landing-audience';
import { LandingSchools, LandingTeacherTools } from '@/components/marketing/landing-schools';
import {
  LandingBooks,
  LandingCourses,
  LandingHero,
  LandingRewards,
  LandingSteps,
  LandingTelegramChannel,
  LandingVerify,
} from '@/components/marketing/landing-sections';
import { api } from '@/lib/api-client';
import type { Book, Course, Paginated, Reward } from '@/types';

// Sahifa build paytida bir marta yig'ilib qolmasin: kurs/kitob/mukofotlar
// (narx, yangi kurslar) har 60 soniyada fonda yangilanadi
export const revalidate = 60;

export const metadata: Metadata = {
  description:
    "Xususiy maktablar uchun ta'lim platformasi: testlar, jonli viktorinalar, kurslar, ota-ona nazorati va direktor hisobotlari bir joyda.",
  alternates: { canonical: '/' },
};

async function getLandingData() {
  // Barchasi ochiq (skipAuth) endpoint'lar — mehmon uchun ham ishlaydi.
  const [coursesRes, booksRes, rewardsRes] = await Promise.all([
    api
      .get<
        Paginated<Course>
      >('/courses', { page: 1, limit: 20, sort: 'popular' }, { skipAuth: true })
      .catch(() => null),
    api.get<Paginated<Book>>('/books', { page: 1, limit: 5 }, { skipAuth: true }).catch(() => null),
    api
      .get<Paginated<Reward>>('/rewards', { page: 1, limit: 3 }, { skipAuth: true })
      .catch(() => null),
  ]);

  return {
    // Darsi hali yo'q kurslar bosh sahifada ko'rsatilmaydi
    courses: (coursesRes?.items ?? []).filter((c) => (c.lessonsCount ?? 0) > 0).slice(0, 3),
    books: booksRes?.items ?? [],
    rewards: rewardsRes?.items ?? [],
  };
}

export default async function HomePage() {
  const { courses, books, rewards } = await getLandingData();

  return (
    <>
      <LandingHero />
      <LandingAudience />
      <LandingTeacherTools />
      <LandingSchools />
      <LandingSteps />
      <LandingCourses courses={courses} />
      <LandingBooks books={books} />
      <LandingRewards rewards={rewards} />
      <LandingVerify />
      <LandingTelegramChannel />
    </>
  );
}
