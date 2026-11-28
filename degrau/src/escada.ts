/** A escada fixa de pré-requisitos (baseada na BNCC). De baixo (0) para cima. */

export const DEGRAU_IDS = ["fracoes", "sinais", "distrib", "equacoes", "funcoes"] as const;
export type DegrauId = (typeof DEGRAU_IDS)[number];

export interface Degrau {
  id: DegrauId;
  ano: string;
  titulo: string;
  detalhe: string;
  bncc?: string;
  atual?: boolean;
}

export const DEGRAUS: Degrau[] = [
  { id: "fracoes", ano: "6º ano", titulo: "Frações", detalhe: "somar, comparar e simplificar" },
  { id: "sinais", ano: "7º ano", titulo: "Números negativos", detalhe: "regra de sinais", bncc: "EF07MA04" },
  { id: "distrib", ano: "7º ano", titulo: "Expressões com letras", detalhe: "tirar parênteses, distributiva" },
  { id: "equacoes", ano: "8º ano", titulo: "Equações do 1º grau", detalhe: "isolar o x" },
  { id: "funcoes", ano: "1º ano", titulo: "Funções", detalhe: "conteúdo da prova de hoje", atual: true },
];

const ORDEM = new Map(DEGRAUS.map((d, i) => [d.id, i]));

export const ehDegrau = (v: unknown): v is DegrauId => typeof v === "string" && ORDEM.has(v as DegrauId);

/** O degrau que realmente quebrou é o mais baixo entre os erros do aluno. */
export function maisBaixo(degraus: (DegrauId | null | undefined)[]): DegrauId | null {
  const validos = degraus.filter(ehDegrau);
  if (!validos.length) return null;
  return validos.reduce((a, b) => (ORDEM.get(a)! <= ORDEM.get(b)! ? a : b));
}

export const tituloDegrau = (id: DegrauId) => DEGRAUS.find((d) => d.id === id)!;

export function descricaoParaPrompt(): string {
  return DEGRAUS.map((d) => `- "${d.id}": ${d.titulo} (${d.ano}): ${d.detalhe}`).join("\n");
}
