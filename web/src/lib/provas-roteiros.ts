/* ==================================================================
   Roteiros da correção pronta das 5 provas de exemplo (public/demo/provas).

   Cada roteiro diz o que o agente "vê" em cada linha, onde errou o aluno e o
   que a caneta escreve na margem. As caixas das linhas vêm de
   caixas-provas.json (medidas nas imagens por demo-prova/medir-provas.mjs).
   O gabarito de cada prova está em demo-prova/PROVAS.md.
   ================================================================== */

import type { Anotacao, Caixa, DegrauId } from "./api";
import caixas from "./caixas-provas.json";

export type Erro = {
  linha: number;
  /** trecho (substring do texto da linha) que a caneta circula */
  trecho: string;
  escreveu: string;
  certo: string;
  tipo: string;
  bilhete: string;
  explicacao: string;
  degrau: DegrauId;
};
/** Observação à mão ao lado da questão. `sublinha` = sublinhar a linha antes de escrever. */
type Nota = { linha: number; texto: string; sublinha?: boolean };
export type Questao = { n: number; enunciado: string; linhas: string[]; notas: Nota[]; erro?: Erro };
export type Roteiro = {
  nome: string;
  questoes: Questao[];
  resumo: string;
  comentario: string;
  degrau: DegrauId;
};

const ENUNCIADO = {
  1: "Resolva a equação: 3x − 7 = −2x + 8",
  2: "Simplifique a expressão: −2(x − 3) + 4x",
  3: "Resolva: x² + 5x − 6 = 0",
  4: "Encontre o vértice da parábola f(x) = x² − 4x + 3",
  5: "Resolva: x/2 + 1/3 = 5/6",
} as const;

const q = (n: 1 | 2 | 3 | 4 | 5, linhas: string[], notas: Nota[], erro?: Erro): Questao => ({ n, enunciado: ENUNCIADO[n], linhas, notas, erro });

/* ------------------------------- Henrique ------------------------------- */
const henrique: Roteiro = {
  nome: "Henrique Alves",
  degrau: "distrib",
  resumo:
    "Resolve bem equações e Bhaskara, mas escorrega em dois pontos: não distribui o −2 pelos dois termos (questão 2) e erra uma conta de sinais no y do vértice (questão 4).",
  comentario: "Henrique, bom raciocínio! Revise a distributiva e as contas com sinal. Refaça a 2 e a 4.",
  questoes: [
    q(1, ["3x + 2x = 8 + 7", "5x = 15", "x = 3"], [{ linha: 0, texto: "Isolou o x direitinho. Muito bem!" }]),
    q(
      2,
      ["−2x − 3 + 4x", "= 2x − 3"],
      [{ linha: 1, texto: "o resultado herdou o erro: era 2x + 6", sublinha: true }],
      {
        linha: 0,
        trecho: "− 3",
        escreveu: "−2(x − 3) = −2x − 3",
        certo: "−2(x − 3) = −2x + 6",
        tipo: "Distributiva só no 1º termo",
        bilhete: "(−2)·(−3) = +6 → 2x + 6",
        explicacao: "Multiplicou o −2 só pelo x e esqueceu do −3. A distributiva vale para os dois termos do parêntese.",
        degrau: "distrib",
      },
    ),
    q(3, ["Δ = 25 − 4·1·(−6)", "Δ = 25 + 24 = 49", "x = (−5 ± 7) / 2", "x' = 1   x'' = −6"], [
      { linha: 1, texto: "Δ = 49, certinho!" },
      { linha: 3, texto: "Bhaskara completo, sem erro." },
    ]),
    q(
      4,
      ["xv = −(−4) / 2 = 2", "yv = 4 − 8 + 3 = 1", "V = (2, 1)"],
      [
        { linha: 0, texto: "xv certinho! Agora confere o y." },
        { linha: 2, texto: "vértice: V = (2, −1)", sublinha: true },
      ],
      {
        linha: 1,
        trecho: "4 − 8 + 3 = 1",
        escreveu: "4 − 8 + 3 = 1",
        certo: "4 − 8 + 3 = −1",
        tipo: "Lapso de conta com sinais",
        bilhete: "4 − 8 + 3 = −1 → V = (2, −1)",
        explicacao: "O xv está certo. Na conta do y, 4 − 8 + 3 dá −1, e não 1: lapso ao somar com sinais.",
        degrau: "sinais",
      },
    ),
    q(5, ["mmc = 6", "3x + 2 = 5", "3x = 3 → x = 1"], [{ linha: 0, texto: "Bem organizado! Usou o mmc certo." }]),
  ],
};

