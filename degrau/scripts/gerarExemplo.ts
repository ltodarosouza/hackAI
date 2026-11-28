/**
 * Gera data/exemplos/prova-ana.json e data/exemplos/turma.json SEM chamar a API.
 * Serve para o front trabalhar desde já com o formato real dos dados.
 *
 *   npm run exemplo
 */
import fs from "node:fs/promises";
import path from "node:path";
import { PASTA_EXEMPLOS } from "../src/config.ts";
import { maisBaixo } from "../src/escada.ts";
import { conferir } from "../src/etapas/conferirConta.ts";
import { montarRoteiro } from "../src/etapas/roteiro.ts";
import { montarTurma } from "../src/etapas/turma.ts";
import { CorrecaoProva } from "../src/schemas.ts";
import { diagnosticosAna, leituraAna } from "../test/fixtures.ts";

const resumo = "Errou 2 questões. O degrau que quebrou é Números negativos, do 7º ano.";
const ana = CorrecaoProva.parse({
  id: "ana-beatriz",
  aluno: "Ana Beatriz",
  imagem: { arquivo: "ana-beatriz.jpg", largura: 1500, altura: 2000 },
  leitura: leituraAna,
  conferencias: leituraAna.questoes.map(conferir),
  diagnosticos: diagnosticosAna,
  degrau: maisBaixo(diagnosticosAna.map((d) => d.degrau)),
  resumo,
  roteiro: montarRoteiro(leituraAna, diagnosticosAna, resumo),
});

// Turma fictícia: 9 em sinais, 4 em frações, 3 podem avançar.
const nomes: [string, "sinais" | "fracoes" | null][] = [
  ["Ana Beatriz", "sinais"], ["Bruno", "sinais"], ["Camila", null], ["Davi", "fracoes"], ["Eduarda", "sinais"],
  ["Felipe", "sinais"], ["Gabriela", "fracoes"], ["Heitor", "sinais"], ["Isabela", null], ["João Pedro", "sinais"],
  ["Larissa", "fracoes"], ["Mateus", "sinais"], ["Natália", null], ["Pedro Henrique", "sinais"], ["Rafaela", "fracoes"], ["Vitor", "sinais"],
];
const turma = montarTurma(
  "1º ano B",
  nomes.map(([nome, degrau]) => ({ ...ana, id: nome.toLowerCase().replace(/\s+/g, "-"), aluno: nome, degrau })),
);

await fs.mkdir(PASTA_EXEMPLOS, { recursive: true });
await fs.writeFile(path.join(PASTA_EXEMPLOS, "prova-ana.json"), JSON.stringify(ana, null, 2));
await fs.writeFile(path.join(PASTA_EXEMPLOS, "turma.json"), JSON.stringify(turma, null, 2));
console.log(`Exemplos gerados em ${PASTA_EXEMPLOS}`);
console.log(`Conferências: ${ana.conferencias.map((c) => `Q${c.n}=${c.status}${c.erroLinha !== null ? `(linha ${c.erroLinha})` : ""}`).join(", ")}`);
console.log(turma.destaque);
