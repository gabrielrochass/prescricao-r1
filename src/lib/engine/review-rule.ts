/**
 * Régua de revisão.
 *
 * Uma variável decide quando o assunto volta: o acerto do bloco de questões.
 * Duas correções entram depois dela, nesta ordem:
 *
 *   1. acerto repetido — manter a faixa na revisão seguinte sobe um degrau,
 *      porque reter por 30 dias prova mais que reter por 1;
 *   2. ajuste do aluno — ele move a data e o deslocamento fica guardado no assunto.
 */

export type RuleLevel = 'tranquilo' | 'padrao' | 'exigente'

/** Limiar de acerto, do melhor para o pior, com o intervalo de cada um em dias. */
const BASE_BANDS: ReadonlyArray<readonly [number, number]> = [
  [95, 45],
  [85, 30],
  [75, 15],
  [65, 7],
  [50, 3],
  [0, 1],
]

export const LEVELS: Record<RuleLevel, { shift: number; nome: string; desc: string }> = {
  tranquilo: { shift: -5, nome: 'Tranquilo', desc: '5 pontos a menos em cada faixa' },
  padrao: { shift: 0, nome: 'Padrão', desc: 'faixas na referência do mercado' },
  exigente: { shift: 5, nome: 'Exigente', desc: '5 pontos a mais em cada faixa' },
}

/** Teto do avanço por acerto repetido, para o espaçamento não virar inflação. */
export const STREAK_MAX = 2

export const DEFAULT_QUESTIONS = 20
export const DEFAULT_LEVEL: RuleLevel = 'padrao'

export interface Rule {
  level: RuleLevel
  questions: number
}

export const DEFAULT_RULE: Rule = { level: DEFAULT_LEVEL, questions: DEFAULT_QUESTIONS }

/** Os limiares da régua no nível escolhido, sem o piso. */
export function thresholds(level: RuleLevel): number[] {
  const shift = LEVELS[level].shift
  return BASE_BANDS.slice(0, -1).map(([min]) => Math.max(5, Math.min(97, min + shift)))
}

/** A tabela inteira: limiar e intervalo, do melhor para o pior. */
export function bands(level: RuleLevel): Array<[number, number]> {
  const last = BASE_BANDS[BASE_BANDS.length - 1]
  return thresholds(level)
    .map((min, i) => [min, BASE_BANDS[i][1]] as [number, number])
    .concat([[0, last[1]]])
}

export const bandCount = BASE_BANDS.length

export function clampIdx(level: RuleLevel, i: number): number {
  return Math.max(0, Math.min(bands(level).length - 1, i))
}

/** Em que faixa o acerto cai, sem nenhuma correção. */
export function bandIndex(level: RuleLevel, accuracy: number): number {
  return bands(level).findIndex(([min]) => accuracy >= min)
}

export function bandDays(level: RuleLevel, accuracy: number): number {
  return bands(level)[bandIndex(level, accuracy)][1]
}

/**
 * A faixa que a régua sugere, já com o avanço por acerto repetido.
 * A versão crua não é limitada à tabela, para o deslocamento manual do aluno
 * cair sempre no mesmo lugar quando for reaplicado.
 */
export function rawSuggestion(level: RuleLevel, accuracy: number, streak = 0): number {
  return bandIndex(level, accuracy) - streak
}

export function suggestedIndex(level: RuleLevel, accuracy: number, streak = 0): number {
  return clampIdx(level, rawSuggestion(level, accuracy, streak))
}

/** O índice final: faixa, menos o avanço, mais o deslocamento do aluno. */
export function intervalIndex(level: RuleLevel, accuracy: number, shift = 0, streak = 0): number {
  return clampIdx(level, bandIndex(level, accuracy) - streak + shift)
}

export function intervalDays(level: RuleLevel, accuracy: number, shift = 0, streak = 0): number {
  return bands(level)[intervalIndex(level, accuracy, shift, streak)][1]
}

/** Abaixo deste acerto não há retenção a premiar, então o avanço não conta. */
export function keepThreshold(level: RuleLevel): number {
  return bands(level)[3][0]
}

export function spaceThreshold(level: RuleLevel): number {
  return bands(level)[1][0]
}

