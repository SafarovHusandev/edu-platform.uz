'use client';

import { Check, GraduationCap, HeartHandshake, Presentation, School } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

// "Kim uchun" bo'limi: faqat platformada haqiqatan bor imkoniyatlar yoziladi
const AUDIENCES = [
  {
    key: 'director',
    label: 'Direktor',
    icon: School,
    title: "Butun maktab natijasi bitta sahifada",
    text: "Qaysi sinf oldinda, qaysi biriga yordam kerak — hisobot so'ramasdan ko'rasiz.",
    points: [
      "Sinflar kesimida o'rtacha ball va faollik",
      "Har bir o'qituvchi va o'quvchi bo'yicha natijalar",
      'Test natijalarini PDF yoki Excel formatda yuklab olish',
    ],
  },
  {
    key: 'teacher',
    label: "O'qituvchi",
    icon: Presentation,
    title: 'Test tuzishdan natijagacha bir joyda',
    text: "Testni sinfga yuborasiz, natijalar esa statistika sahifasida to'planadi.",
    points: [
      'Test va kurslar yaratish, savollarni fayldan yuklash',
      "Test vaqtida boshqa oynaga o'tishni nazorat qilish",
      "Doskada jonli viktorina, Zakovat va interaktiv dars o'tish",
    ],
  },
  {
    key: 'parent',
    label: 'Ota-ona',
    icon: HeartHandshake,
    title: "Farzandingiz qanday o'qiyotganini bilib turing",
    text: "Farzandingiz bergan kod orqali ulanasiz va uning natijalarini kuzatasiz.",
    points: [
      'Topshirilgan testlar, ballar va kunlik faollik',
      'Kurslardagi natijalar va olingan sertifikatlar',
      "To'plangan olmoslar va olingan mukofotlar",
    ],
  },
  {
    key: 'student',
    label: "O'quvchi",
    icon: GraduationCap,
    title: "O'qish o'yindek qiziqarli",
    text: "Har bir muvaffaqiyat olmos keltiradi, olmoslar mukofotlarga almashtiriladi.",
    points: [
      'Sinfingizga moslangan testlar va kurslar',
      'Bepul PDF kitoblar kutubxonasi',
      'Reyting, kunlik baraban va haqiqiy mukofotlar',
    ],
  },
];

export function LandingAudience() {
  return (
    <section className="mx-auto max-w-300 px-4 pt-6 pb-14 sm:px-6">
      <h2 className="mb-6 font-heading text-2xl font-semibold sm:text-[28px]">
        Platforma kimlar uchun
      </h2>
      <Tabs defaultValue="director" className="gap-5">
        <TabsList
          aria-label="Kim uchun"
          className="grid w-full grid-cols-2 gap-1 rounded-2xl p-1.5 group-data-horizontal/tabs:h-auto sm:grid-cols-4"
        >
          {AUDIENCES.map((a) => (
            <TabsTrigger
              key={a.key}
              value={a.key}
              className="h-11 gap-2 rounded-xl text-[15px] font-semibold"
            >
              <a.icon className="size-4.5" /> {a.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {AUDIENCES.map((a) => (
          // keepMounted: barcha bo'limlar matni HTML'da qoladi (qidiruv tizimlari uchun)
          <TabsContent key={a.key} value={a.key} keepMounted>
            <div className="grid gap-6 rounded-3xl border border-border bg-card p-6 sm:p-8 md:grid-cols-2 md:items-center md:gap-10">
              <div>
                <h3 className="font-heading text-xl leading-snug font-semibold sm:text-2xl">
                  {a.title}
                </h3>
                <p className="mt-3 text-base leading-relaxed text-muted-foreground">{a.text}</p>
              </div>
              <ul className="flex flex-col gap-4">
                {a.points.map((point) => (
                  <li key={point} className="flex items-start gap-3 text-base font-medium">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                      <Check className="size-4" />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}
