import { FileDown, Phone, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SUPER_TEACHER_MODULES } from '@/components/super-teacher/modules';
import { CONTACT_PHONE, CONTACT_PHONE_LABEL, CONTACT_TELEGRAM_URL } from '@/lib/config';
import { cn } from '@/lib/utils';

const FEATURED = ['live-quiz', 'zakovat', 'typing', 'lessons'];
const featuredModules = FEATURED.flatMap(
  (key) => SUPER_TEACHER_MODULES.find((m) => m.key === key) ?? []
);
const smallModules = SUPER_TEACHER_MODULES.filter(
  (m) => m.status === 'ready' && !FEATURED.includes(m.key)
);

const DEMO_PLAYERS = [
  { name: 'Malika', score: 940, width: 'w-full' },
  { name: 'Jasur', score: 870, width: 'w-[92%]' },
  { name: 'Diyora', score: 720, width: 'w-[76%]' },
];

// Doska asboblari vitrinasi: nom va tavsiflar Super-ustoz modullaridan olinadi
export function LandingTeacherTools() {
  return (
    <section className="mx-auto max-w-300 px-4 pt-6 pb-14 sm:px-6">
      <div className="mb-6">
        <h2 className="font-heading text-2xl font-semibold sm:text-[28px]">
          Darsni jonlantiradigan doska asboblari
        </h2>
        <p className="mt-1.5 text-muted-foreground">
          O&apos;qituvchi doskada ochadi, butun sinf qatnashadi.
        </p>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Dekorativ demo: jonli viktorina doskada */}
        <div
          aria-hidden
          className="flex flex-col justify-between gap-6 rounded-3xl bg-admin p-6 text-admin-foreground sm:p-8"
        >
          <div>
            <p className="text-sm font-medium opacity-70">Jonli viktorina · namuna</p>
            <p className="mt-2 font-heading text-xl leading-snug font-semibold sm:text-2xl">
              Quyosh tizimidagi eng katta sayyora qaysi?
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {['Mars', 'Yupiter', 'Saturn', 'Venera'].map((option) => (
              <div
                key={option}
                className={cn(
                  'rounded-[14px] px-4 py-3.5 font-semibold',
                  option === 'Yupiter' ? 'bg-success text-success-foreground' : 'bg-white/12'
                )}
              >
                {option}
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            {DEMO_PLAYERS.map((p) => (
              <div key={p.name} className="flex items-center gap-3 text-sm font-semibold">
                <span className="w-14 shrink-0">{p.name}</span>
                <span className="h-2.5 flex-1 rounded-full bg-white/12">
                  <span className={cn('block h-full rounded-full bg-gold', p.width)} />
                </span>
                <span className="w-9 text-right tabular-nums">{p.score}</span>
              </div>
            ))}
          </div>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {featuredModules.map((m) => (
            <li key={m.key} className="rounded-[20px] border border-border bg-card p-5">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                <m.icon className="size-5.5" />
              </span>
              <h3 className="mt-3 text-[19px] font-bold">{m.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
                {m.description}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <ul className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-[15px] font-semibold">
        {smallModules.map((m) => (
          <li key={m.key} className="flex items-center gap-2">
            <m.icon className="size-4.5 text-primary" /> {m.title}
          </li>
        ))}
      </ul>
    </section>
  );
}

const DEMO_CLASSES = [
  { label: '9-A', active: '24/26', score: 84 },
  { label: '8-B', active: '21/25', score: 76 },
  { label: '7-A', active: '15/24', score: 58 },
];

export function LandingSchools() {
  return (
    <section id="maktablar" className="mx-auto max-w-300 scroll-mt-20 px-4 pt-6 pb-14 sm:px-6">
      <div className="grid gap-8 rounded-[28px] border border-primary/20 bg-primary-soft p-6 sm:p-10 lg:grid-cols-2 lg:items-center lg:gap-12">
        <div>
          <h2 className="font-heading text-2xl leading-snug font-semibold sm:text-[30px]">
            Xususiy maktabingizda sinab ko&apos;ring
          </h2>
          <p className="mt-3 text-base leading-relaxed text-secondary-foreground">
            Testlar, jonli darslar, ota-ona nazorati va direktor hisoboti bitta platformada. Demo
            paytida imkoniyatlarni ko&apos;rsatamiz va maktabingizga oid savollarga javob beramiz.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              size="lg"
              className="h-[52px] px-6 text-base"
              render={
                <a href={CONTACT_TELEGRAM_URL} target="_blank" rel="noreferrer" />
              }
            >
              <Send className="size-4.5" /> Demo so&apos;rash
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-[52px] bg-card px-6 text-base"
              render={<a href={`tel:${CONTACT_PHONE}`} />}
            >
              <Phone className="size-4.5" /> {CONTACT_PHONE_LABEL}
            </Button>
          </div>
        </div>

        {/* Dekorativ demo: direktor hisoboti */}
        <div aria-hidden className="rounded-3xl border border-border bg-card p-5 shadow-lg sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-bold">Sinflar bo&apos;yicha</p>
              <p className="text-sm text-muted-foreground">Namuna hisobot</p>
            </div>
            <span className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold">
              <FileDown className="size-4" /> Excel
            </span>
          </div>
          <div className="mt-4 divide-y divide-border">
            {DEMO_CLASSES.map((c) => (
              <div key={c.label} className="flex items-center justify-between gap-4 py-3.5">
                <span className="w-12 font-semibold">{c.label}</span>
                <span className="text-sm text-muted-foreground">{c.active} faol</span>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-1 text-sm font-bold tabular-nums',
                    c.score >= 70
                      ? 'bg-success-soft text-success'
                      : 'bg-gold-soft text-gold-foreground'
                  )}
                >
                  {c.score}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
