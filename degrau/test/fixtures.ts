/** Dados fictícios da prova da Ana, usados nos testes e no exemplo do front. */
import type { Diagnostico, Leitura } from "../src/schemas.ts";

const linha = (i: number, texto: string, y: number) => ({
  i,
  texto,
  caixa: [0.14, y, 0.14 + texto.length * 0.022, y + 0.032] as [number, number, number, number],
  confianca: 0.93,
});

export const leituraAna: Leitura = {
  aluno: "Ana Beatriz",
  modelo: "exemplo",
  questoes: [
    { n: 1, enunciado: "Resolva: 3x + 4 = 19", linhas: [linha(0, "3x + 4 = 19", 0.17), linha(1, "3x = 15", 0.21), linha(2, "x = 5", 0.25)] },
    {
      n: 2,
      enunciado: "Resolva: 2x − 3(x − 5) = 7",
      linhas: [
        linha(0, "2x − 3(x − 5) = 7", 0.38),
        linha(1, "2x − 3x − 15 = 7", 0.42),
        linha(2, "−x − 15 = 7", 0.46),
        linha(3, "−x = 22", 0.5),
        linha(4, "x = −22", 0.54),
      ],
    },
    {
      n: 3,
      enunciado: "Se f(x) = x² − 3x, calcule f(−2)",
      linhas: [linha(0, "f(−2) = (−2)² − 3(−2)", 0.67), linha(1, "= 4 − 6", 0.71), linha(2, "= −2", 0.75)],
    },
  ],
};

/** O que o modelo de raciocínio devolveria (para gerar o exemplo sem chamar a API). */
export const diagnosticosAna: Diagnostico[] = [
  { n: 1, resultado: "certa", erroLinha: null, trecho: null, escreveu: null, certo: null, tipo: null, bilhete: null, explicacao: "Questão 1 está certa. Ela isolou o x sem problema.", degrau: null, confianca: 0.95 },
  {
    n: 2, resultado: "errada", erroLinha: 1, trecho: "− 15", escreveu: "−3 · (−5) = −15", certo: "−3 · (−5) = +15",
    tipo: "sinal na multiplicação de negativos", bilhete: "Menos com menos dá mais.",
    explicacao: "Na linha 2, −3 vezes −5 virou −15. Deveria ser +15. Daí pra frente a conta está certa, só que em cima do número errado.",
    degrau: "sinais", confianca: 0.92,
  },
  {
    n: 3, resultado: "errada", erroLinha: 1, trecho: "− 6", escreveu: "−3 · (−2) = −6", certo: "−3 · (−2) = +6",
    tipo: "sinal na multiplicação de negativos", bilhete: "De novo o sinal. Entendeu o que é f(−2).",
    explicacao: "Ela substituiu certinho, o que mostra que entendeu função. Mas −3 vezes −2 virou −6 de novo.",
    degrau: "sinais", confianca: 0.9,
  },
];
