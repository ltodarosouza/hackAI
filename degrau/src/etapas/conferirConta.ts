/**
 * Etapa 2a – conferir a conta (código, sem IA), com mathjs.
 *
 * Acha a PRIMEIRA linha que não bate com a anterior:
 * - modo equação (1º grau em x): cada linha deve ter a mesma solução da anterior;
 * - modo expressão (linhas que começam com "="): cada linha deve valer o mesmo número.
 *
 * Se não conseguir interpretar, devolve "indeterminado" e o modelo de raciocínio decide sozinho.
 */
import { compile } from "mathjs";
import type { Conferencia, QuestaoLida } from "../schemas.ts";

const EPS = 1e-9;
const ROTULO = /^\s*[a-wyzA-Z]\s*\([^()]*\)\s*$/; // ex.: "f(-2)" usado como rótulo

export function normalizar(t: string): string {
  return t
    .replace(/[−–]/g, "-")
    .replace(/[·×]/g, "*")
    .replace(/÷/g, "/")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/,/g, ".")
    .trim();
}

const avaliar = (expr: string, x = 0): number => Number(compile(normalizar(expr)).evaluate({ x }));

type Solucao = { tipo: "uma"; x: number } | { tipo: "todas" } | { tipo: "nenhuma" };

/** Resolve uma equação do 1º grau em x avaliando lhs − rhs em pontos (não precisa de álgebra simbólica). */
export function solucao(equacao: string): Solucao | null {
  const lados = equacao.split("=").map((s) => s.trim());
  if (lados.length !== 2 || !lados[0] || !lados[1]) return null;
  const f = (x: number) => avaliar(lados[0], x) - avaliar(lados[1], x);
  const [f0, f1, f2] = [f(0), f(1), f(2)];
  if (Math.abs(f2 - 2 * f1 + f0) > EPS) throw new Error("não é do 1º grau");
  const a = f1 - f0;
  if (Math.abs(a) < EPS) return Math.abs(f0) < EPS ? { tipo: "todas" } : { tipo: "nenhuma" };
  return { tipo: "uma", x: -f0 / a };
}

const iguais = (a: Solucao, b: Solucao) =>
  a.tipo === b.tipo && (a.tipo !== "uma" || Math.abs(a.x - (b as { x: number }).x) < 1e-6);

const mostrar = (s: Solucao) => (s.tipo === "uma" ? `x = ${+s.x.toFixed(4)}` : s.tipo);

function equacaoDoEnunciado(enunciado: string): string | null {
  const trecho = enunciado.split(":").pop()!.trim();
  return trecho.split("=").length === 2 && trecho.includes("x") ? trecho : null;
}

export function conferir(q: QuestaoLida): Conferencia {
  const textos = q.linhas.map((l) => l.texto);
  const base = { n: q.n, erroLinha: null as number | null, motivo: "" };
  if (!textos.length) return { ...base, status: "indeterminado", motivo: "sem linhas" };
  try {
    const modoExpressao = textos.slice(1).some((t) => t.trimStart().startsWith("=")) || !textos.every((t) => t.includes("x"));
    return modoExpressao ? conferirExpressao(q.n, textos) : conferirEquacao(q.n, textos, equacaoDoEnunciado(q.enunciado));
  } catch (e) {
    return { ...base, status: "indeterminado", motivo: `não consegui interpretar: ${(e as Error).message}` };
  }
}

function conferirEquacao(n: number, textos: string[], enunciado: string | null): Conferencia {
  let anterior: Solucao | null = null;
  try {
    anterior = enunciado ? solucao(enunciado) : null;
  } catch {
    anterior = null; // enunciado em formato estranho: começa a comparar da linha 0
  }
  for (const [i, t] of textos.entries()) {
    const atual = solucao(t);
    if (!atual) return { n, status: "indeterminado", erroLinha: null, motivo: `linha ${i} não é uma equação` };
    if (anterior && !iguais(anterior, atual))
      return { n, status: "erro", erroLinha: i, motivo: `a solução mudou de ${mostrar(anterior)} para ${mostrar(atual)}` };
    anterior = atual;
  }
  return { n, status: "certa", erroLinha: null, motivo: "" };
}

function conferirExpressao(n: number, textos: string[]): Conferencia {
  let valor: number | null = null;
  for (const [i, t] of textos.entries()) {
    const partes = t.split("=").map((s) => s.trim()).filter((p) => p && !ROTULO.test(normalizar(p)));
    for (const p of partes) {
      const v = avaliar(p);
      if (valor !== null && Math.abs(v - valor) > 1e-6)
        return { n, status: "erro", erroLinha: i, motivo: `${valor} virou ${v}` };
      valor = v;
    }
  }
  return { n, status: "certa", erroLinha: null, motivo: "" };
}