/* -------------------------------- João Pedro ------------------------------- */
const joao: Roteiro = {
  nome: "João Pedro",
  degrau: "equacoes",
  resumo:
    "Acerta a distributiva e o vértice. Erra ao trocar termos de membro sem trocar o sinal (questão 1), ao usar +b na fórmula (questão 3) e ao esquecer de multiplicar o 1/3 pelo mmc (questão 5).",
  comentario: "João, a base está lá! Cuidado com os sinais e com o mmc. Refaça a 1, a 3 e a 5.",
  questoes: [
    q(
      1,
      ["3x − 2x = 8 − 7", "x = 1"],
      [{ linha: 1, texto: "herdou o erro: era x = 3", sublinha: true }],
      {
        linha: 0,
        trecho: "3x − 2x = 8 − 7",
        escreveu: "−2x e −7 passaram de lado sem mudar o sinal",
        certo: "3x + 2x = 8 + 7",
        tipo: "Troca de membro sem trocar o sinal",
        bilhete: "troca de lado, troca o sinal → x = 3",
        explicacao: "Passou os termos para o outro membro sem trocar o sinal: −2x vira +2x e −7 vira +7.",
        degrau: "equacoes",
      },
    ),
    q(2, ["−2x + 6 + 4x", "= 2x + 6"], [{ linha: 0, texto: "Distributiva perfeita!" }]),
    q(
      3,
      ["Δ = 25 − 4·1·(−6)", "Δ = 25 + 24 = 49", "x = (5 ± 7) / 2", "x' = 6   x'' = −1"],
      [
        { linha: 1, texto: "Δ = 49, certinho!" },
        { linha: 3, texto: "as raízes certas: x' = 1 e x'' = −6", sublinha: true },
      ],
      {
        linha: 2,
        trecho: "(5 ± 7)",
        escreveu: "−b = 5",
        certo: "−b = −5",
        tipo: "Usou +b em vez de −b",
        bilhete: "−b = −5 → x = 1 e x = −6",
        explicacao: "O Δ está certo, mas na fórmula usou +b no lugar de −b. Como b = 5, o numerador começa em −5.",
        degrau: "equacoes",
      },
    ),
    q(4, ["xv = −(−4) / 2 = 2", "yv = 4 − 8 + 3 = −1", "V = (2, −1)"], [{ linha: 2, texto: "Vértice perfeito!" }]),
    q(
      5,
      ["mmc = 6", "3x + 1 = 5", "3x = 4 → x = 4/3"],
      [],
      {
        linha: 1,
        trecho: "3x + 1 = 5",
        escreveu: "(1/3)·6 = 1",
        certo: "(1/3)·6 = 2",
        tipo: "Esqueceu de multiplicar todos os termos pelo mmc",
        bilhete: "(1/3)·6 = 2 → 3x + 2 = 5 → x = 1",
        explicacao: "Multiplicou o x/2 por 6, mas não o 1/3: todos os termos vão pelo mmc. 1/3 · 6 = 2, e não 1.",
        degrau: "fracoes",
      },
    ),
  ],
};

/* --------------------------------- Lucas ---------------------------------- */
const lucas: Roteiro = {
  nome: "Lucas Ferreira",
  degrau: "equacoes",
  resumo:
    "Prova muito boa. Só tropeça no produto nulo (questão 3): aplicou a propriedade com o lado direito diferente de zero.",
  comentario: "Lucas, ótima prova! Produto nulo só funciona com zero do outro lado. Refaça a 3.",
  questoes: [
    q(1, ["3x + 2x = 8 + 7", "5x = 15", "x = 3"], [{ linha: 0, texto: "Trocou de lado e de sinal. Muito bem!" }]),
    q(2, ["−2x + 6 + 4x", "= 2x + 6"], [{ linha: 0, texto: "Distributiva perfeita!" }]),
    q(
      3,
      ["x² + 5x = 6", "x(x + 5) = 6", "x = 6   ou   x + 5 = 6", "x = 6   ou   x = 1"],
      [
        { linha: 0, texto: "Isolou o 6 certinho." },
        { linha: 3, texto: "as raízes certas: x' = 1 e x'' = −6", sublinha: true },
      ],
      {
        linha: 2,
        trecho: "x = 6   ou   x + 5 = 6",
        escreveu: "x(x + 5) = 6 ⇒ x = 6 ou x + 5 = 6",
        certo: "x² + 5x − 6 = 0 ⇒ Bhaskara: x = 1 ou x = −6",
        tipo: "Produto nulo com lado direito diferente de zero",
        bilhete: "só vale = 0 → use Bhaskara: 1 e −6",
        explicacao:
          "A propriedade do produto nulo só vale quando o produto é igual a zero. Aqui x(x + 5) = 6, então não dá para igualar cada fator a 6.",
        degrau: "equacoes",
      },
    ),
    q(4, ["xv = −(−4) / 2 = 2", "yv = 4 − 8 + 3 = −1", "V = (2, −1)"], [{ linha: 2, texto: "Vértice perfeito!" }]),
    q(5, ["mmc = 6", "3x + 2 = 5", "3x = 3 → x = 1"], [{ linha: 0, texto: "Usou o mmc certo. Muito bem!" }]),
  ],
};

