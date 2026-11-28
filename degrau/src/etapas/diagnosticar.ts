/** Etapa 2b – explicar o erro e escolher o degrau (modelo de raciocínio). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MODELO_RACIOCINIO } from "../config.ts";
import { descricaoParaPrompt, ehDegrau } from "../escada.ts";
import { conversar, pedirJson } from "../featherless.ts";
import { Diagnostico, type Conferencia, type QuestaoLida } from "../schemas.ts";

const PROMPT = fs
  .readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../prompts/diagnostico.md"), "utf8")
  .replace("{degraus}", descricaoParaPrompt());

export async function diagnosticar(q: QuestaoLida, conf: Conferencia, modelo = MODELO_RACIOCINIO): Promise<Diagnostico> {
  const entrada = {
    enunciado: q.enunciado,
    linhas: q.linhas.map((l) => ({ i: l.i, texto: l.texto })),
    conferencia_automatica: conf,
  };
  const b = await pedirJson("diagnosticar", () => conversar(modelo, PROMPT, "Questão:\n" + JSON.stringify(entrada, null, 2), 4000));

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
