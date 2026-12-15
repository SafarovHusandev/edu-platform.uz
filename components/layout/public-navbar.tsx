'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  Gamepad2,
  Keyboard,
  LayoutDashboard,
  Menu,
  PartyPopper,
  X,
} from 'lucide-react';
import { BrandMark } from '@/components/layout/brand-mark';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenu } from '@/components/layout/user-menu';
import { useAuthStore } from '@/store/auth-store';
import { ROLE_HOME } from '@/lib/roles';
import { cn } from '@/lib/utils';

// Ochiq sahifalar sarlavhasi (edu-platform-dizayn: PHeader)
const LINKS = [
  { label: 'Kurslar', href: '/courses' },
  { label: 'Kitoblar', href: '/books' },
  { label: 'Mukofotlar', href: '/rewards' },
  { label: 'Premium', href: '/premium' },
  { label: 'Sertifikat tekshirish', href: '/certificates/verify' },
];

// Jonli o'yinlar: kompyuter xonasida PIN bilan kirish uchun ochiq sahifalar.
const LIVE_GAMES = [
  {
    label: 'Jonli viktorina',
    hint: 'Savollarga tez javob bering',
    href: '/live',
    icon: PartyPopper,
  },
  {
    label: 'Tez yoz',
    hint: "Matnni tez va to'g'ri yozing",
    href: '/typing',
    icon: Keyboard,
  },
] as const;

const liveButtonClass =
  'group inline-flex items-center gap-2 rounded-xl border-[1.5px] border-primary/40 bg-primary-soft font-semibold whitespace-nowrap text-primary outline-none transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:border-primary data-popup-open:bg-primary data-popup-open:text-primary-foreground';

// Oddiy havolalardan ajralib turishi uchun alohida — ramkali tugma, "jonli" nuqtasi bilan.
// Bosilganda o'yinlar ro'yxati ochiladi.
function LiveGamesMenu({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={compact ? "Jonli o'yinlar" : undefined}
        className={cn(liveButtonClass, compact ? 'size-10 justify-center' : 'h-10 px-3', className)}
      >
        {compact ? (
          <span className="relative">
            <Gamepad2 className="size-5" />
            <span className="absolute -top-0.5 -right-0.5 flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-destructive opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-destructive" />
            </span>
          </span>
        ) : (
          <>
            Jonli o&apos;yin
            <ChevronDown className="size-4 transition-transform group-data-popup-open:rotate-180" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-2xl p-1.5">
        {LIVE_GAMES.map((game) => (
          <DropdownMenuItem
            key={game.href}
            render={<Link href={game.href} />}
            className="gap-3 rounded-xl px-2 py-2 focus:bg-muted"
          >
            <span className="flex size-9 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
              <game.icon className="size-4.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">{game.label}</span>
              <span className="block truncate text-xs text-muted-foreground">{game.hint}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PublicNavbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const user = useAuthStore((s) => s.user);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-300 items-center gap-6 px-4 py-3.5 sm:px-6">
        <BrandMark className="[&>span:last-child]:text-lg" />

        <nav aria-label="Asosiy" className="hidden min-w-0 flex-1 gap-1 text-[15px] lg:flex">
          {LINKS.map((link) => {
            const active = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'rounded-[10px] px-3 py-2 font-semibold whitespace-nowrap transition-colors',
                  active
                    ? 'bg-primary-soft text-primary'
                    : 'text-secondary-foreground hover:bg-muted'
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <LiveGamesMenu className="hidden xl:inline-flex" />
          <LiveGamesMenu compact className="xl:hidden" />
          <ThemeToggle />
          {user ? (
            <>
              <Button
                size="lg"
                className="hidden sm:flex"
                aria-label="Boshqaruv paneli"
                render={<Link href={ROLE_HOME[user.role]} />}
              >
                <LayoutDashboard className="size-4" />
                <span className="hidden xl:inline">Boshqaruv paneli</span>
              </Button>
              <UserMenu />
            </>
          ) : (
            <div className="hidden gap-2.5 sm:flex">
              <Button size="lg" variant="outline" render={<Link href="/login" />}>
                Kirish
              </Button>
              <Button size="lg" render={<Link href="/register" />}>
                Ro&apos;yxatdan o&apos;tish
              </Button>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menyu"
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <nav className="flex flex-col gap-1 border-t border-border bg-card px-4 py-3 lg:hidden">
          {LINKS.map((link) => {
            const active = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={cn(
                  'rounded-xl px-3 py-2.5 font-semibold',
                  active ? 'bg-primary-soft text-primary' : 'hover:bg-muted'
                )}
              >
                {link.label}
              </Link>
            );
          })}
          <Link
            href="/donate"
            onClick={() => setOpen(false)}
            className="rounded-xl px-3 py-2.5 font-semibold text-gold-foreground hover:bg-gold-soft"
          >
            Homiylik
          </Link>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {LIVE_GAMES.map((game) => (
              <Link
                key={game.href}
                href={game.href}
                onClick={() => setOpen(false)}
                className={cn(liveButtonClass, 'h-10 justify-center px-3')}
              >
                <game.icon className="size-4" />
                {game.label}
              </Link>
            ))}
          </div>

          <div className="mt-2 flex gap-2 border-t border-border pt-3">
            {user ? (
              <Button
                className="flex-1"
                render={<Link href={ROLE_HOME[user.role]} onClick={() => setOpen(false)} />}
              >
                <LayoutDashboard className="size-4" /> Boshqaruv paneli
              </Button>
            ) : (
              <>
                <Button variant="outline" className="flex-1" render={<Link href="/login" />}>
                  Kirish
                </Button>
                <Button className="flex-1" render={<Link href="/register" />}>
                  Ro&apos;yxatdan o&apos;tish
                </Button>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
