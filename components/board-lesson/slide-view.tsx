'use client';

import { createElement, useLayoutEffect, useRef } from 'react';
import { Star } from 'lucide-react';
import { RichText } from '@/components/live-quiz/rich-text';
import { LESSON_ICONS, lessonTheme } from '@/lib/board-lesson';
import { toServerUrl } from '@/lib/live-quiz';
import { isRichTextEmpty } from '@/lib/rich-text';
import { cn } from '@/lib/utils';
import type { BoardLessonSlide, LessonThemeKey } from '@/types/board-lesson';

const SPARKS = [
  { top: '12%', left: '8%', size: 'size-6', delay: '0s' },
  { top: '22%', left: '88%', size: 'size-8', delay: '0.8s' },
  { top: '78%', left: '6%', size: 'size-5', delay: '1.4s' },
  { top: '84%', left: '92%', size: 'size-7', delay: '0.4s' },
  { top: '50%', left: '96%', size: 'size-4', delay: '2s' },
  { top: '6%', left: '55%', size: 'size-4', delay: '1.1s' },
];

// Rangli harakatlanuvchi fon: gradient + suzuvchi "pufaklar" + miltillovchi yulduzchalar
export function LessonBackdrop({
  theme,
  children,
  className,
}: {
  theme?: LessonThemeKey | null;
  children?: React.ReactNode;
  className?: string;
}) {
  const t = lessonTheme(theme);
  return (
    <div
      className={cn('relative isolate overflow-hidden text-white', t.gradient, className)}
      style={{ '--lesson-accent': t.accent } as React.CSSProperties}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div
          className="lesson-blob absolute -left-[10%] -top-[15%] size-[45vmax] rounded-full opacity-35 blur-3xl"
          style={{ backgroundColor: t.blob1 }}
        />
        <div
          className="lesson-blob absolute -bottom-[20%] -right-[10%] size-[40vmax] rounded-full opacity-30 blur-3xl"
          style={{ backgroundColor: t.blob2, animationDelay: '-7s' }}
        />
        {SPARKS.map((s, i) => (
          <Star
            key={i}
            className={cn('lesson-twinkle absolute fill-current', s.size)}
            style={{ top: s.top, left: s.left, color: t.accent, animationDelay: s.delay }}
          />
        ))}
      </div>
      {children}
    </div>
  );
}

// Slayd bezak belgisi (kalit bo'yicha lucide ikonka)
export function LessonIcon({
  name,
  className,
  strokeWidth,
}: {
  name?: string | null;
  className?: string;
  strokeWidth?: number;
}) {
  const entry = name ? LESSON_ICONS[name] : undefined;
  return entry ? createElement(entry.icon, { className, strokeWidth }) : null;
}

// Slayd o'lchamlari --slide-fit (0.5–1) ga ko'paytiriladi: kontent ekranga scroll'siz sig'masa kichrayadi
const MIN_FIT = 0.5;
const FIT_STEPS = 6;

function useSlideFit(enabled: boolean, slide: BoardLessonSlide) {
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    if (!enabled || !box || !content) return;
    let frame = 0;

    const fits = (scale: number) => {
      box.style.setProperty('--slide-fit', String(scale));
      const style = getComputedStyle(box);
      const free = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      return content.offsetHeight < free;
    };
    const fit = () => {
      // Telefon va planshetda sahifa odatdagidek aylantiriladi
      if (!window.matchMedia('(min-width: 1024px)').matches) {
        box.style.removeProperty('--slide-fit');
        return;
      }
      if (fits(1)) return;
      let lo = MIN_FIT;
      let hi = 1;
      for (let i = 0; i < FIT_STEPS; i += 1) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) lo = mid;
        else hi = mid;
      }
      fits(lo);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };

    fit();
    const observer = new ResizeObserver(schedule);
    observer.observe(box);
    // Rasm va shrift yuklangach balandlik o'zgaradi (load bubble qilmaydi — capture)
    box.addEventListener('load', schedule, true);
    document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      box.removeEventListener('load', schedule, true);
    };
  }, [enabled, slide]);

  return { boxRef, contentRef };
}

export function SlideView({
  slide,
  lessonThemeKey,
  className,
  fit = false,
}: {
  slide: BoardLessonSlide;
  lessonThemeKey?: LessonThemeKey | null;
  className?: string;
  // Doska: kontent balandligi ekranga moslanadi (ota element balandligi cheklangan bo'lishi kerak)
  fit?: boolean;
}) {
  const t = lessonTheme(slide.theme ?? lessonThemeKey);
  const hasIcon = !!(slide.icon && LESSON_ICONS[slide.icon]);
  const image = toServerUrl(slide.image);
  const layout = slide.layout === 'text' || !image ? 'text' : slide.layout;
  const { boxRef, contentRef } = useSlideFit(fit, slide);

  const heading = (slide.title || hasIcon) && (
    <div className={cn('flex items-center gap-5', layout === 'image' && 'justify-center')}>
      {hasIcon && (
        <span
          className="lesson-bob flex size-[calc(clamp(3.5rem,5vw,5.5rem)*var(--slide-fit,1))] shrink-0 items-center justify-center rounded-[28%] shadow-[0_8px_0_rgb(0_0_0/0.2)]"
          style={{ backgroundColor: t.accent }}
        >
          <LessonIcon name={slide.icon} className="size-[55%] text-[#1B1B3A]" strokeWidth={2.2} />
        </span>
      )}
      {slide.title && (
        <h2 className="min-w-0 font-heading text-[calc(clamp(1.6rem,2.9vw,3.5rem)*var(--slide-fit,1))] font-bold leading-[1.15] text-balance wrap-break-word drop-shadow-[0_3px_0_rgb(0_0_0/0.18)]">
          {slide.title}
        </h2>
      )}
    </div>
  );

  const body = !isRichTextEmpty(slide.body) && <RichText text={slide.body} variant="slide" />;

  const picture = (maxHeight: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image}
      alt=""
      className={cn(
        'mx-auto max-w-full rounded-[28px] border-[6px] border-white/90 object-contain shadow-2xl',
        maxHeight
      )}
    />
  );

  // Sarlavha butun kenglikda tepada, pastida kontent — uzun sarlavha matnni siqib qo'ymaydi
  return (
    <div
      ref={boxRef}
      className={cn('flex h-full min-h-0 w-full flex-col', fit && 'px-2 py-4 sm:px-6 lg:overflow-y-auto', className)}
    >
      <div
        ref={contentRef}
        className={cn(
          'm-auto flex shrink-0 flex-col gap-[calc(clamp(1.25rem,2.2vw,2.5rem)*var(--slide-fit,1))]',
          // Matnli slayd: eng uzun qator kengligida, o'rtada — ekran kengligi yetsa qator bo'linmaydi
          layout === 'text' ? 'w-fit max-w-full' : 'w-full',
          layout === 'image' && 'items-center text-center'
        )}
      >
        {heading}
        {layout === 'split' && (
          <div className={cn('grid items-center gap-8 lg:gap-12', body && 'lg:grid-cols-[1.15fr_1fr]')}>
            {body && <div className="min-w-0">{body}</div>}
            {picture('max-h-[calc(58vh*var(--slide-fit,1))]')}
          </div>
        )}
        {layout === 'image' && (
          <>
            {picture('max-h-[calc(56vh*var(--slide-fit,1))]')}
            {body && <div className="max-w-5xl">{body}</div>}
          </>
        )}
        {layout === 'text' && body}
      </div>
    </div>
  );
}