/* -------------------------------- Mateus ---------------------------------- */
const mateus: Roteiro = {
  nome: "Mateus Ribeiro",
  degrau: "fracoes",
  resumo:
    "Resolve bem equações e Bhaskara. Deixou a questão 4 em branco e, nas frações, somou numeradores e denominadores (questão 5).",
  comentario: "Mateus, ótimo nas equações! Revise a fórmula do vértice e a soma de frações. Refaça a 4 e a 5.",
  questoes: [
    q(1, ["3x + 2x = 8 + 7", "5x = 15", "x = 3"], [{ linha: 0, texto: "Isolou o x direitinho. Muito bem!" }]),
    q(2, ["−2x + 6 + 4x", "= 2x + 6"], [{ linha: 0, texto: "Distributiva perfeita!" }]),
    q(3, ["Δ = 25 − 4·1·(−6)", "Δ = 25 + 24 = 49", "x = (−5 ± 7) / 2", "x' = 1   x'' = −6"], [
      { linha: 1, texto: "Δ = 49, certinho!" },
      { linha: 3, texto: "Bhaskara completo, sem erro." },
    ]),
    q(
      4,
      ["xv = −b / 2a", "não lembro como faz"],
      [{ linha: 0, texto: "a fórmula estava certa, não precisava riscar!" }],
      {
        linha: 1,
        trecho: "não lembro como faz",
        escreveu: "(sem resposta)",
        certo: "xv = 2 e V = (2, −1)",
        tipo: "Questão em branco: não lembrou como aplicar a fórmula",
        bilhete: "xv = −b/2a = 4/2 = 2 → V = (2, −1)",
        explicacao: "Começou com a fórmula certa do vértice, mas riscou e desistiu. Com a = 1 e b = −4: xv = 2 e yv = −1.",
        degrau: "funcoes",
      },
    ),
    q(
      5,
      ["(x + 1) / (2 + 3) = 5/6", "(x + 1) / 5 = 5/6", "x = 19/6"],
      [{ linha: 2, texto: "com o mmc dá x = 1", sublinha: true }],
      {
        linha: 0,
        trecho: "(x + 1) / (2 + 3)",
        escreveu: "x/2 + 1/3 = (x + 1)/(2 + 3)",
        certo: "x/2 + 1/3 = (3x + 2)/6",
        tipo: "Soma frações somando numeradores e denominadores",
        bilhete: "mmc = 6 → 3x + 2 = 5 → x = 1",
        explicacao: "Somou numerador com numerador e denominador com denominador. Para somar frações, primeiro iguale os denominadores (mmc).",
        degrau: "fracoes",
      },
    ),
  ],
};

