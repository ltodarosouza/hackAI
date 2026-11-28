/** Turmas → avaliações → provas → mapa, pela API (sem IA: as provas são gravadas direto). */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import type { CorrecaoProva, Diagnostico } from "../src/schemas.ts";
import { diagnosticosAna, leituraAna } from "./fixtures.ts";

const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "degrau-teste-"));
process.env.DEGRAU_PASTA_DADOS = pasta;
process.env.SUPABASE_URL = ""; // vazio: o dotenv não sobrescreve, e os testes ficam no disco
const { default: app } = await import("../src/app.ts");
const { salvarProva } = await import("../src/cadastro.ts");
const { desempenhoProva } = await import("../src/desempenho.ts");

after(() => fs.rm(pasta, { recursive: true, force: true }));

const req = async (metodo: string, url: string, body?: unknown) => {
  const res = await app.request(url, { method: metodo, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: res.status === 204 ? null : await res.json() };
};

const certa = (n: number): Diagnostico => ({ n, resultado: "certa", erroLinha: null, trecho: null, escreveu: null, certo: null, tipo: null, bilhete: null, explicacao: "ok", degrau: null, confianca: 0.9 });

/** Prova da Ana (Q1 certa, Q2 e Q3 em sinais) com outro nome e, opcionalmente, outros diagnósticos. */
function prova(id: string, nomeLido: string | null, diagnosticos: Diagnostico[] = diagnosticosAna, degrau: CorrecaoProva["degrau"] = "sinais"): CorrecaoProva {
  return {
    id,
    aluno: nomeLido ?? id,
    imagem: { arquivo: `${id}.jpg`, largura: 1500, altura: 2000 },
    leitura: { ...leituraAna, aluno: nomeLido },
    conferencias: [],
    diagnosticos,
    degrau,
    resumo: "",
    roteiro: [],
  };
}

let turmaId = "";
let avaliacaoId = "";

before(async () => {
  const t = await req("POST", "/api/turmas", { nome: "2º B" });
  assert.equal(t.status, 201);
  turmaId = t.json.id;
  const av = await req("POST", `/api/turmas/${turmaId}/avaliacoes`, { titulo: "Prova 3 — Equações", data: "2026-11-26", questoes: [{ n: 2, degrau: "distrib" }] });
  assert.equal(av.status, 201);
  avaliacaoId = av.json.id;
});

test("turma: id igual ao do front e criar de novo não duplica", async () => {
  assert.equal(turmaId, "2b");
  const de_novo = await req("POST", "/api/turmas", { nome: "2º  B" });
  assert.equal(de_novo.status, 200);
  assert.equal((await req("GET", "/api/turmas")).json.length, 1);
  assert.equal((await req("POST", "/api/turmas", {})).status, 400);
});

test("desempenhoProva: nota, acertos e degrau por questão", () => {
  const d = desempenhoProva(prova("x", "Ana"));
  assert.equal(d.total, 3);
  assert.equal(d.acertos, 1);
  assert.equal(d.nota, 3.3);
  assert.equal(d.tipo, "lacuna");
  assert.deepEqual(d.questoes.map((q) => q.resultado), ["certa", "errada", "errada"]);
  assert.deepEqual(d.questoes.map((q) => q.degrau), [null, "sinais", "sinais"]);
});

test("provas viram alunos da turma e aparecem no mapa", async () => {
  const { vincularProva } = await import("../src/cadastro.ts");
  // Nome lido pelo modelo de visão cria o aluno.
  await vincularProva(prova("prova-1", "Ana Beatriz"), { avaliacaoId });
  // Nome informado pelo professor tem prioridade sobre o lido.
  await vincularProva(prova("prova-2", "Brun0", [certa(1), certa(2), certa(3)], null), { avaliacaoId, nome: "Bruno Henrique" });
  // Sem nome nenhum: fica sem aluno.
  await vincularProva(prova("prova-3", null), { avaliacaoId });

  const alunos = (await req("GET", `/api/turmas/${turmaId}/alunos`)).json;
  assert.deepEqual(alunos.map((a: { nome: string }) => a.nome), ["Ana Beatriz", "Bruno Henrique"]);

  const mapa = (await req("GET", `/api/avaliacoes/${avaliacaoId}/mapa`)).json;
  assert.equal(mapa.totais.provasCorrigidas, 3);
  assert.equal(mapa.totais.semAluno, 1);
  assert.equal(mapa.alunos.length, 2);
  assert.equal(mapa.semAluno[0].provaId, "prova-3");
  assert.equal(mapa.totais.contagem.sinais, 2);
  assert.equal(mapa.totais.contagem.avancar, 1);
  const q2 = mapa.questoes.find((q: { n: number }) => q.n === 2);
  assert.equal(q2.degrauCobrado, "distrib");
  assert.equal(q2.acertos, 1);
  assert.equal(q2.erros, 2);
  assert.equal(q2.degraus.sinais, 2);
  const sinais = mapa.degraus.find((d: { id: string }) => d.id === "sinais");
  assert.equal(sinais.alunos.length, 2);
  assert.deepEqual(sinais.questoes, [2, 3]);
  assert.match(mapa.destaque, /^2 de 3 alunos travaram em Números negativos/);
});

test("alunoId explícito prevalece sobre um nome diferente na leitura da prova", async () => {
  const { vincularProva, apagarProva } = await import("../src/cadastro.ts");
  const alunoId = `${turmaId}--ana-beatriz`;
  const vinculada = await vincularProva(prova("prova-aluno-explicito", "Outra Pessoa"), {
    avaliacaoId,
    alunoId,
    nome: "Outra Pessoa",
  });
  assert.equal(vinculada.alunoId, alunoId);
  assert.equal(vinculada.aluno, "Ana Beatriz");
  await apagarProva("prova-aluno-explicito");
});

test("PATCH atribui a prova sem aluno; a mais recente do aluno vale", async () => {
  const anaId = `${turmaId}--ana-beatriz`;
  const r = await req("PATCH", "/api/provas/prova-3", { alunoId: anaId });
  assert.equal(r.status, 200);
  assert.equal(r.json.aluno, "Ana Beatriz");

  const mapa = (await req("GET", `/api/avaliacoes/${avaliacaoId}/mapa`)).json;
  assert.equal(mapa.totais.semAluno, 0);
  assert.equal(mapa.alunos.length, 2, "duas provas da Ana na mesma avaliação contam uma vez");

  assert.equal((await req("PATCH", "/api/provas/prova-3", { alunoId: "2b--ninguem" })).status, 404);
});

test("histórico do aluno e desempenho da turma ao longo das avaliações", async () => {
  const av2 = (await req("POST", `/api/turmas/${turmaId}/avaliacoes`, { titulo: "Prova 4", data: "2026-12-10" })).json;
  const { vincularProva } = await import("../src/cadastro.ts");
  await vincularProva(prova("prova-4", "Ana Beatriz", [certa(1), certa(2), certa(3)], null), { avaliacaoId: av2.id });

  const h = (await req("GET", `/api/alunos/${turmaId}--ana-beatriz`)).json;
  assert.equal(h.avaliacoes.length, 2);
  assert.equal(h.avaliacoes[0].avaliacao.titulo, "Prova 3 — Equações");
  assert.equal(h.degrauAtual, null, "na última prova ela acertou tudo");
  assert.equal(h.errosPorDegrau.sinais, 2);

  const t = (await req("GET", `/api/turmas/${turmaId}/desempenho`)).json;
  assert.deepEqual(t.avaliacoes.map((a: { titulo: string }) => a.titulo), ["Prova 3 — Equações", "Prova 4"]);
  assert.equal(t.contagemAtual.avancar, 2);
  assert.equal((await req("GET", `/api/provas?alunoId=${turmaId}--ana-beatriz`)).json.length, 3);
});

test("erros de cadastro respondem 400/404", async () => {
  assert.equal((await req("GET", "/api/turmas/nao-existe")).status, 404);
  assert.equal((await req("GET", "/api/avaliacoes/nao-existe/mapa")).status, 404);
  assert.equal((await req("GET", "/api/alunos/..%2F..%2Fetc")).status, 404);
  assert.equal((await req("POST", `/api/turmas/${turmaId}/avaliacoes`, { titulo: "" })).status, 400);
  assert.equal((await req("POST", `/api/turmas/${turmaId}/avaliacoes`, { titulo: "X", data: "26/11" })).status, 400);
  await salvarProva(prova("prova-5", "Zé"));
  assert.equal((await req("PATCH", "/api/provas/prova-5", { avaliacaoId: "nao-existe" })).status, 404);
  assert.equal((await req("DELETE", "/api/provas/prova-5")).status, 204);
  assert.equal((await req("GET", "/api/provas/prova-5")).status, 404);
});
