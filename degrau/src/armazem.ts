/**
 * Onde os dados ficam guardados. Mesma chave nos dois modos:
 * - local: arquivo em PASTA_DADOS/<chave>
 * - Vercel (BLOB_READ_WRITE_TOKEN definido): blob com pathname <chave>
 *
 * Ex.: "resultados/prova-123.json", "cadastro/turmas/2b.json".
 */
import fs from "node:fs/promises";
import path from "node:path";
import { del, list, put } from "@vercel/blob";
import type { z } from "zod";
import { PASTA_DADOS } from "./config.ts";

/** Blob só quando pedido de propósito (DEGRAU_USAR_BLOB=1) e com token; senão, arquivos locais (/tmp na Vercel). */
export const usaBlob = () => process.env.DEGRAU_USAR_BLOB === "1" && Boolean(process.env.BLOB_READ_WRITE_TOKEN);

type InfoBlob = { pathname: string; url: string; uploadedAt: Date };

async function listarBlobs(prefixo: string): Promise<InfoBlob[]> {
  const todos: InfoBlob[] = [];
  let cursor: string | undefined;
  do {
    const pagina = await list({ prefix: prefixo, limit: 1000, cursor });
    todos.push(...pagina.blobs);
    cursor = pagina.hasMore ? pagina.cursor : undefined;
  } while (cursor);
  return todos;
}

/** A URL pública fica em cache na CDN; o uploadedAt muda a cada escrita e fura o cache. */
async function baixarBlob(b: InfoBlob): Promise<string> {
  const res = await fetch(`${b.url}?v=${new Date(b.uploadedAt).getTime()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Falha ao ler ${b.pathname} (${res.status})`);
  return res.text();
}

const caminhoLocal = (chave: string) => {
  const p = path.resolve(PASTA_DADOS, chave);
  if (!p.startsWith(path.resolve(PASTA_DADOS) + path.sep)) throw new Error(`Chave inválida: ${chave}`);
  return p;
};

export async function salvar(chave: string, conteudo: string | Buffer, contentType: string) {
  if (usaBlob()) {
    await put(chave, conteudo, { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType, cacheControlMaxAge: 60 });
    return;
  }
  const destino = caminhoLocal(chave);
  await fs.mkdir(path.dirname(destino), { recursive: true });
  await fs.writeFile(destino, conteudo);
}

export const salvarJson = (chave: string, valor: unknown) => salvar(chave, JSON.stringify(valor, null, 2), "application/json");

export async function lerJson<S extends z.ZodType>(chave: string, schema: S): Promise<z.infer<S> | null> {
  let texto: string;
  if (usaBlob()) {
    const blob = (await listarBlobs(chave)).find((b) => b.pathname === chave);
    if (!blob) return null;
    texto = await baixarBlob(blob);
  } else {
    try {
      texto = await fs.readFile(caminhoLocal(chave), "utf8");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }
  const r = schema.safeParse(JSON.parse(texto));
  return r.success ? r.data : null;
}

/** Todos os JSON diretamente dentro de `pasta` que passam no schema (os inválidos são ignorados). */
export async function listarJson<S extends z.ZodType>(pasta: string, schema: S): Promise<z.infer<S>[]> {
  const prefixo = pasta.endsWith("/") ? pasta : pasta + "/";
  let textos: string[];
  if (usaBlob()) {
    const blobs = (await listarBlobs(prefixo)).filter((b) => b.pathname.endsWith(".json") && !b.pathname.slice(prefixo.length).includes("/"));
    textos = await Promise.all(blobs.map(baixarBlob));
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
  if (usaBlob()) {
    const blob = (await listarBlobs(chave)).find((b) => b.pathname === chave);
    if (blob) await del(blob.url);
    return;
  }
  await fs.rm(caminhoLocal(chave), { force: true });
}
