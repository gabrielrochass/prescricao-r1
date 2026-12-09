import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export const toISO = (date: Date) => format(date, 'yyyy-MM-dd')
export const fromISO = (iso: string) => parseISO(`${iso}T00:00:00`)

export const todayISO = () => toISO(new Date())
export const shiftISO = (iso: string, days: number) => toISO(addDays(fromISO(iso), days))

/** Dia e mês, do jeito que o aluno lê numa agenda: 09/12. */
export const dayMonth = (iso: string) => format(fromISO(iso), 'dd/MM')

/** Abreviação do dia da semana, em minúsculas: qua, qui, sex. */
export const weekdayShort = (iso: string) =>
  format(fromISO(iso), 'EEEEEE', { locale: ptBR }).replace('.', '').toLowerCase()

export const dayNumber = (iso: string) => format(fromISO(iso), 'd')

export const longDate = (iso: string) =>
  format(fromISO(iso), "EEEE, d 'de' MMMM", { locale: ptBR })

/** Dias de iso até a referência. Negativo quando a data já passou. */
export const daysUntil = (iso: string, reference = todayISO()) =>
  differenceInCalendarDays(fromISO(iso), fromISO(reference))

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Como a distância até a data é dita na interface, sem tom de cobrança. */
export function whenLabel(days: number): string {
  if (days < 0) return 'em espera'
  if (days === 0) return 'hoje'
  if (days === 1) return 'amanhã'
  return `em ${days} dias`
}

/** Quanto tempo faz desde a data. */
export function sinceLabel(days: number): string {
  if (days <= 0) return 'hoje'
  if (days === 1) return 'há 1 dia'
  return `há ${days} dias`
}
