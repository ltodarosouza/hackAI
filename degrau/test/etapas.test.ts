import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { maisBaixo } from "../src/escada.ts";
import { analisarLeitura, comLimpeza, resumir } from "../src/pipeline.ts";
import { conferir, solucao } from "../src/etapas/conferirConta.ts";
import { normalizarCaixa } from "../src/etapas/ler.ts";
import { caixaDoTrecho, montarRoteiro } from "../src/etapas/roteiro.ts";
import { montarTurma } from "../src/etapas/turma.ts";
import { Passo } from "../src/schemas.ts";
import { diagnosticosAna, leituraAna } from "./fixtures.ts";

test("conferir: acha a linha errada da Ana em cada questão", () => {
  const [q1, q2, q3] = leituraAna.questoes.map(conferir);
  assert.equal(q1.status, "certa");
  assert.equal(q2.status, "erro");
  assert.equal(q2.erroLinha, 1); // 2x − 3x − 15 = 7
  assert.equal(q3.status, "erro");
  assert.equal(q3.erroLinha, 1); // = 4 − 6
});

test("resumir: descreve erros com e sem degrau e acertos", () => {
  const comDegrau = resumir(diagnosticosAna);
  assert.ok(comDegrau.resumo.startsWith("Errou"));
  assert.ok(comDegrau.resumo.includes("Números negativos"));

  const semDegrau = resumir([{
    n: 1, resultado: "errada", erroLinha: 0, trecho: null, escreveu: null, certo: null,
    tipo: null, bilhete: null, explicacao: "Erro sem diagnóstico de degrau.", degrau: null, confianca: 0.8,
  }]);
  assert.ok(semDegrau.resumo.includes("não deu para apontar"));
  assert.ok(!semDegrau.resumo.includes("Acertou"));

  const certa = resumir([{
    n: 1, resultado: "certa", erroLinha: null, trecho: null, escreveu: null, certo: null,
    tipo: null, bilhete: null, explicacao: "Questão correta.", degrau: null, confianca: 0.9,
  }]);
  assert.equal(certa.resumo, "Acertou tudo. Pode avançar.");
});

test("analisarLeitura: rejeita leitura sem questões", async () => {
  await assert.rejects(
    analisarLeitura("x", { aluno: null, questoes: [], modelo: "m" }, { arquivo: "x.jpg", largura: 10, altura: 10 }),
    /nenhuma questão/,
  );
});

test("comLimpeza: remove o arquivo se o passo falhar", async () => {
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "degrau-"));
  const arquivo = path.join(pasta, "resultado.jpg");
  await fs.writeFile(arquivo, "imagem");

  await assert.rejects(comLimpeza(arquivo, async () => { throw new Error("x"); }), /x/);
  await assert.rejects(fs.access(arquivo));
  await fs.rm(pasta, { recursive: true, force: true });
});

test("comLimpeza: mantém o arquivo se o passo tiver sucesso", async () => {
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "degrau-"));
  const arquivo = path.join(pasta, "resultado.jpg");
  await fs.writeFile(arquivo, "imagem");

  assert.equal(await comLimpeza(arquivo, async () => "ok"), "ok");
  assert.equal(await fs.readFile(arquivo, "utf8"), "imagem");
  await fs.rm(pasta, { recursive: true, force: true });
});

test("conferir: resolução correta passa", () => {
  const c = conferir({
    n: 9,
    enunciado: "Resolva: 2x − 3(x − 5) = 7",
    linhas: ["2x − 3(x − 5) = 7", "2x − 3x + 15 = 7", "−x = −8", "x = 8"].map((texto, i) => ({ i, texto, caixa: [0, 0, 1, 1], confianca: 1 })),
  });
  assert.equal(c.status, "certa");
});

test("conferir: escrita que não dá para interpretar vira indeterminado", () => {
  const c = conferir({ n: 1, enunciado: "?", linhas: [{ i: 0, texto: "x² = ??", caixa: [0, 0, 1, 1], confianca: 0.2 }] });
  assert.equal(c.status, "indeterminado");
});

test("solucao: 1º grau", () => {
  assert.deepEqual(solucao("3x + 4 = 19"), { tipo: "uma", x: 5 });
  assert.deepEqual(solucao("x = x"), { tipo: "todas" });
});

test("normalizarCaixa: aceita 0–1000, pixels e 0–1", () => {
  assert.deepEqual(normalizarCaixa([100, 200, 500, 250], 2000, 1000), [0.1, 0.2, 0.5, 0.25]);
  assert.deepEqual(normalizarCaixa([200, 100, 1000, 1500], 2000, 3000), [0.1, 1 / 30, 0.5, 0.5]);
  assert.deepEqual(normalizarCaixa([0.5, 0.1, 0.2, 0.3], 1, 1), [0.2, 0.1, 0.5, 0.3]);
});

test("caixaDoTrecho: circula só o trecho errado", () => {
  const [x0, , x1] = caixaDoTrecho("2x − 3x − 15 = 7", "− 15", [0, 0, 1, 0.1]);
  // sem espaços: "2x−3x−15=7" → "−15" ocupa os caracteres 5 a 8 de 10 (50% a 80%)
  assert.ok(x0 > 0.45 && x1 < 0.85 && x1 - x0 < 0.4, `${x0}..${x1}`);
});

test("roteiro: válido, em ordem e circula os erros", () => {
  const passos = montarRoteiro(leituraAna, diagnosticosAna, "resumo");
  passos.forEach((p) => Passo.parse(p));
  for (let i = 1; i < passos.length; i++) assert.ok(passos[i].t >= passos[i - 1].t);
  assert.equal(passos.filter((p) => p.acao === "circular").length, 2);
  assert.equal(passos.filter((p) => p.acao === "certo").length, 1);
});

test("turma: degrau mais baixo e destaque", () => {
  assert.equal(maisBaixo(["equacoes", "sinais", null]), "sinais");
  const base = { imagem: { arquivo: "", largura: 1, altura: 1 }, leitura: leituraAna, conferencias: [], diagnosticos: [], resumo: "", roteiro: [] };
  const turma = montarTurma("T", [
    { ...base, id: "a", aluno: "A", degrau: "sinais" },
    { ...base, id: "b", aluno: "B", degrau: "sinais" },
    { ...base, id: "c", aluno: "C", degrau: null },
  ]);
  assert.equal(turma.contagem.sinais, 2);
  assert.equal(turma.grupos.at(-1)?.degrau, "avancar");
  assert.match(turma.destaque, /^2 de 3 alunos travaram em Números negativos/);
});
