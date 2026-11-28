/** API do Degrau, exportada para a Vercel e para o servidor local. */
import fs from "node:fs/promises";
import path from "node:path";
import { list, put } from "@vercel/blob";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { PASTA_RESULTADOS } from "./config.ts";
import { ErroRespostaIA } from "./featherless.ts";
import { montarTurma } from "./etapas/turma.ts";
import { corrigirProva } from "./pipeline.ts";
import { CorrecaoProva } from "./schemas.ts";

const TAMANHO_MAX_FOTO = 4 * 1024 * 1024;
const usaBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const app = new Hono();

async function jsonsSalvos() {
  if (usaBlob) {
    const { blobs } = await list({ prefix: "resultados/", limit: 1000 });
    const jsons = blobs.filter((blob) => blob.pathname.endsWith(".json"));
    return Promise.all(jsons.map(async (blob) => CorrecaoProva.parse(await (await fetch(blob.url)).json())));
  }
  await fs.mkdir(PASTA_RESULTADOS, { recursive: true });
  const arquivos = (await fs.readdir(PASTA_RESULTADOS)).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(arquivos.map(async (f) => CorrecaoProva.parse(JSON.parse(await fs.readFile(path.join(PASTA_RESULTADOS, f), "utf8")))));
}

async function salvarNoBlob(id: string) {
  const foto = await fs.readFile(path.join(PASTA_RESULTADOS, `${id}.jpg`));
  const json = await fs.readFile(path.join(PASTA_RESULTADOS, `${id}.json`));
  await Promise.all([
    put(`resultados/${id}.jpg`, foto, { access: "public", addRandomSuffix: false, contentType: "image/jpeg" }),
    put(`resultados/${id}.json`, json, { access: "public", addRandomSuffix: false, contentType: "application/json" }),
  ]);
}

app.post("/api/provas", async (c) => {
  const form = await c.req.formData();
  const foto = form.get("foto");
  if (!(foto instanceof File)) return c.json({ erro: "Envie a foto no campo 'foto'." }, 400);
  if (!foto.type.startsWith("image/")) return c.json({ erro: "Envie uma imagem (JPG ou PNG)." }, 400);
  if (foto.size > TAMANHO_MAX_FOTO) return c.json({ erro: "A imagem passa de 4 MB. Envie uma foto menor." }, 413);
  const aluno = (form.get("aluno") as string | null) || undefined;
  const id = `prova-${Date.now()}`;
  try {
    const correcao = await corrigirProva(Buffer.from(await foto.arrayBuffer()), id, aluno, (e, d) => console.log(`[${id}] ${e} ${d ?? ""}`));
    if (usaBlob) await salvarNoBlob(id);
    return c.json(correcao);
  } catch (e) {
    if (e instanceof ErroRespostaIA) console.error(`[${id}] ${e.name}: ${e.motivo}`);
    else console.error(e);
    const mensagem = (e as Error).message;
    return c.json({ erro: mensagem.includes("FEATHERLESS_API_KEY") ? mensagem : "Não consegui corrigir esta prova: " + mensagem }, 500);
  }
});

app.get("/api/provas", async (c) => c.json((await jsonsSalvos()).map((p) => ({ id: p.id, aluno: p.aluno, degrau: p.degrau }))));

app.get("/api/provas/:id", async (c) => {
  const p = (await jsonsSalvos()).find((x) => x.id === c.req.param("id"));
  return p ? c.json(p) : c.json({ erro: "Prova não encontrada." }, 404);
});

app.get("/api/turma", async (c) => c.json(montarTurma(c.req.query("nome") ?? "1º ano B", await jsonsSalvos())));

if (usaBlob) {
  async function urlResultado(arquivo: string) {
    if (path.basename(arquivo) !== arquivo) return null;
    const { blobs } = await list({ prefix: `resultados/${arquivo}`, limit: 100 });
    const blob = blobs.find((item) => item.pathname === `resultados/${arquivo}`);
    return blob?.url ?? null;
  }

  app.get("/resultados/:arquivo", async (c) => {
    const url = await urlResultado(c.req.param("arquivo"));
    return url ? c.redirect(url, 302) : c.notFound();
  });
  app.get("/api/resultados/:arquivo", async (c) => {
    const url = await urlResultado(c.req.param("arquivo"));
    return url ? c.redirect(url, 302) : c.notFound();
  });
} else {
  app.use("/resultados/*", serveStatic({ root: path.relative(process.cwd(), PASTA_RESULTADOS), rewriteRequestPath: (p) => p.replace(/^\/resultados/, "") }));
}

export default app;
