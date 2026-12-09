"use client"

import { useSyncExternalStore } from 'react'
import { todayISO } from './dates'

const subscribe = () => () => {}

/**
 * A data de hoje só existe no cliente. No prerender ela ainda não foi decidida,
 * então o servidor devolve null e a tela espera o primeiro render do navegador.
 */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, todayISO, () => null)
}
