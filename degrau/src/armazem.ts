/**
 * Único ponto de armazenamento: tudo passa por aqui (JSON do cadastro, provas e imagens).
 * Hoje é arquivo em PASTA_DADOS/<chave> (na Vercel, /tmp da instância). Para trocar de
 * armazenamento (ex.: Supabase), basta reimplementar estas funções com as mesmas chaves.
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

export async function salvar(chave: string, conteudo: string | Buffer, _contentType: string) {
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
  const dir = caminhoLocal(prefixo + "x").slice(0, -1);
  let arquivos: string[] = [];
  try {
    arquivos = (await fs.readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  const textos = await Promise.all(arquivos.map((f) => fs.readFile(path.join(dir, f), "utf8")));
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
  await fs.rm(caminhoLocal(chave), { force: true });
}

/** Conteúdo bruto de uma chave (ex.: "resultados/prova-123.jpg"), ou null se não existir. */
export async function lerArquivo(chave: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(caminhoLocal(chave));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}
