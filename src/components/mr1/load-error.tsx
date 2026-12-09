import { AlertCircle } from "lucide-react"

/** O Postgres avisa com este código quando a tabela não existe. */
const MISSING_TABLE = /relation .* does not exist|schema cache|PGRST20\d/i

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === "object" && error && "message" in error) {
    return String((error as { message: unknown }).message)
  }
  return "Erro desconhecido ao ler os dados."
}

/**
 * Uma falha de leitura precisa aparecer como falha. Sem isto, banco fora do ar
 * e banco vazio ficam idênticos na tela, e a grade parece incompleta.
 */
export function LoadError({ message }: { message: string }) {
  const missing = MISSING_TABLE.test(message)
  return (
    <div className="panel flex flex-col gap-2 p-4">
      <span className="flex items-center gap-2 text-sm font-semibold text-down">
        <AlertCircle className="h-4 w-4 shrink-0" />
        Não consegui ler os dados
      </span>
      <p className="text-[13px] leading-[1.6] text-muted">
        {missing
          ? "O banco ainda está no schema antigo. Rode a migration 003_fluxo_simples.sql no Supabase para criar as tabelas subjects e study_logs."
          : "Confira a conexão com o Supabase e as variáveis NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY."}
      </p>
      <code className="mono break-words rounded-lg bg-paper px-3 py-2 text-[11px] text-muted">
        {message}
      </code>
    </div>
  )
}
