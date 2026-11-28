/**
 * Único ponto de armazenamento: tudo passa por aqui (JSON do cadastro, provas e imagens).
 * - Supabase (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY definidos): objeto <chave> no bucket privado
 *   DEGRAU_BUCKET (padrão "degrau"), criado sozinho no primeiro uso. É o modo da Vercel.
 * - Sem essas variáveis: arquivo em PASTA_DADOS/<chave> (dev local e testes).
 *
 * Ex.: "resultados/prova-123.json", "resultados/prova-123.jpg", "cadastro/turmas/2b.json".
 */
import fs from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { PASTA_DADOS } from "./config.ts";

export const usaNuvem = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

const BUCKET = () => process.env.DEGRAU_BUCKET || "degrau";

let cliente: SupabaseClient | undefined;
let bucketPronto: Promise<void> | undefined;

const supabase = () =>
  (cliente ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } }));

/** Usuário do Supabase Auth dono do token (o access_token da sessão do front), ou null se inválido. */
export async function usuarioDoToken(token: string): Promise<{ id: string; email: string } | null> {
  if (!usaNuvem() || !token) return null;
  const { data, error } = await supabase().auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
}

/** Bucket do Storage, garantindo que ele existe (uma vez por instância). */
async function storage() {
  const sb = supabase();
  bucketPronto ??= (async () => {
    const { error } = await sb.storage.getBucket(BUCKET());
    if (!error) return;
    const criado = await sb.storage.createBucket(BUCKET(), { public: false });
    // Outra instância pode ter criado ao mesmo tempo.
    if (criado.error && !/exist/i.test(criado.error.message)) throw new Error(`Não consegui criar o bucket "${BUCKET()}" no Supabase: ${criado.error.message}`);
  })().catch((e) => {
    bucketPronto = undefined;
    throw e;
  });
  await bucketPronto;
  return sb.storage.from(BUCKET());
}

const naoExiste = (e: unknown) => {
  const x = e as { status?: number; statusCode?: string; code?: string; message?: string };
  return x.code === "NoSuchKey" || x.status === 404 || x.statusCode === "404" || /not.?found/i.test(x.message ?? "");
};

const caminhoLocal = (chave: string) => {
  const p = path.resolve(PASTA_DADOS, chave);
  if (!p.startsWith(path.resolve(PASTA_DADOS) + path.sep)) throw new Error(`Chave inválida: ${chave}`);
  return p;
};

export async function salvar(chave: string, conteudo: string | Buffer, contentType: string) {
  if (usaNuvem()) {
    const { error } = await (await storage()).upload(chave, conteudo, { contentType, upsert: true, cacheControl: "0" });
    if (error) throw new Error(`Falha ao salvar ${chave}: ${error.message}`);
    return;
  }
  const destino = caminhoLocal(chave);
  await fs.mkdir(path.dirname(destino), { recursive: true });
  await fs.writeFile(destino, conteudo);
}

export const salvarJson = (chave: string, valor: unknown) => salvar(chave, JSON.stringify(valor, null, 2), "application/json");

/** Conteúdo bruto de uma chave (ex.: "resultados/prova-123.jpg"), ou null se não existir. */
export async function lerArquivo(chave: string): Promise<Buffer | null> {
  if (usaNuvem()) {
    const { data, error } = await (await storage()).download(chave, {}, { cache: "no-store" });
    if (error) {
      if (naoExiste(error)) return null;
      throw new Error(`Falha ao ler ${chave}: ${error.message}`);
    }
    return Buffer.from(await data.arrayBuffer());
  }
  try {
    return await fs.readFile(caminhoLocal(chave));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

export async function lerJson<S extends z.ZodType>(chave: string, schema: S): Promise<z.infer<S> | null> {
  const dados = await lerArquivo(chave);
  if (!dados) return null;
  const r = schema.safeParse(JSON.parse(dados.toString("utf8")));
  return r.success ? r.data : null;
}

/** Nomes dos .json diretamente dentro de `pasta` (sem subpastas). */
async function nomesJson(prefixo: string): Promise<string[]> {
  if (usaNuvem()) {
    const s = await storage();
    const nomes: string[] = [];
    const POR_PAGINA = 1000;
    for (let offset = 0; ; offset += POR_PAGINA) {
      const { data, error } = await s.list(prefixo.slice(0, -1), { limit: POR_PAGINA, offset, sortBy: { column: "name", order: "asc" } });
      if (error) throw new Error(`Falha ao listar ${prefixo}: ${error.message}`);
      // Subpastas vêm com id null.
      nomes.push(...data.filter((o) => o.id && o.name.endsWith(".json")).map((o) => o.name));
      if (data.length < POR_PAGINA) return nomes;
    }
  }
  const dir = caminhoLocal(prefixo + "x").slice(0, -1);
  try {
    return (await fs.readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

/** Todos os JSON diretamente dentro de `pasta` que passam no schema (os inválidos são ignorados). */
export async function listarJson<S extends z.ZodType>(pasta: string, schema: S): Promise<z.infer<S>[]> {
  const prefixo = pasta.endsWith("/") ? pasta : pasta + "/";
  const dados = await Promise.all((await nomesJson(prefixo)).map((n) => lerArquivo(prefixo + n)));
  const itens: z.infer<S>[] = [];
  for (const d of dados) {
    if (!d) continue; // apagado entre a listagem e a leitura
    try {
      const r = schema.safeParse(JSON.parse(d.toString("utf8")));
      if (r.success) itens.push(r.data);
    } catch {
      // JSON quebrado: ignora
    }
  }
  return itens;
}

export async function apagar(chave: string) {
  if (usaNuvem()) {
    const { error } = await (await storage()).remove([chave]);
    if (error && !naoExiste(error)) throw new Error(`Falha ao apagar ${chave}: ${error.message}`);
    return;
  }
  await fs.rm(caminhoLocal(chave), { force: true });
}
