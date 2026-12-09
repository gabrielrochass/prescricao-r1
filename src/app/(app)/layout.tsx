import { Suspense } from "react"
import { BottomNav } from "@/components/bottom-nav"

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-24 pt-5">{children}</main>
      <Suspense>
        <BottomNav />
      </Suspense>
    </>
  )
}
