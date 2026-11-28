/**
 * Onde os dados ficam guardados. Mesma chave nos dois modos:
 * - local: arquivo em PASTA_DADOS/<chave>
 * - Supabase (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY definidos): objeto <chave> no bucket DEGRAU_BUCKET (padrão "degrau")
 *
 * Ex.: "resultados/prova-123.json", "cadastro/turmas/2b.json".
 * O bucket é privado e criado sozinho no primeiro uso; as imagens saem por URL assinada (urlAssinada).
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

/** Cliente do Storage, garantindo que o bucket existe (uma vez por instância). */
async function storage() {
  cliente ??= createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  bucketPronto ??= (async () => {
    const { error } = await cliente!.storage.getBucket(BUCKET());
    if (!error) return;
    const criado = await cliente!.storage.createBucket(BUCKET(), { public: false });
    // Outra instância pode ter criado ao mesmo tempo.
    if (criado.error && !/exist/i.test(criado.error.message)) throw new Error(`Não consegui criar o bucket "${BUCKET()}" no Supabase: ${criado.error.message}`);
  })().catch((e) => {
    bucketPronto = undefined;
    throw e;
  });
  await bucketPronto;
  return cliente.storage.from(BUCKET());
}

const naoExiste = (e: unknown) => {
  const x = e as { status?: number; statusCode?: string; code?: string; message?: string };
  return x.code === "NoSuchKey" || x.status === 404 || x.statusCode === "404" || /not.?found/i.test(x.message ?? "");
};

/** Texto do objeto, ou null se ele não existe. */
async function baixar(chave: string): Promise<string | null> {
  const { data, error } = await (await storage()).download(chave, {}, { cache: "no-store" });
  if (error) {
    if (naoExiste(error)) return null;
    throw new Error(`Falha ao ler ${chave}: ${error.message}`);
  }
  return data.text();
}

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

export async function lerJson<S extends z.ZodType>(chave: string, schema: S): Promise<z.infer<S> | null> {
  let texto: string | null;
  if (usaNuvem()) {
    texto = await baixar(chave);
  } else {
    try {
      texto = await fs.readFile(caminhoLocal(chave), "utf8");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }
  if (texto === null) return null;
  const r = schema.safeParse(JSON.parse(texto));
  return r.success ? r.data : null;
}

/** Nomes dos .json diretamente dentro de `pasta` no bucket (sem subpastas). */
async function listarNomesNuvem(pasta: string): Promise<string[]> {
  const s = await storage();
  const nomes: string[] = [];
  const POR_PAGINA = 1000;
  for (let offset = 0; ; offset += POR_PAGINA) {
    const { data, error } = await s.list(pasta, { limit: POR_PAGINA, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`Falha ao listar ${pasta}: ${error.message}`);
    // Subpastas vêm com id null.
    nomes.push(...data.filter((o) => o.id && o.name.endsWith(".json")).map((o) => o.name));
    if (data.length < POR_PAGINA) return nomes;
  }
}

/** Todos os JSON diretamente dentro de `pasta` que passam no schema (os inválidos são ignorados). */
export async function listarJson<S extends z.ZodType>(pasta: string, schema: S): Promise<z.infer<S>[]> {
  const prefixo = pasta.endsWith("/") ? pasta : pasta + "/";
  let textos: (string | null)[];
  if (usaNuvem()) {
    const nomes = await listarNomesNuvem(prefixo.slice(0, -1));
    textos = await Promise.all(nomes.map((n) => baixar(prefixo + n)));
  } else {
    const dir = caminhoLocal(prefixo + "x").slice(0, -1);
    let arquivos: string[] = [];
    try {
      arquivos = (await fs.readdir(dir)).filter((f) => f.endsWith(".json")).sort();
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
    textos = await Promise.all(arquivos.map((f) => fs.readFile(path.join(dir, f), "utf8")));
  }
  const itens: z.infer<S>[] = [];
  for (const t of textos) {
    if (t === null) continue; // apagado entre a listagem e a leitura
    try {
      const r = schema.safeParse(JSON.parse(t));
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

/** URL temporária para o navegador baixar um objeto do bucket privado, ou null se ele não existe. */
export async function urlAssinada(chave: string, segundos = 3600): Promise<string | null> {
  const { data, error } = await (await storage()).createSignedUrl(chave, segundos);
  if (error) {
    if (naoExiste(error)) return null;
    throw new Error(`Falha ao gerar link de ${chave}: ${error.message}`);
  }
  return data.signedUrl;
}
