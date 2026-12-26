'use client';

import { useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  HeartHandshake,
  Presentation,
  School,
} from 'lucide-react';
import type { Swiper as SwiperInstance } from 'swiper';
import { Autoplay, EffectCreative } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/effect-creative';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// "Kim uchun" bo'limi: faqat platformada haqiqatan bor imkoniyatlar yoziladi
const AUDIENCES = [
  {
    key: 'director',
    label: 'Direktor',
    icon: School,
    title: 'Butun maktab natijasi bitta sahifada',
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
    text: 'Farzandingiz bergan kod orqali ulanasiz va uning natijalarini kuzatasiz.',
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
    text: 'Har bir muvaffaqiyat olmos keltiradi, olmoslar mukofotlarga almashtiriladi.',
    points: [
      'Sinfingizga moslangan testlar va kurslar',
      'Bepul PDF kitoblar kutubxonasi',
      'Reyting, kunlik baraban va haqiqiy mukofotlar',
    ],
  },
];

const AUTOPLAY_MS = 5000;

export function LandingAudience() {
  const swiperRef = useRef<SwiperInstance | null>(null);
  const [index, setIndex] = useState(0);

  function handleInit(swiper: SwiperInstance) {
    swiperRef.current = swiper;
    // Qurilmada animatsiya o'chirilgan bo'lsa: avtomatik almashmaydi va silliq surilmaydi
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      swiper.autoplay.stop();
      swiper.params.speed = 0;
    }
  }

  return (
    <section
      aria-roledescription="slayder"
      aria-labelledby="audience-title"
      className="mx-auto max-w-300 px-4 pt-6 pb-14 sm:px-6"
    >
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 id="audience-title" className="font-heading text-2xl font-semibold sm:text-[28px]">
          Platforma kimlar uchun
        </h2>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            className="size-11 rounded-full bg-card"
            aria-label="Oldingi"
            onClick={() => swiperRef.current?.slidePrev()}
          >
            <ChevronLeft className="size-5" />
          </Button>
          <Button
            variant="outline"
            className="size-11 rounded-full bg-card"
            aria-label="Keyingi"
            onClick={() => swiperRef.current?.slideNext()}
          >
            <ChevronRight className="size-5" />
          </Button>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1.5 sm:grid-cols-4">
        {AUDIENCES.map((a, i) => (
          <button
            key={a.key}
            type="button"
            aria-current={i === index}
            onClick={() => swiperRef.current?.slideToLoop(i)}
            className={cn(
              'flex h-11 items-center justify-center gap-2 rounded-xl text-[15px] font-semibold outline-none transition-colors duration-300 focus-visible:ring-3 focus-visible:ring-ring/50',
              i === index
                ? 'bg-white text-foreground shadow-sm dark:bg-input/60'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <a.icon className={cn('size-4.5', i === index && 'text-primary')} /> {a.label}
          </button>
        ))}
      </div>

      <Swiper
        modules={[Autoplay, EffectCreative]}
        loop
        speed={700}
        grabCursor
        effect="creative"
        // Eski karta orqaga chekinib so'nadi, yangisi o'ngdan ustiga suriladi
        creativeEffect={{
          prev: { translate: ['-25%', 0, -1], scale: 0.94, opacity: 0 },
          next: { translate: ['100%', 0, 0] },
        }}
        // Sichqoncha ustida turganda to'xtaydi, ketgach davom etadi
        autoplay={{
          delay: AUTOPLAY_MS,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        }}
        onSwiper={handleInit}
        onRealIndexChange={(swiper) => setIndex(swiper.realIndex)}
        className="rounded-3xl"
      >
        {AUDIENCES.map((a) => (
          // h-auto!: Swiper CSS'idagi height:100% o'rniga — barcha kartalar bir xil balandlikda
          <SwiperSlide key={a.key} className="h-auto!">
            <article className="grid h-full content-center gap-6 rounded-3xl border border-border bg-card p-6 sm:p-8 md:grid-cols-2 md:items-center md:gap-10">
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
            </article>
          </SwiperSlide>
        ))}
      </Swiper>
    </section>
  );
}
