import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { ErroRespostaIA, extrairJson, jsonCompleto, lerEscolha, pedirJson, pareceCortado } from "../src/featherless.ts";

const fixture = (nome: string) => fs.readFile(path.join(import.meta.dirname, "fixtures-json", nome), "utf8");

test("extrairJson: bloco JSON em markdown", async () => {
  assert.deepEqual(extrairJson(await fixture("valido.txt")), { questoes: [{ n: 1, texto: "ok" }] });
});

test("extrairJson: aceita texto depois do JSON completo", () => {
  assert.deepEqual(extrairJson('{"aluno": null, "questoes": [{"n": 1}]} Espero ter ajudado.'), {
    aluno: null,
    questoes: [{ n: 1 }],
  });
});

test("extrairJson: remove tokens especiais no meio e no fim", async () => {
  const b = extrairJson(await fixture("tokens-especiais.txt"));
  assert.equal(b.questoes[0].texto, "ok");
});

test("extrairJson: repara aspas sem escape em texto", async () => {
  const b = extrairJson(await fixture("aspas-sem-escape.txt"));
  assert.equal(b.questoes[0].texto, 'ele disse "x" aqui');
});

test("extrairJson: repara aspa sem escape em JSON completo", async () => {
  const b = extrairJson(await fixture("aspa-sem-escape-completo.txt"));
  assert.equal(b.questoes[0].enunciado, 'Uma régua de 5" e outra de 3');
});

test("extrairJson: repara vírgula sobrando", async () => {
  assert.deepEqual(extrairJson(await fixture("virgula-sobrando.txt")), { questoes: [{ n: 1, itens: [1, 2] }] });
});

test("extrairJson: rejeita JSON cortado", async () => {
  await assert.rejects(fixture("cortado.txt").then(extrairJson), ErroRespostaIA);
});

test("extrairJson: rejeita corte depois da primeira questão", async () => {
  await assert.rejects(fixture("cortado-2a-questao.txt").then(extrairJson), ErroRespostaIA);
});

test("jsonCompleto: identifica fechamento e respeita strings e escapes", () => {
  assert.equal(jsonCompleto('{"ok":true}'), true);
  assert.equal(jsonCompleto('{"texto":"chaves } e {"}'), true);
  assert.equal(jsonCompleto('{"texto":"aspas \\" dentro"}'), true);
  assert.equal(jsonCompleto('{"questoes":[{"n":1},{"n":2'), false);
  assert.equal(jsonCompleto('{"texto":"string cortada'), false);
});

test("pareceCortado: distingue aspas sem escape de truncamento", () => {
  assert.equal(pareceCortado('{"ok":true}'), false);
  assert.equal(pareceCortado('{"texto":"string cortada'), true);
  assert.equal(pareceCortado('{"questoes":[{"n":1}'), true);
  assert.equal(pareceCortado('{"texto":"aspa ímpar " interna"}'), false);
  assert.equal(pareceCortado('{"aluno": null, "questoes": [{"n": 1}]} Espero ter ajudado.'), false);
});

test("extrairJson: texto sem JSON lança erro amigável", async () => {
  await assert.rejects(fixture("sem-json.txt").then(extrairJson), (erro: unknown) => {
    assert.ok(erro instanceof ErroRespostaIA);
    assert.equal(erro.message, "A IA devolveu uma resposta que não consegui ler. Tente de novo.");
    return true;
  });
});

test("lerEscolha: rejeita resposta sem choices", () => {
  assert.throws(() => lerEscolha({}), ErroRespostaIA);
  assert.throws(() => lerEscolha({ choices: [] }), ErroRespostaIA);
});

test("lerEscolha: rejeita resposta cortada", () => {
  assert.throws(() => lerEscolha({ choices: [{ finish_reason: "length", message: { content: "{" } }] }), ErroRespostaIA);
});

test("lerEscolha: rejeita conteúdo vazio", () => {
  assert.throws(() => lerEscolha({ choices: [{ finish_reason: "stop", message: { content: "" } }] }), ErroRespostaIA);
});

test("lerEscolha: devolve conteúdo normal", () => {
  assert.equal(lerEscolha({ choices: [{ finish_reason: "stop", message: { content: '{"ok":true}' } }] }), '{"ok":true}');
});

test("pedirJson: tenta novamente após resposta ilegível", async () => {
  let chamadas = 0;
  const resultado = await pedirJson("teste", async () => ++chamadas === 1 ? "lixo" : '{"questoes":[]}');
  assert.deepEqual(resultado, { questoes: [] });
  assert.equal(chamadas, 2);
});

test("pedirJson: tenta novamente após JSON cortado sem perder questões", async () => {
  let chamadas = 0;
  const completo = '{"questoes":[{"n":1,"texto":"uma"},{"n":2,"texto":"duas"}]}';
  const resultado = await pedirJson("teste", async () => ++chamadas === 1
    ? await fixture("cortado-2a-questao.txt")
    : completo);
  assert.equal(resultado.questoes.length, 2);
  assert.equal(chamadas, 2);
});

test("pedirJson: tenta novamente após ErroRespostaIA ao ler a escolha", async () => {
  let chamadas = 0;
  const resultado = await pedirJson("teste", async () => {
    chamadas++;
    if (chamadas === 1) return lerEscolha({});
    return '{"questoes":[]}';
  });
  assert.deepEqual(resultado, { questoes: [] });
  assert.equal(chamadas, 2);
});

test("pedirJson: rejeita após duas respostas ilegíveis", async () => {
  let chamadas = 0;
  await assert.rejects(pedirJson("teste", async () => { chamadas++; return "lixo"; }), ErroRespostaIA);
  assert.equal(chamadas, 2);
});
