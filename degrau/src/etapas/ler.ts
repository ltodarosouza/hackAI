/**
 * Etapa 1 – ler a prova (modelo de visão).
 * Saída: texto literal de cada linha + caixa normalizada de 0 a 1.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MODELO_VISAO } from "../config.ts";
import { conversar, imagemDataUrl, pedirJson } from "../featherless.ts";
import { Leitura, type Caixa } from "../schemas.ts";

const PROMPT = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "../prompts/leitura.md"),
  "utf8",
);

/**
 * Converte qualquer formato que o modelo devolver para 0..1.
 * - valores <= 1     → já normalizado
 * - valores <= 1000  → escala 0–1000 (o que pedimos no prompt)
 * - valores maiores  → pixels da imagem
 */
export function normalizarCaixa(caixa: unknown, largura: number, altura: number): Caixa {
  const v = Array.isArray(caixa) && caixa.length === 4 ? caixa.map(Number) : [0, 0, 0, 0];
  const m = Math.max(...v);
  const [sx, sy] = m <= 1 ? [1, 1] : m <= 1000 ? [1000, 1000] : [largura, altura];
  const lim = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
  const [x0, x1] = [v[0] / sx, v[2] / sx].sort((a, b) => a - b);
  const [y0, y1] = [v[1] / sy, v[3] / sy].sort((a, b) => a - b);
  return [lim(x0), lim(y0), lim(x1), lim(y1)];
}

export async function ler(imagem: string, largura: number, altura: number, modelo = MODELO_VISAO): Promise<Leitura> {
  const url = await imagemDataUrl(imagem);
  const bruto = await pedirJson("ler", () => conversar(modelo, PROMPT, [
    { type: "text", text: "Transcreva esta prova seguindo as regras. Responda só com o JSON." },
    { type: "image_url", image_url: { url } },
  ], 16000, { json: true }));
  return Leitura.parse({
    aluno: bruto.aluno ?? null,
    modelo,
    questoes: (bruto.questoes ?? []).map((q: any, qi: number) => ({
      n: Number(q.n ?? qi + 1),
      enunciado: String(q.enunciado ?? ""),
      linhas: (q.linhas ?? []).map((l: any, i: number) => ({
        i,
        texto: String(l.texto ?? "").trim(),
        caixa: normalizarCaixa(l.caixa, largura, altura),
        confianca: Math.max(0, Math.min(1, Number(l.confianca ?? 0.5))),
      })),
    })),
  });
}
