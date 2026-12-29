"use client"

import { useEffect } from "react"
import { registerSW } from "@/lib/notifications"

export function SWRegister() {
  useEffect(() => {
    registerSW()
  }, [])
  return null
}
