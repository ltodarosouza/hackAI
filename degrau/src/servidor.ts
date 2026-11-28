/**
 * Servidor da API do Degrau.
 *
 *   POST /api/provas          multipart: foto (arquivo), aluno (opcional) → CorrecaoProva
 *   GET  /api/provas          lista as correções salvas
 *   GET  /api/provas/:id      uma correção
 *   GET  /api/turma           Turma montada a partir das correções salvas
 *   GET  /resultados/*        imagens tratadas (as mesmas que o modelo viu)
 */
import fs from "node:fs/promises";
import path from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { PASTA_RESULTADOS, PORTA } from "./config.ts";
import { ErroRespostaIA } from "./featherless.ts";
import { montarTurma } from "./etapas/turma.ts";
import { corrigirProva } from "./pipeline.ts";
import { CorrecaoProva } from "./schemas.ts";

const TAMANHO_MAX_FOTO = 15 * 1024 * 1024;

const app = new Hono();

async function correcoesSalvas() {
  await fs.mkdir(PASTA_RESULTADOS, { recursive: true });
  const arquivos = (await fs.readdir(PASTA_RESULTADOS)).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(arquivos.map(async (f) => CorrecaoProva.parse(JSON.parse(await fs.readFile(path.join(PASTA_RESULTADOS, f), "utf8")))));
}

app.post("/api/provas", async (c) => {
  const form = await c.req.formData();
  const foto = form.get("foto");
  if (!(foto instanceof File)) return c.json({ erro: "Envie a foto no campo 'foto'." }, 400);
  if (!foto.type.startsWith("image/")) return c.json({ erro: "Envie uma imagem (JPG ou PNG)." }, 400);
  if (foto.size > TAMANHO_MAX_FOTO) return c.json({ erro: "A imagem passa de 15 MB. Envie uma foto menor." }, 413);
  const aluno = (form.get("aluno") as string | null) || undefined;
  const id = `prova-${Date.now()}`;
  try {
    const correcao = await corrigirProva(Buffer.from(await foto.arrayBuffer()), id, aluno, (e, d) => console.log(`[${id}] ${e} ${d ?? ""}`));
    return c.json(correcao);
  } catch (e) {
    if (e instanceof ErroRespostaIA) console.error(`[${id}] ${e.name}: ${e.motivo}`);
    else console.error(e);
    const mensagem = (e as Error).message;
    return c.json({ erro: mensagem.includes("FEATHERLESS_API_KEY") ? mensagem : "Não consegui corrigir esta prova: " + mensagem }, 500);
  }
});

app.get("/api/provas", async (c) => c.json((await correcoesSalvas()).map((p) => ({ id: p.id, aluno: p.aluno, degrau: p.degrau }))));

app.get("/api/provas/:id", async (c) => {
  const p = (await correcoesSalvas()).find((x) => x.id === c.req.param("id"));
  return p ? c.json(p) : c.json({ erro: "Prova não encontrada." }, 404);
});

app.get("/api/turma", async (c) => c.json(montarTurma(c.req.query("nome") ?? "1º ano B", await correcoesSalvas())));

app.use("/resultados/*", serveStatic({ root: path.relative(process.cwd(), PASTA_RESULTADOS), rewriteRequestPath: (p) => p.replace(/^\/resultados/, "") }));
serve({ fetch: app.fetch, port: PORTA }, (info) => console.log(`Degrau rodando em http://localhost:${info.port}`));
