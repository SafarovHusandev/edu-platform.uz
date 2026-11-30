"use client"

import { useTheme } from "next-themes"
import { Moon, Sun } from "lucide-react"
import { cn } from "@/lib/utils"

// Ikonka `dark:` varianti orqali tanlanadi — hydration'da sakrash bo'lmaydi.
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme()

  return (
    <button
      type="button"
      aria-label="Mavzuni almashtirish"
      title="Yorug' / qorong'i rejim"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className={cn(
        "group relative inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border-[1.5px] border-border bg-card text-secondary-foreground transition-colors outline-none",
        "hover:border-primary/40 hover:bg-primary-soft hover:text-primary",
        "focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
    >
      <Moon
        className={cn(
          "absolute size-[18px] transition-all duration-500 ease-out",
          "scale-100 rotate-0 opacity-100",
          "dark:scale-0 dark:-rotate-90 dark:opacity-0"
        )}
      />
      <Sun
        className={cn(
          "absolute size-[18px] text-amber-400 transition-all duration-500 ease-out",
          "scale-0 rotate-90 opacity-0",
          "dark:scale-100 dark:rotate-0 dark:opacity-100",
          "group-hover:dark:rotate-45"
        )}
      />
    </button>
  )
}
