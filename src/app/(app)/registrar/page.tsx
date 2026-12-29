"use client"

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Check, ChevronRight, Pause, Play, RotateCcw, Search, Timer } from "lucide-react"
import { BottomSheet } from "@/components/mr1/bottom-sheet"
import { Dial } from "@/components/mr1/dial"
import { Gauge } from "@/components/mr1/gauge"
import { RuleSheet } from "@/components/mr1/rule-sheet"
import { Timeline, stepName } from "@/components/mr1/timeline"
import { getGradeLessons } from "@/lib/db/grade-lessons"
import { getRule, setRuleLevel } from "@/lib/db/rule"
import {
  getSubject,
  getSubjects,
  lastLogOf,
  recalcAll,
  saveStudy,
  setIntervalIndex,
} from "@/lib/db/subjects"
import {
  bandIndex,
  bandRange,
  bands,
  climbsLeft,
  DEFAULT_RULE,
  intervalIndex,
  nextStreak,
  suggestedIndex,
  type Rule,
  type RuleLevel,
  type RuleResult,
} from "@/lib/engine/review-rule"
import type { GradeLesson, Subject } from "@/lib/types"
import { LoadError, errorMessage } from "@/components/mr1/load-error"
import { playCheck } from "@/lib/sounds"
import { dayMonth, plural, shiftISO, todayISO, weekdayShort } from "@/lib/dates"

const PRESETS = [10, 15, 20, 30, 40]

export default function RegistrarPage() {
  return (
    <Suspense fallback={<p className="pt-8 text-center text-[13px] text-muted">Carregando…</p>}>
      <Registrar />
    </Suspense>
  )
}

