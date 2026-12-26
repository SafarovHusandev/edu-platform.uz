import { cn } from '@/lib/utils';

// Butun ekranli yuklanish sahifasi (app/loading.tsx va kabinetga kirish).
// Ranglar brend splash dizaynidan: #165DFF va #0B1B55.

function CornerCircles({ className }: { className: string }) {
  return (
    <div
      className={cn(
        'absolute flex size-[max(59vw,400px)] items-center justify-center rounded-full bg-[#165DFF]/6 dark:bg-[#165DFF]/8',
        className
      )}
    >
      <div className="size-[72%] rounded-full bg-[#165DFF]/9 dark:bg-[#165DFF]/10" />
    </div>
  );
}

function BookPage() {
  return (
    <>
      <path
        d="M728 297C765 296 805 312 832 357V426C800 395 760 383 718 388Q707 388 708 377L717 307Q718 297 728 297Z"
        fill="url(#splash-page)"
      />
      <g fill="none" stroke="#165DFF" strokeOpacity=".28" strokeWidth="13">
        <path d="M740 325C768 327 792 337 812 354" />
        <path d="M734 358C766 359 795 370 819 392" />
      </g>
    </>
  );
}

function BookAndCap({ className }: { className?: string }) {
  return (
    <svg viewBox="590 130 480 325" className={className}>
      <defs>
        <linearGradient id="splash-blue" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#4A86FF" />
          <stop offset="1" stopColor="#165DFF" />
        </linearGradient>
        <linearGradient id="splash-cap" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#2F70FF" />
          <stop offset="1" stopColor="#0A4BEB" />
        </linearGradient>
        <linearGradient id="splash-page" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#CFE0FF" />
          <stop offset="1" stopColor="#9CC0FF" />
        </linearGradient>
        <linearGradient id="splash-arc" x1="0" y1="1" x2=".5" y2="0">
          <stop stopColor="#165DFF" stopOpacity="0" />
          <stop offset="1" stopColor="#165DFF" stopOpacity=".28" />
        </linearGradient>
      </defs>

      <path
        d="M640 325C645 210 720 141 822 141C868 141 908 156 940 180C905 160 868 152 835 152C735 155 660 225 640 325Z"
        fill="url(#splash-arc)"
      />
      <g fill="#165DFF" fillOpacity=".3">
        <circle cx="612" cy="245" r="9.5" />
        <circle cx="1045" cy="284" r="10" />
      </g>
      <path
        className="splash-star"
        d="M997 187Q1001 208 1022 212Q1001 216 997 238Q993 216 972 212Q993 208 997 187Z"
        fill="#4A86FF"
      />

      <path
        d="M707 315Q693 315 692 328L682 404Q681 419 697 418C745 411 785 415 817 436Q836 452 855 436C887 415 927 411 975 418Q991 419 990 404L980 328Q979 315 965 315Z"
        fill="url(#splash-blue)"
      />
      <BookPage />
      <g transform="matrix(-1 0 0 1 1672 0)">
        <BookPage />
      </g>

      <g className="splash-cap">
        <path d="M792 280V303Q818 322 844 326Q870 322 896 303V280L844 300Z" fill="#0A3FC8" />
        <path
          d="M836 222Q844 218 852 222L936 257Q946 262 936 267L852 298Q844 301 836 298L752 267Q743 262 752 257Z"
          fill="url(#splash-cap)"
        />
        <path d="M933 264V298" stroke="#0A4BEB" strokeWidth="4" />
        <circle cx="933" cy="299" r="5.5" fill="#0A4BEB" />
        <path d="M929 304H937L940 322Q940 327 935 327H931Q926 327 926 322Z" fill="#0A4BEB" />
      </g>
    </svg>
  );
}

export function SplashScreen() {
  return (
    <div
      role="status"
      className="relative flex min-h-svh w-full flex-1 items-center justify-center overflow-hidden bg-white px-6 dark:bg-background"
    >
      <div aria-hidden>
        <CornerCircles className="top-0 left-0 -translate-x-1/2 -translate-y-[61%]" />
        <CornerCircles className="right-0 bottom-0 translate-x-1/2 translate-y-[65%]" />
      </div>

      {/* splash-content: tez yuklanganda miltillamasligi uchun biroz kechikib chiqadi */}
      <div className="splash-content relative flex w-full max-w-[660px] flex-col items-center text-center">
        <div aria-hidden className="contents">
          <BookAndCap className="w-[min(72vw,440px)]" />
          <p className="mt-3 text-[clamp(2rem,9.5vw,4.25rem)] leading-tight font-bold tracking-tight text-[#0B1B55] dark:text-white">
            edu-platform<span className="text-[#165DFF] dark:text-[#4A86FF]">.uz</span>
          </p>
          <p className="mt-1 text-lg text-[#0B1B55]/65 sm:text-[26px] dark:text-white/65">
            Bilim — kelajak kalitidir
          </p>
          <div className="mt-8 h-5 w-full max-w-[540px] overflow-hidden rounded-full bg-[#165DFF]/14 sm:h-7 dark:bg-[#165DFF]/25">
            <div className="splash-bar h-full rounded-full bg-linear-to-b from-[#3D7BFF] to-[#165DFF]" />
          </div>
        </div>
        <p className="mt-5 text-base text-[#0B1B55]/65 sm:text-xl dark:text-white/65">
          Yuklanmoqda...
        </p>
      </div>
    </div>
  );
}
