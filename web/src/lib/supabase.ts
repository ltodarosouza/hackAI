"use client";

/* Cliente do Supabase no navegador: só login (Auth). Os dados passam pela API (/api/*).
   Sem NEXT_PUBLIC_SUPABASE_URL e a chave publishable, o login fica no modo demo. */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CHAVE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabase: SupabaseClient | null = URL && CHAVE ? createClient(URL, CHAVE) : null;

/** Cabeçalho com o token da sessão, para as rotas da API que precisam saber quem é o professor. */
export async function cabecalhoAuth(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}
