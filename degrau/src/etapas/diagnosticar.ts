/** Etapa 2b – explicar o erro e escolher o degrau (modelo de raciocínio). */
import { lerPrompt } from "../prompts.ts";
import { MODELO_RACIOCINIO } from "../config.ts";
import { descricaoParaPrompt, ehDegrau } from "../escada.ts";
import { conversar, pedirJson } from "../featherless.ts";
import { Diagnostico, type Conferencia, type QuestaoLida } from "../schemas.ts";

const PROMPT = lerPrompt("diagnostico.md")
  .replace("{degraus}", descricaoParaPrompt());

/*
 * O modelo de raciocínio (Qwen) gasta tokens pensando antes do JSON final, e esse raciocínio
 * conta no max_tokens. Com 4 mil a resposta vinha cortada (finish_reason "length").
 * Primeira tentativa com 16 mil; se vier ilegível, a nova tentativa sobe para 32 mil.
 * "/no_think" no fim do pedido reduz o raciocínio (mesmo truque usado no plano de aulas).
 */
const MAX_TOKENS_DIAGNOSTICO = [16000, 32000];
const SUFIXO_SEM_RACIOCINIO = "\n\n/no_think";

export async function diagnosticar(q: QuestaoLida, conf: Conferencia, modelo = MODELO_RACIOCINIO): Promise<Diagnostico> {
  const entrada = {
    enunciado: q.enunciado,
    linhas: q.linhas.map((l) => ({ i: l.i, texto: l.texto })),
    conferencia_automatica: conf,
  };
  const usuario = "Questão:\n" + JSON.stringify(entrada, null, 2) + SUFIXO_SEM_RACIOCINIO;
  // pedirJson chama esta função uma vez por tentativa, em sequência: cada tentativa usa um limite maior.
  let tentativa = 0;
  const b = await pedirJson("diagnosticar", () => {
    const limite = MAX_TOKENS_DIAGNOSTICO[Math.min(tentativa++, MAX_TOKENS_DIAGNOSTICO.length - 1)];
    return conversar(modelo, PROMPT, usuario, limite);
  });

  const d = {
    n: q.n,
    resultado: b.resultado === "certa" ? "certa" : "errada",
    erroLinha: b.erro_linha ?? null,
    trecho: b.trecho ?? null,
    escreveu: b.escreveu ?? null,
    certo: b.certo ?? null,
    tipo: b.tipo ?? null,
    bilhete: b.bilhete ?? null,
    explicacao: String(b.explicacao ?? ""),
    degrau: ehDegrau(b.degrau) ? b.degrau : null,
    confianca: Math.max(0, Math.min(1, Number(b.confianca ?? 0.5))),
  };
  // A conferência automática manda quando ela tem certeza.
  if (conf.status === "erro") Object.assign(d, { resultado: "errada", erroLinha: conf.erroLinha });
  if (conf.status === "certa") Object.assign(d, { resultado: "certa", erroLinha: null, degrau: null });
  return Diagnostico.parse(d);
}
