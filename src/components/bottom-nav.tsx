"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { AlignLeft, Plus, Rows3, BookOpen } from "lucide-react"

const TABS = [
  { href: "/hoje", label: "Hoje", icon: AlignLeft },
  { href: "/registrar", label: "Registrar", icon: Plus },
  { href: "/grade", label: "Grade", icon: BookOpen },
  { href: "/assuntos", label: "Assuntos", icon: Rows3 },
] as const

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-lg items-stretch">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname?.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className="touch-target relative flex flex-1 flex-col items-center justify-center gap-1"
            >
              {active && <span className="absolute top-0 h-[2px] w-10 rounded-full bg-trace" />}
              <Icon className={`h-5 w-5 ${active ? "text-trace" : "text-muted"}`} />
              <span className={`text-[11px] ${active ? "font-semibold text-trace" : "text-muted"}`}>
                {label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
