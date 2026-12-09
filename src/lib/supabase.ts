import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

/**
 * O cliente é criado na primeira chamada, não na avaliação do módulo:
 * assim o prerender das rotas não depende das variáveis de ambiente.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) {
    throw new Error(
      'Supabase não configurado: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    )
  }
  client = createClient(url, key)
  return client
}

/** Usuário único da v1, semeado na migration. */
export const DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001'
