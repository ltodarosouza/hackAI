/**
 * Único ponto de armazenamento: tudo passa por aqui (JSON do cadastro, provas e imagens).
 * - Com SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY: Supabase Storage (bucket SUPABASE_BUCKET,
 *   padrão "degrau"). É o que vale na Vercel: o /tmp é de cada instância, e uma prova salva
 *   numa instância sumia quando a próxima chamada caía em outra.
 * - Sem elas: arquivo em PASTA_DADOS/<chave> (dev local e testes).
 *
 * Ex.: "resultados/prova-123.json", "cadastro/turmas/2b.json".
 */
import fs from "node:fs/promises";
import path from "node:path";
import type { z } from "zod";
import { PASTA_DADOS } from "./config.ts";

const caminhoLocal = (chave: string) => {
  const p = path.resolve(PASTA_DADOS, chave);
  if (!p.startsWith(path.resolve(PASTA_DADOS) + path.sep)) throw new Error(`Chave inválida: ${chave}`);
  return p;
};

// ---------------------------------------------------------------- Supabase Storage
const SUPA_URL = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const SUPA_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = process.env.SUPABASE_BUCKET || "degrau";
const usaSupabase = () => Boolean(SUPA_URL && SUPA_KEY);

const cabecalhos = (extra: Record<string, string> = {}) => ({ Authorization: `Bearer ${SUPA_KEY}`, apikey: SUPA_KEY!, ...extra });
const caminhoRemoto = (chave: string) => {
  if (chave.split("/").some((p) => p === ".." || p === "")) throw new Error(`Chave inválida: ${chave}`);
  return chave.split("/").map(encodeURIComponent).join("/");
};

/** cria o bucket (privado) na primeira escrita; se já existir, segue */
let bucketPronto: Promise<void> | null = null;
function garantirBucket() {
  bucketPronto ??= fetch(`${SUPA_URL}/storage/v1/bucket`, {
    method: "POST",
    headers: cabecalhos({ "Content-Type": "application/json" }),
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
    cache: "no-store",
  }).then(async (r) => {
    if (r.ok) return;
    const t = await r.text();
    if (!/already exists|Duplicate|409/i.test(t)) {
      bucketPronto = null;
      throw new Error(`Supabase: não consegui criar o bucket ${BUCKET}: ${r.status} ${t.slice(0, 200)}`);
    }
  });
  return bucketPronto;
}

async function supaSalvar(chave: string, conteudo: string | Buffer, contentType: string) {
  await garantirBucket();
  const r = await fetch(`${SUPA_URL}/storage/v1/object/${BUCKET}/${caminhoRemoto(chave)}`, {
    method: "POST",
    headers: cabecalhos({ "Content-Type": contentType, "x-upsert": "true", "cache-control": "no-cache" }),
    body: typeof conteudo === "string" ? conteudo : new Uint8Array(conteudo),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`Supabase: falha ao salvar ${chave}: ${r.status} ${(await r.text()).slice(0, 200)}`);
}

async function supaLer(chave: string): Promise<Buffer | null> {
  const r = await fetch(`${SUPA_URL}/storage/v1/object/authenticated/${BUCKET}/${caminhoRemoto(chave)}`, {
    headers: cabecalhos(),
    cache: "no-store",
  });
  if (r.ok) return Buffer.from(await r.arrayBuffer());
  // objeto (ou bucket) inexistente: o Storage responde 400 ou 404 com "not_found"
  if (r.status === 404 || r.status === 400) return null;
  throw new Error(`Supabase: falha ao ler ${chave}: ${r.status} ${(await r.text()).slice(0, 200)}`);
}

/** nomes dos arquivos diretamente dentro de `pasta` (sem a barra final) */
async function supaListar(pasta: string): Promise<string[]> {
  const nomes: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const r = await fetch(`${SUPA_URL}/storage/v1/object/list/${BUCKET}`, {
      method: "POST",
      headers: cabecalhos({ "Content-Type": "application/json" }),
      body: JSON.stringify({ prefix: pasta, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
      cache: "no-store",
    });
    if (r.status === 404 || r.status === 400) return nomes;
    if (!r.ok) throw new Error(`Supabase: falha ao listar ${pasta}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    const itens = (await r.json()) as { name: string; id: string | null }[];
    nomes.push(...itens.filter((i) => i.id).map((i) => i.name)); // id null = subpasta
    if (itens.length < 1000) return nomes;
  }
}

async function supaApagar(chave: string) {
  const r = await fetch(`${SUPA_URL}/storage/v1/object/${BUCKET}`, {
    method: "DELETE",
    headers: cabecalhos({ "Content-Type": "application/json" }),
    body: JSON.stringify({ prefixes: [chave] }),
    cache: "no-store",
  });
  if (!r.ok && r.status !== 404 && r.status !== 400) throw new Error(`Supabase: falha ao apagar ${chave}: ${r.status}`);
}

// ---------------------------------------------------------------- API pública
export async function salvar(chave: string, conteudo: string | Buffer, contentType: string) {
  if (usaSupabase()) return supaSalvar(chave, conteudo, contentType);
  const destino = caminhoLocal(chave);
  await fs.mkdir(path.dirname(destino), { recursive: true });
  await fs.writeFile(destino, conteudo);
}

export const salvarJson = (chave: string, valor: unknown) => salvar(chave, JSON.stringify(valor, null, 2), "application/json");

export async function lerJson<S extends z.ZodType>(chave: string, schema: S): Promise<z.infer<S> | null> {
  const dados = await lerArquivo(chave);
  if (!dados) return null;
  const texto = dados.toString("utf8");
  const r = schema.safeParse(JSON.parse(texto));
  return r.success ? r.data : null;
}

/** Todos os JSON diretamente dentro de `pasta` que passam no schema (os inválidos são ignorados). */
export async function listarJson<S extends z.ZodType>(pasta: string, schema: S): Promise<z.infer<S>[]> {
  const prefixo = pasta.endsWith("/") ? pasta : pasta + "/";
  if (usaSupabase()) {
    const nomes = (await supaListar(prefixo.slice(0, -1))).filter((f) => f.endsWith(".json")).sort();
    const buffers = await Promise.all(nomes.map((f) => supaLer(prefixo + f)));
    return filtrarValidos(buffers.filter((b): b is Buffer => b !== null).map((b) => b.toString("utf8")), schema);
  }
  const dir = caminhoLocal(prefixo + "x").slice(0, -1);
  let arquivos: string[] = [];
  try {
    arquivos = (await fs.readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  const textos = await Promise.all(arquivos.map((f) => fs.readFile(path.join(dir, f), "utf8")));
  return filtrarValidos(textos, schema);
}

function filtrarValidos<S extends z.ZodType>(textos: string[], schema: S): z.infer<S>[] {
  const itens: z.infer<S>[] = [];
  for (const t of textos) {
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
  if (usaSupabase()) return supaApagar(chave);
  await fs.rm(caminhoLocal(chave), { force: true });
}

/** Conteúdo bruto de uma chave (ex.: "resultados/prova-123.jpg"), ou null se não existir. */
export async function lerArquivo(chave: string): Promise<Buffer | null> {
  if (usaSupabase()) return supaLer(chave);
  try {
    return await fs.readFile(caminhoLocal(chave));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}