/** Quantos acertos seguidos o assunto terá depois de registrar este. */
export function nextStreak(
  level: RuleLevel,
  accuracy: number,
  previousAccuracy: number | null,
  streak = 0,
): number {
  if (previousAccuracy === null || accuracy < keepThreshold(level)) return 0
  return bandIndex(level, accuracy) <= bandIndex(level, previousAccuracy)
    ? Math.min(streak + 1, STREAK_MAX)
    : 0
}

/** Reconstrói a contagem a partir do histórico, do mais antigo para o mais novo. */
export function streakFrom(level: RuleLevel, accuracies: number[]): number {
  let n = 0
  for (let i = 1; i < accuracies.length; i++) {
    n = nextStreak(level, accuracies[i], accuracies[i - 1], n)
  }
  return n
}

/** Degraus que ainda restam subir se o acerto se repetir. */
export function climbsLeft(level: RuleLevel, accuracy: number, streak: number): number {
  return accuracy >= keepThreshold(level) ? STREAK_MAX - streak : 0
}

export type Outcome = 'up' | 'keep' | 'down'

/** O rótulo da rodada vem da comparação com o intervalo anterior do assunto. */
export function outcomeOf(
  level: RuleLevel,
  days: number,
  previousDays: number | null,
  accuracy: number,
): Outcome {
  if (previousDays === null) {
    return accuracy >= spaceThreshold(level) ? 'up' : accuracy >= keepThreshold(level) ? 'keep' : 'down'
  }
  return days > previousDays ? 'up' : days === previousDays ? 'keep' : 'down'
}

export interface Projection {
  /** Dias contados a partir de hoje. */
  cumulativeDays: number
  /** O intervalo daquela revisão isolada. */
  intervalDays: number
}

/**
 * Previsão, não promessa: supõe que o acerto se repita, e por isso sobe um degrau
 * a cada rodada até gastar os degraus que restam.
 */
export function project(level: RuleLevel, index: number, climbs: number, count = 3): Projection[] {
  const table = bands(level)
  const out: Projection[] = []
  let i = clampIdx(level, index)
  let left = climbs
  let cumulative = 0
  for (let k = 0; k < count; k++) {
    const days = table[i][1]
    cumulative += days
    out.push({ cumulativeDays: cumulative, intervalDays: days })
    if (left > 0) {
      i = Math.max(0, i - 1)
      left--
    }
  }
  return out
}

/** A faixa escrita por extenso, como aparece na régua e no detalhe do assunto. */
export function bandRange(level: RuleLevel, i: number): string {
  const table = bands(level)
  if (i === 0) return `${table[0][0]}% ou mais`
  if (i === table.length - 1) return `abaixo de ${table[i - 1][0]}%`
  return `${table[i][0]} a ${table[i - 1][0] - 1}%`
}

/** As duas melhores faixas em teal, as do meio em âmbar, a pior em terracota. */
export function bandTone(i: number): 'space' | 'hold' | 'down' {
  return i < 2 ? 'space' : i < 4 ? 'hold' : 'down'
}

const decimal = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',')

/** O limiar da faixa convertido em acertos do bloco, com o número exato. */
export function bandHits(level: RuleLevel, i: number, questions: number): string {
  const t = thresholds(level)
  return i === t.length
    ? `abaixo de ${decimal((t[i - 1] * questions) / 100)}`
    : `a partir de ${decimal((t[i] * questions) / 100)}`
}

export interface RuleResult {
  accuracy: number
  index: number
  intervalDays: number
  streak: number
  climbs: number
  outcome: Outcome
}

/** Tudo o que a régua decide sobre uma rodada registrada. */
export function applyRule(params: {
  rule: Rule
  done: number
  correct: number
  previousAccuracy: number | null
  streak: number
  shift: number
}): RuleResult {
  const { rule, done, correct, previousAccuracy, streak, shift } = params
  const level = rule.level
  const accuracy = done > 0 ? Math.round((correct / done) * 100) : 0
  const nextS = nextStreak(level, accuracy, previousAccuracy, streak)
  const index = intervalIndex(level, accuracy, shift, nextS)
  const days = bands(level)[index][1]
  const previousDays =
    previousAccuracy === null ? null : intervalDays(level, previousAccuracy, shift, streak)
  return {
    accuracy,
    index,
    intervalDays: days,
    streak: nextS,
    climbs: climbsLeft(level, accuracy, nextS),
    outcome: outcomeOf(level, days, previousDays, accuracy),
  }
}