/* --------------------------------- Sofia ---------------------------------- */
const sofia: Roteiro = {
  nome: "Sofia Andrade",
  degrau: "sinais",
  resumo:
    "Erra a regra de sinais em quase toda a prova (questões 1 a 4): trata (−)·(−) como (−) e −(−a) como −a. A questão 5, com frações, está certa.",
  comentario: "Sofia, a 5 mostra que você sabe! Revise a regra de sinais: (−)·(−) = (+). Refaça de 1 a 4.",
  questoes: [
    q(
      1,
      ["3x + 2x = 8 − 7", "5x = 1", "x = 1/5"],
      [{ linha: 2, texto: "com 8 + 7 = 15 dá x = 3", sublinha: true }],
      {
        linha: 0,
        trecho: "8 − 7",
        escreveu: "−7 passa para o outro lado como −7",
        certo: "−7 passa como +7: 8 + 7",
        tipo: "Trocou de membro sem trocar o sinal",
        bilhete: "−7 vira +7 → 5x = 15 → x = 3",
        explicacao: "Passou o −7 para o outro membro mantendo o sinal; ele vira +7. Em vez de 8 + 7 = 15, fez 8 − 7 = 1.",
        degrau: "sinais",
      },
    ),
    q(
      2,
      ["−2x − 6 + 4x", "= 2x − 6"],
      [{ linha: 1, texto: "o resultado herdou o sinal: era 2x + 6", sublinha: true }],
      {
        linha: 0,
        trecho: "− 6",
        escreveu: "−2·(−3) = −6",
        certo: "−2·(−3) = +6",
        tipo: "Acha que (−)·(−) = (−)",
        bilhete: "(−2)·(−3) = +6 → 2x + 6",
        explicacao: "Na distributiva, multiplicou −2 por −3 e manteve o sinal negativo. Menos vezes menos dá mais.",
        degrau: "sinais",
      },
    ),
    q(
      3,
      ["Δ = 25 − 4·1·(−6)", "Δ = 25 − 24 = 1", "x = (−5 ± 1) / 2", "x' = −2   x'' = −3"],
      [
        { linha: 0, texto: "Montou o Δ certinho!" },
        { linha: 3, texto: "com Δ = 49 → x' = 1 e x'' = −6", sublinha: true },
      ],
      {
        linha: 1,
        trecho: "25 − 24",
        escreveu: "−4·1·(−6) = −24",
        certo: "−4·1·(−6) = +24",
        tipo: "Acha que (−)·(−) = (−)",
        bilhete: "−4·(−6) = +24 → Δ = 49",
        explicacao: "Montou o Δ certo, mas fez −4·(−6) = −24. Com Δ = 49 as raízes seriam 1 e −6.",
        degrau: "sinais",
      },
    ),
    q(
      4,
      ["xv = −(−4) / 2 = −2", "yv = 4 + 8 + 3 = 15", "V = (−2, 15)"],
      [
        { linha: 0, texto: "A fórmula está certa, só o sinal escorregou." },
        { linha: 2, texto: "vértice: V = (2, −1)", sublinha: true },
      ],
      {
        linha: 0,
        trecho: "−(−4) / 2 = −2",
        escreveu: "−(−4) = −4",
        certo: "−(−4) = +4",
        tipo: "Acha que −(−a) = −a",
        bilhete: "−(−4) = +4 → xv = 2, V = (2, −1)",
        explicacao: "A fórmula do vértice está certa; o erro é o oposto de −4, que é +4. O resto da conta herdou o sinal.",
        degrau: "sinais",
      },
    ),
    q(5, ["x + 1/5   mmc = 6", "3x + 2 = 5", "3x = 3 → x = 1"], [{ linha: 1, texto: "Certinho, mesmo com o rabisco!" }]),
  ],
};

export const ROTEIROS: Record<string, Roteiro> = {
  "henrique-alves": henrique,
  "joao-pedro": joao,
  "lucas-ferreira": lucas,
  "mateus-ribeiro": mateus,
  "sofia-andrade": sofia,
};

export const imagemDaProva = (alunoId: string) => ({ arquivo: `/demo/provas/prova-${alunoId}.jpg`, largura: 1240, altura: 1754 });

/** Caixa (0 a 1) da linha `i` da questão `n` do aluno, medida na imagem. */
export function caixaDaLinha(alunoId: string, n: number, i: number): Caixa {
  const mapa = caixas as Record<string, Record<string, (number[] | null)[]>>;
  const c = mapa[alunoId]?.[String(n)]?.[i];
  return (c ?? [0.1, 0.3, 0.4, 0.33]) as Caixa;
}

/** Caixa do trecho dentro da linha, pela posição dos caracteres (a letra é de largura parecida). */
export function caixaDoTrecho(linha: Caixa, texto: string, trecho: string): Caixa {
  const ini = texto.indexOf(trecho);
  if (ini < 0 || trecho === texto) return linha;
  const [x0, y0, x1, y1] = linha;
  const larg = x1 - x0;
  const a = x0 + (ini / texto.length) * larg;
  const b = x0 + ((ini + trecho.length) / texto.length) * larg;
  return [Math.max(x0, a - 0.006), y0, Math.min(x1, b + 0.006), y1];
}

/** Onde escrever uma observação: à direita da questão, na altura da linha. */
export function posicaoNota(alunoId: string, questao: Questao, linha: number): [number, number] {
  const fim = Math.max(...questao.linhas.map((_, i) => caixaDaLinha(alunoId, questao.n, i)[2]));
  return [Math.max(0.42, fim + 0.04), caixaDaLinha(alunoId, questao.n, linha)[1]];
}

export type { Anotacao };
