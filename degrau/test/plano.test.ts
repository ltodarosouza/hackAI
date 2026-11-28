import assert from "node:assert/strict";
import { test } from "node:test";
import { montarPlano, normalizarPlano } from "../src/etapas/plano.ts";
import { ErroRespostaIA } from "../src/featherless.ts";
import { PedidoPlano } from "../src/schemas.ts";

const pedido = PedidoPlano.parse({
  turma: "2º B",
  prova: "Prova 3 — Equações e funções",
  totalAlunos: 16,
  corrigidos: 15,
  aulas: [
    {
      aula: "eq1",
      ordem: 1,
      nome: "Equação do 1º grau",
      bncc: "EF07MA18",
      serie: "7º",
      questoes: [{ n: 5, enunciado: "Resolva: x/2 + 1/3 = 5/6" }],
      retomadas: [
        { skill: "fracoes", nome: "Frações", bncc: "EF06MA07", serie: "6º", alunos: 4, primeiraVez: true, erros: ["x/2 + 1/3 = (x+1)/5"], concepcao: "Soma numeradores e denominadores" },
      ],
      desbloqueia: ["Equação do 1º grau"],
    },
    {
      aula: "distributiva",
      ordem: 2,
      nome: "Propriedade distributiva",
      bncc: "EF08MA06",
      serie: "8º",
      questoes: [{ n: 2, enunciado: "Simplifique: −2(x − 3) + 4x" }],
      retomadas: [{ skill: "int_mult", nome: "Multiplicação de inteiros", bncc: "EF07MA04", serie: "7º", alunos: 8, primeiraVez: true }],
      desbloqueia: ["Expressões algébricas"],
    },
  ],
});

const aula = (id: string, extra: Record<string, unknown> = {}) => ({
  aula: id,
  titulo: `Aula ${id}`,
  porQue: "Vem aqui porque destrava a próxima.",
  objetivo: "Resolver sem errar o sinal.",
  momentos: [
    { nome: "Abertura", minutos: 10, descricao: "Erro da turma no quadro, sem nome." },
    { nome: "Retomada", minutos: 15, descricao: "Retome pela própria questão.", retomada: id === "eq1" ? "fracoes" : "int_mult" },
    { nome: "Fechamento", minutos: 5, descricao: "Checagem no quadro." },
  ],
  errosEsperados: [{ skill: id === "eq1" ? "fracoes" : "int_mult", erro: "Erro típico" }],
  checagem: ["1/2 + 1/3 = ?"],
  preparo: ["Barras de fração no quadro"],
  ...extra,
});

test("plano: aceita a resposta do modelo e devolve uma aula por id", () => {
  const plano = normalizarPlano({ aulas: [aula("eq1"), aula("distributiva")] }, pedido);
  assert.deepEqual(Object.keys(plano), ["eq1", "distributiva"]);
  assert.equal(plano.eq1.momentos[1].retomada, "fracoes");
});

test("plano: descarta retomada e erro esperado de lacuna que não é da aula", () => {
  const b = aula("eq1", {
    momentos: [
      { nome: "Abertura", minutos: 10, descricao: "Quadro." },
      { nome: "Retomada", minutos: 15, descricao: "Sinais.", retomada: "int_mult" },
    ],
    errosEsperados: [{ skill: "int_mult", erro: "não é desta aula" }, { skill: "eq1", erro: "do próprio conteúdo" }],
  });
  const plano = normalizarPlano({ aulas: [b, aula("distributiva")] }, pedido);
  assert.equal(plano.eq1.momentos[1].retomada, undefined);
  assert.deepEqual(plano.eq1.errosEsperados.map((e) => e.skill), ["eq1"]);
});

test("plano: aula faltando vira erro de resposta (para tentar de novo)", () => {
  assert.throws(() => normalizarPlano({ aulas: [aula("eq1")] }, pedido), ErroRespostaIA);
});

test("plano: repete a chamada quando a primeira resposta vem fora do formato", async () => {
  const respostas = ["isto não é JSON", JSON.stringify({ aulas: [aula("eq1"), aula("distributiva")] })];
  let chamadas = 0;
  let pedidoEnviado = "";
  const plano = await montarPlano(pedido, async (_sistema, usuario) => {
    pedidoEnviado = usuario;
    return respostas[chamadas++];
  });
  assert.equal(chamadas, 2);
  assert.ok(plano.distributiva);
  assert.ok(pedidoEnviado.includes("50 minutos"));
});

test("plano: leva o diagnóstico da turma ao modelo quando vem no pedido", async () => {
  const comDiagnostico = PedidoPlano.parse({
    ...pedido,
    diagnostico: { resumo: "Sinais derrubam três questões.", padroes: [{ skill: "int_mult", oQueErram: "−2·(−3) = −6", deOndeVem: "7º ano" }] },
  });
  let enviado = "";
  await montarPlano(comDiagnostico, async (_s, usuario) => {
    enviado = usuario;
    return JSON.stringify({ aulas: [aula("eq1"), aula("distributiva")] });
  });
  assert.ok(enviado.includes("Diagnóstico da turma"));
  assert.ok(enviado.includes("Sinais derrubam três questões."));

  let semDiagnostico = "";
  await montarPlano(pedido, async (_s, usuario) => {
    semDiagnostico = usuario;
    return JSON.stringify({ aulas: [aula("eq1"), aula("distributiva")] });
  });
  assert.ok(!semDiagnostico.includes("Diagnóstico da turma"));
});