function Registrar() {
  const router = useRouter()
  const params = useSearchParams()
  const presetId = params.get("assunto")
  const presetLessonId = params.get("lesson")

  const [rule, setRule] = useState<Rule>(DEFAULT_RULE)
  const [lessons, setLessons] = useState<GradeLesson[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [picking, setPicking] = useState(true)
  const [search, setSearch] = useState("")
  const [subject, setSubject] = useState<Subject | null>(null)
  const [lesson, setLesson] = useState<GradeLesson | null>(null)
  const [freeName, setFreeName] = useState("")

  const [done, setDone] = useState(DEFAULT_RULE.questions)
  const [correct, setCorrect] = useState(Math.round(DEFAULT_RULE.questions * 0.75))
  const [loggedOn, setLoggedOn] = useState("") // yyyy-MM-dd, empty = today
  const [onlyWatched, setOnlyWatched] = useState(false) // "só assisti a aula"

  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<{ subject: Subject; result: RuleResult } | null>(null)
  const [sheet, setSheet] = useState<"rule" | "why" | "adjust" | null>(null)

  // Timer
  const [timerRunning, setTimerRunning] = useState(false)
  const [timerSeconds, setTimerSeconds] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const startTimer = useCallback(() => {
    if (timerRef.current) return
    setTimerRunning(true)
    timerRef.current = setInterval(() => setTimerSeconds((s) => s + 1), 1000)
  }, [])

  const pauseTimer = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    setTimerRunning(false)
  }, [])

  const resetTimer = useCallback(() => {
    pauseTimer()
    setTimerSeconds(0)
  }, [pauseTimer])

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current) }, [])

  const timerMinutes = Math.floor(timerSeconds / 60)
  const formatTimer = `${String(Math.floor(timerSeconds / 60)).padStart(2, "0")}:${String(timerSeconds % 60).padStart(2, "0")}`

  useEffect(() => {
    let active = true
    Promise.all([
      getRule(),
      getGradeLessons(),
      getSubjects(),
      presetId ? getSubject(presetId) : Promise.resolve(null),
    ])
      .then(([currentRule, allLessons, allSubjects, preset]) => {
        if (!active) return
        setRule(currentRule)
        setLessons(allLessons)
        setSubjects(allSubjects)
        setDone(currentRule.questions)
        setCorrect(Math.round(currentRule.questions * 0.75))
        setLoggedOn(todayISO())

        if (preset) {
          // Came from ?assunto=<subject_id>
          setSubject(preset)
          setPicking(false)
        } else if (presetLessonId) {
          // Came from ?lesson=<grade_lesson_id> (Grade page link)
          const matchedLesson = allLessons.find((l) => l.id === presetLessonId)
          if (matchedLesson) {
            // Check if already tracked as a subject
            const existing = allSubjects.find((s) => s.grade_lesson_id === presetLessonId)
            if (existing) {
              setSubject(existing)
            } else {
              setLesson(matchedLesson)
            }
            setPicking(false)
          }
        }

        setLoading(false)
      })
      .catch((e: unknown) => {
        if (!active) return
        setError(errorMessage(e))
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [presetId, presetLessonId])

  const trackedByLesson = useMemo(() => {
    const map = new Map<string, Subject>()
    subjects.forEach((s) => {
      if (s.grade_lesson_id) map.set(s.grade_lesson_id, s)
    })
    return map
  }, [subjects])

  const name = subject?.name ?? lesson?.name ?? freeName
  const area = subject?.big_area ?? lesson?.big_area ?? null
  const source = subject?.source ?? (lesson ? "grade" : "livre")
  const step = subject?.step ?? 0
  const shift = subject?.shift_levels ?? 0

  const accuracy = done > 0 ? Math.round((correct / done) * 100) : 0
  const last = subject ? lastLogOf(subject) : null
  const streak = nextStreak(rule.level, accuracy, last ? last.accuracy : null, subject?.streak ?? 0)
  const index = intervalIndex(rule.level, accuracy, shift, streak)
  const climbs = climbsLeft(rule.level, accuracy, streak)
  const preview = bands(rule.level)[index][1]

  async function changeLevel(level: RuleLevel) {
    const next = { ...rule, level }
    setRule(next)
    await setRuleLevel(level)
    await recalcAll(next)
    setSheet(null)
  }

  async function save() {
    if (!name.trim() || saving) return
    setSaving(true)
    pauseTimer()
    const result = await saveStudy({
      rule,
      subjectId: subject?.id ?? null,
      name: name.trim(),
      bigArea: area,
      source,
      gradeLessonId: subject?.grade_lesson_id ?? lesson?.id ?? null,
      done: onlyWatched ? 0 : done,
      correct: onlyWatched ? 0 : correct,
      loggedOn: loggedOn || undefined,
      needsQuestions: onlyWatched,
      durationMinutes: timerMinutes > 0 ? timerMinutes : undefined,
    })
    setSaved(result)
    playCheck()
  }

  if (error) return <LoadError message={error} />
  if (loading) return <p className="pt-8 text-center text-[13px] text-muted">Carregando…</p>

  if (saved) {
    return (
      <SavedView
        rule={rule}
        saved={saved}
        onAdjust={() => setSheet("adjust")}
        onWhy={() => setSheet("why")}
        sheet={sheet}
        closeSheet={() => setSheet(null)}
        onPick={async (i) => {
          const updated = await setIntervalIndex(saved.subject, saved.result.accuracy, i, rule)
          setSaved({
            subject: updated,
            result: { ...saved.result, index: i, intervalDays: bands(rule.level)[i][1] },
          })
          setSheet(null)
        }}
        onAgain={() => {
          setSaved(null)
          setSubject(null)
          setLesson(null)
          setFreeName("")
          setPicking(true)
          setDone(rule.questions)
          setCorrect(Math.round(rule.questions * 0.75))
          router.replace("/registrar")
        }}
      />
    )
  }

  if (picking) {
    const query = search.trim().toLowerCase()
    const matches = lessons.filter(
      (l) => !query || l.name.toLowerCase().includes(query) || l.big_area.toLowerCase().includes(query),
    )
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h1 className="text-xl font-semibold tracking-[-0.025em]">Escolher assunto</h1>
          <Link href="/hoje" className="text-[13px] text-muted">
            Cancelar
          </Link>
        </div>

        <label className="panel flex items-center gap-2.5 px-3.5 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar na grade ou escrever um tema livre"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </label>

        {search.trim() && (
          <button
            type="button"
            onClick={() => {
              setFreeName(search.trim())
              setLesson(null)
              setSubject(null)
              setPicking(false)
            }}
            className="panel flex items-center gap-3 px-4 py-3.5 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                Estudar &ldquo;{search.trim()}&rdquo;
              </span>
              <span className="text-xs text-muted">estudo livre, fora da grade</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
          </button>
        )}

        <p className="px-1 text-xs text-muted">
          {query
            ? `${plural(matches.length, "aula encontrada", "aulas encontradas")} na grade do EMR`
            : `Grade do EMR completa, ${plural(lessons.length, "aula", "aulas")}`}
        </p>

        <div className="panel overflow-hidden">
          {matches.map((l, i) => {
            const tracked = trackedByLesson.get(l.id)
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  setSubject(tracked ?? null)
                  setLesson(l)
                  setFreeName("")
                  setPicking(false)
                }}
                className={`flex w-full items-center gap-3 px-4 py-3.5 text-left ${i ? "hairline" : ""}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{l.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {l.big_area}
                    {tracked ? `, ${stepName(tracked.step)}` : ", primeiro registro"}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </button>
            )
          })}
          {matches.length === 0 && (
            <p className="px-4 py-5 text-[13px] text-muted">
              Nenhuma aula da grade com esse nome. Você pode registrar como estudo livre.
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-semibold tracking-[-0.025em]">Registrar</h1>
        <Link href="/hoje" className="text-[13px] text-muted">
          Cancelar
        </Link>
      </div>

      <button
        type="button"
        onClick={() => setPicking(true)}
        className="panel flex w-full items-center gap-3 p-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold tracking-[-0.015em]">
            {name || "Escolher assunto"}
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted">
            {[
              area,
              source === "grade" ? "aula da grade" : "estudo livre",
              subject ? stepName(step) : "primeiro registro",
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
      </button>

      {/* Date + "só assisti" */}
      <label className="panel flex items-center justify-between px-4 py-3 cursor-pointer active:scale-[0.98]">
        <span className="text-[13px] text-muted">Quando estudou?</span>
        <input
          type="date"
          value={loggedOn}
          max={todayISO()}
          onChange={(e) => setLoggedOn(e.target.value)}
          className="text-[13px] font-semibold bg-transparent border-none text-right cursor-pointer"
        />
      </label>

      {/* Timer */}
      <div className="panel flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <Timer className="h-4 w-4 text-muted" />
          <span className="text-[13px]">Cronômetro</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`mono text-[17px] font-semibold tabular-nums ${timerRunning ? "text-trace" : ""}`}>
            {formatTimer}
          </span>
          {timerSeconds > 0 && !timerRunning && (
            <button onClick={resetTimer} className="p-1 text-muted active:scale-95">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={timerRunning ? pauseTimer : startTimer}
            className={`h-8 w-8 rounded-lg flex items-center justify-center active:scale-95 ${
              timerRunning ? "bg-hold-soft text-hold" : "bg-trace-soft text-trace"
            }`}
          >
            {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setOnlyWatched(!onlyWatched)}
        className={`panel flex w-full items-center gap-3 px-4 py-3 text-left ${onlyWatched ? "border-trace" : ""}`}
      >
        <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${onlyWatched ? "border-trace bg-trace" : "border-line"}`}>
          {onlyWatched && <Check className="h-3 w-3 text-white" />}
        </span>
        <span className="flex-1">
          <span className="text-[13px] font-medium">Só assisti a aula</span>
          <span className="block text-[11px] text-muted">Lembrete para fazer questões amanhã</span>
        </span>
      </button>

      {!onlyWatched && (
      <div className="panel p-4">
        <div className="flex gap-3">
          <Dial
            label="Questões feitas"
            value={done}
            hint={`sugerido ${rule.questions}`}
            onChange={(d) => {
              const next = Math.max(1, Math.min(200, done + d))
              setDone(next)
              setCorrect((c) => Math.min(c, next))
            }}
          />
          <Dial
            label="Acertos"
            value={correct}
            hint={plural(done - correct, "erro", "erros")}
            onChange={(d) => setCorrect(Math.max(0, Math.min(done, correct + d)))}
          />
        </div>
        <div className="mt-3.5 flex gap-1.5">
          {PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => {
                setDone(n)
                setCorrect((c) => Math.min(c, n))
              }}
              className={`mono flex-1 rounded-lg border py-1.5 text-xs font-semibold ${
                done === n ? "border-ink bg-ink text-paper" : "border-line"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      )}

      {!onlyWatched && (
      <div className="panel p-4">
        <p className="text-xs text-muted">Acerto nesta rodada</p>
        <div className="my-2 mb-4">
          <span className="mono text-[50px] font-semibold leading-none tracking-[-0.04em]">
            {accuracy}
            <span className="text-2xl">%</span>
          </span>
        </div>
        <Gauge accuracy={accuracy} level={rule.level} />

        <div className="hairline mt-4" />
        <div className="mb-0.5 mt-3.5 flex items-baseline justify-between">
          <span className="text-xs text-muted">Próximas revisões</span>
          <button type="button" className="text-xs font-semibold text-trace" onClick={() => setSheet("rule")}>
            Ajustar
          </button>
        </div>
        <p className="mb-3.5 text-[11px] leading-[1.5] text-muted">
          Só a primeira data fica marcada. As seguintes são previsão: cada revisão recalcula a
          próxima pelo acerto daquela rodada.
        </p>
        <Timeline level={rule.level} index={index} climbs={climbs} fromStep={subject ? step + 1 : 0} />
      </div>
      )}

      {onlyWatched && (
        <div className="panel p-4 text-center">
          <p className="text-[13px] text-muted">Sem questões desta vez.</p>
          <p className="text-[11px] text-muted mt-1">A revisão volta amanhã com lembrete para fazer questões.</p>
        </div>
      )}

      <button
        type="button"
        onClick={save}
        disabled={!name.trim() || saving}
        className="rounded-xl bg-trace py-3.5 text-[15px] font-semibold text-white disabled:opacity-40"
      >
        {saving ? "Salvando…" : "Salvar registro"}
      </button>
      <p className="sr-only">A revisão fica marcada para {plural(preview, "dia", "dias")}.</p>

      {sheet === "rule" && (
        <RuleSheet rule={rule} onLevel={changeLevel} onClose={() => setSheet(null)} />
      )}
    </div>
  )
}

function SavedView({
  rule,
  saved,
  sheet,
  onAdjust,
  onWhy,
  onPick,
  onAgain,
  closeSheet,
}: {
  rule: Rule
  saved: { subject: Subject; result: RuleResult }
  sheet: "rule" | "why" | "adjust" | null
  onAdjust: () => void
  onWhy: () => void
  onPick: (index: number) => void
  onAgain: () => void
  closeSheet: () => void
}) {
  const { subject, result } = saved
  const first = (subject.logs?.length ?? 0) <= 1
  const verdict = first
    ? "Assunto adicionado"
    : result.outcome === "up"
      ? "Espaçou a revisão"
      : result.outcome === "keep"
        ? "Manteve o intervalo"
        : "Aproximou a revisão"

  const table = bands(rule.level)
  const suggested = suggestedIndex(rule.level, result.accuracy, subject.streak)
  const current = intervalIndex(rule.level, result.accuracy, subject.shift_levels, subject.streak)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center pt-3 text-center">
        <span className="animate-seal">
          <svg viewBox="0 0 64 64" className="h-16 w-16" aria-hidden>
            <circle cx="32" cy="32" r="30" fill="var(--trace)" />
            <path
              d="M19 33.5 28 42l17-19"
              fill="none"
              stroke="#fff"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <h1 className="animate-rise mt-3 text-xl font-semibold tracking-[-0.025em]">Registro salvo</h1>
        <p className="animate-rise mt-0.5 max-w-full truncate text-[13px] text-muted">{subject.name}</p>
      </div>

      <div className="animate-rise panel p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs text-muted">Acerto nesta rodada</span>
          <span className="rounded-md bg-trace-soft px-[7px] py-[3px] text-[11.5px] font-semibold text-trace">
            {verdict}
          </span>
        </div>
        <div className="mb-3.5 flex items-baseline gap-2.5">
          <span className="mono text-[44px] font-semibold leading-none tracking-[-0.04em]">
            {result.accuracy}
            <span className="text-[22px]">%</span>
          </span>
        </div>
        <Gauge accuracy={result.accuracy} level={rule.level} />
      </div>

      <div className="animate-rise panel p-4">
        <div className="flex items-baseline justify-between">
          <p className="text-xs text-muted">Próxima revisão</p>
          <button type="button" className="text-xs font-semibold text-trace" onClick={onAdjust}>
            Mudar a data
          </button>
        </div>
        <div className="mb-1 mt-1.5 flex items-baseline gap-2.5">
          <span className="mono text-[34px] font-semibold tracking-[-0.03em]">
            {dayMonth(subject.next_date)}
          </span>
          <span className="text-[13px] text-muted">
            em {plural(result.intervalDays, "dia", "dias")}
            {subject.shift_levels ? ", ajustada por você" : ""}
          </span>
        </div>
        {result.streak > 0 && (
          <p className="mt-0.5 text-xs leading-[1.5] text-trace">
            Você manteve esse nível de acerto {result.streak + 1} vezes seguidas, então a revisão foi
            mais espaçada: de {table[bandIndex(rule.level, result.accuracy)][1]} para{" "}
            {result.intervalDays} dias.
          </p>
        )}
        <div className="hairline mt-3.5" />
        <p className="mt-3 text-xs leading-[1.6] text-muted">
          Só esta data fica marcada. As revisões seguintes são calculadas uma de cada vez, a partir
          dos acertos que você fizer em cada uma delas.
        </p>
        <button
          type="button"
          onClick={onWhy}
          className="hairline mt-3 flex w-full items-center justify-between pt-3"
        >
          <span className="text-[13px] font-semibold text-trace">Como essa data foi calculada</span>
          <ChevronRight className="h-4 w-4 text-trace" />
        </button>
      </div>

      <Link
        href="/hoje"
        className="rounded-xl bg-trace py-3.5 text-center text-[15px] font-semibold text-white"
      >
        Voltar para Hoje
      </Link>
      <button
        type="button"
        onClick={onAgain}
        className="panel py-3.5 text-center text-[15px] font-semibold"
      >
        Registrar outro estudo
      </button>

      {sheet === "why" && (
        <BottomSheet title={`Como ${dayMonth(subject.next_date)} foi calculada`} onClose={closeSheet}>
          <div className="my-5">
            <Gauge accuracy={result.accuracy} level={rule.level} />
          </div>
          <div className="panel overflow-hidden">
            <Row label="Acerto nesta rodada" value={`${result.accuracy}%`} />
            <Row
              label="Faixa de acerto"
              value={bandRange(rule.level, bandIndex(rule.level, result.accuracy))}
              divider
            />
            <Row
              label="Intervalo da faixa"
              value={plural(table[bandIndex(rule.level, result.accuracy)][1], "dia", "dias")}
              divider
            />
            <Row
              label="Acerto repetido"
              value={
                result.streak
                  ? `sobe ${plural(result.streak, "degrau", "degraus")}`
                  : "não se aplica"
              }
              divider
            />
            <Row
              label="Intervalo aplicado"
              value={plural(result.intervalDays, "dia", "dias")}
              divider
              strong
            />
          </div>
          <p className="mt-4 text-[13px] leading-[1.6] text-muted">
            Nada mais entra na conta. Sem esforço percebido, sem peso de incidência, sem teto por
            categoria: só o seu acerto nesta rodada e quantas rodadas seguidas você sustentou essa
            faixa.
          </p>
        </BottomSheet>
      )}

      {sheet === "adjust" && (
        <BottomSheet title="Quando revisar" onClose={closeSheet}>
          <p className="text-[13px] leading-[1.55] text-muted">
            A régua sugere pelo seu acerto, mas quem conhece o assunto é você. O que escolher aqui
            vale também para as próximas revisões deste tema.
          </p>
          <div className="panel mt-4 overflow-hidden">
            {table.map(([, days], i) => {
              const date = shiftISO(todayISO(), days)
              const on = i === current
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onPick(i)}
                  className={`flex w-full items-center gap-3 px-4 py-3.5 text-left ${i ? "hairline" : ""}`}
                >
                  <span
                    className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                      on ? "border-trace bg-trace text-white" : "border-line"
                    }`}
                  >
                    {on && <Check className="h-3 w-3" />}
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold">
                      {dayMonth(date)}, {weekdayShort(date)}
                    </span>
                    <span className="text-xs text-muted">
                      em {plural(days, "dia", "dias")}
                      {i === suggested ? " · sugerido pela régua" : ""}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </BottomSheet>
      )}
    </div>
  )
}

function Row({
  label,
  value,
  divider,
  strong,
}: {
  label: string
  value: string
  divider?: boolean
  strong?: boolean
}) {
  return (
    <div className={`flex items-center justify-between px-4 py-3.5 ${divider ? "hairline" : ""}`}>
      <span className={`text-[13px] ${strong ? "font-semibold" : "text-muted"}`}>{label}</span>
      <span className="mono text-sm font-semibold">{value}</span>
    </div>
  )
}
