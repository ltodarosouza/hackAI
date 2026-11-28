/**
 * Corrige todas as fotos de data/provas e monta a turma.
 *
 *   npm run corrigir                 # todas as fotos
 *   npm run corrigir -- ana.jpg      # só uma
 *
 * O nome do arquivo vira o id e o nome do aluno (ex.: "ana-beatriz.jpg" → "Ana Beatriz").
 * Saída: data/resultados/<id>.json, <id>.jpg e turma.json.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { PASTA_PROVAS, PASTA_RESULTADOS } from "../src/config.ts";
import { montarTurma } from "../src/etapas/turma.ts";
import { corrigirProva } from "../src/pipeline.ts";

const nomeDoArquivo = (f: string) =>
  path.parse(f).name.split(/[-_]/).map((p) => p[0]?.toUpperCase() + p.slice(1)).join(" ");

const pedidos = process.argv.slice(2);
const fotos = (await fs.readdir(PASTA_PROVAS))
  .filter((f) => /\.(jpe?g|png|heic|webp)$/i.test(f))
  .filter((f) => !pedidos.length || pedidos.includes(f));

if (!fotos.length) {
  console.log(`Nenhuma foto em ${PASTA_PROVAS}. Coloque as fotos das provas lá.`);
  process.exit(0);
}

const correcoes = [];
for (const f of fotos) {
  const id = path.parse(f).name;
  console.log(`\n→ ${f}`);
  try {
    const c = await corrigirProva(path.join(PASTA_PROVAS, f), id, nomeDoArquivo(f), (e, d) => console.log(`  ${e} ${d ?? ""}`));
    console.log(`  degrau: ${c.degrau ?? "pode avançar"}`);
    correcoes.push(c);
  } catch (e) {
    console.error(`  ERRO: ${(e as Error).message}`);
  }
}

const turma = montarTurma("1º ano B", correcoes);
await fs.writeFile(path.join(PASTA_RESULTADOS, "turma.json"), JSON.stringify(turma, null, 2));
console.log(`\n${turma.destaque || "Ninguém travou."}`);
