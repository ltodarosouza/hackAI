import assert from "node:assert/strict";
import { test } from "node:test";
import { montarDiagnostico, normalizarDiagnostico } from "../src/etapas/diagnosticoTurma.ts";
import { ErroRespostaIA } from "../src/featherless.ts";
import { PedidoDiagnostico } from "../src/schemas.ts";

const pedido = PedidoDiagnostico.parse({
  turma: "2º B",
  prova: "Prova 3 — Equações e funções",
  totalAlunos: 16,
  corrigidos: 15,
  perfis: { lacuna: 12, lapso: 1, domina: 2 },
  questoes: [
    { n: 2, enunciado: "Simplifique: −2(x − 3) + 4x", conteudo: "Propriedade distributiva", acertos: 6, erros: 9, brancos: 0 },
    { n: 5, enunciado: "Resolva: x/2 + 1/3 = 5/6", conteudo: "Equação do 1º grau", acertos: 11, erros: 4, brancos: 0 },
  ],
  lacunas: [
    {
      skill: "int_mult", nome: "Multiplicação de inteiros", bncc: "EF07MA04", serie: "7º", atual: false,
      alunos: 9, tocaram: 11, questoes: [2, 3, 4], caminho: ["Propriedade distributiva", "Multiplicação de inteiros"],
      erros: ["−2·(−3) = −6", "−4·1·(−6) = −24"], concepcoes: ["Acha que (−)·(−) = (−)"],
    },
    {
      skill: "fracoes", nome: "Frações", bncc: "EF06MA07", serie: "6º", atual: false,
      alunos: 3, tocaram: 4, questoes: [5], caminho: ["Equação do 1º grau", "Frações"],
      erros: ["x/2 + 1/3 = (x+1)/5"], concepcoes: ["Soma numeradores e denominadores"],
    },
  ],
});

const padrao = (skill: string, extra: Record<string, unknown> = {}) => ({
  skill,
  titulo: `Padrão ${skill}`,
  oQueErram: "Erram o sinal.",
  deOndeVem: "Do 7º ano.",
  impacto: "Derruba Q2.",
  evidencias: ["−2·(−3) = −6"],
  ...extra,
});

const resposta = (padroes: unknown[]) => ({ manchete: "9 de 15 alunos erram o sinal", resumo: "Sinais se repetem.", prioridade: "Comece pelos sinais.", padroes });

test("diagnóstico: números vêm do pedido, não do modelo", () => {
  const d = normalizarDiagnostico(resposta([padrao("int_mult", { alunos: 99, questoes: [7] })]), pedido);
  assert.equal(d.padroes[0].alunos, 9);
  assert.equal(d.padroes[0].tocaram, 11);
  assert.deepEqual(d.padroes[0].questoes, [2, 3, 4]);
  assert.equal(d.padroes[0].serie, "7º");
});

test("diagnóstico: descarta habilidade que não veio no pedido e repetidas", () => {
  const d = normalizarDiagnostico(resposta([padrao("inventada"), padrao("int_mult"), padrao("int_mult"), padrao("fracoes")]), pedido);
  assert.deepEqual(d.padroes.map((p) => p.skill), ["int_mult", "fracoes"]);
});

test("diagnóstico: só aceita evidência que é trecho real da prova", () => {
  const d = normalizarDiagnostico(resposta([padrao("int_mult", { evidencias: ["-2 · (-3) = -6", "trecho inventado"] })]), pedido);
  assert.deepEqual(d.padroes[0].evidencias, ["−2·(−3) = −6"]);
  const parafraseou = normalizarDiagnostico(resposta([padrao("fracoes", { evidencias: ["somou tudo"] })]), pedido);
  assert.deepEqual(parafraseou.padroes[0].evidencias, ["x/2 + 1/3 = (x+1)/5"]);
});

test("diagnóstico: sem padrão válido ou sem manchete vira erro de resposta", () => {
  assert.throws(() => normalizarDiagnostico(resposta([padrao("inventada")]), pedido), ErroRespostaIA);
  assert.throws(() => normalizarDiagnostico({ ...resposta([padrao("int_mult")]), manchete: "" }, pedido), ErroRespostaIA);
});

test("diagnóstico: repete a chamada quando a primeira resposta vem fora do formato", async () => {
  const respostas = ["não é JSON", JSON.stringify(resposta([]))  , JSON.stringify(resposta([padrao("int_mult")]))];
  let chamadas = 0;
  let enviado = "";
  const d = await montarDiagnostico(pedido, async (_s, usuario) => {
    enviado = usuario;
    return respostas[chamadas++];
  });
  assert.equal(chamadas, 3);
  assert.equal(d.padroes[0].skill, "int_mult");
  assert.ok(enviado.includes("12 alunos travaram"));
  assert.ok(!enviado.includes("Ana"));
});
