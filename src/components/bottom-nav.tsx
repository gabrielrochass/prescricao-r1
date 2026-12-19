"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { AlignLeft, Plus, Calendar, Rows3, SlidersHorizontal } from "lucide-react"

const TABS = [
  { href: "/hoje", label: "Hoje", icon: AlignLeft },
  { href: "/calendario", label: "Mês", icon: Calendar },
  { href: "/registrar", label: "Registrar", icon: Plus, center: true },
  { href: "/assuntos", label: "Assuntos", icon: Rows3 },
  { href: "/regua", label: "Régua", icon: SlidersHorizontal },
] as const

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-lg items-stretch">
        {TABS.map(({ href, label, icon: Icon, ...rest }) => {
          const active = pathname?.startsWith(href)
          const isCenter = "center" in rest && rest.center

          if (isCenter) {
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="touch-target relative flex flex-1 flex-col items-center justify-center gap-0.5"
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-full -mt-4 ring-4 ring-paper ${
                    active ? "bg-trace" : "bg-trace"
                  }`}
                >
                  <Icon className="h-5 w-5 text-white" strokeWidth={2.5} />
                </span>
                <span className={`text-[10px] ${active ? "font-semibold text-trace" : "text-muted"}`}>
                  {label}
                </span>
              </Link>
            )
          }

          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className="touch-target relative flex flex-1 flex-col items-center justify-center gap-1"
            >
              {active && <span className="absolute top-0 h-[2px] w-8 rounded-full bg-trace" />}
              <Icon className={`h-5 w-5 ${active ? "text-trace" : "text-muted"}`} />
              <span className={`text-[10px] ${active ? "font-semibold text-trace" : "text-muted"}`}>
                {label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
