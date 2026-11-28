/* ==================================================================
   Correção MOCADA da demo.

   SÓ PARA GRAVAR O VÍDEO DA DEMO: ligue com NEXT_PUBLIC_PROVA_MOCADA=1.
   Por padrão fica DESLIGADO e toda foto enviada é corrigida de verdade
   pelo backend.

   Com a flag ligada, qualquer foto enviada vira a prova do João Pedro (public/demo/prova-joao.jpg)
   e a correção segue o ROTEIRO abaixo, sempre igual: a caneta lê cada
   questão, dá ✓ nas certas, circula o erro e escreve o bilhete na margem,
   e no fim circula a nota.

   O estado depende só do tempo desde o envio (o id carrega o horário), então
   qualquer aba que pergunte pela prova vê o mesmo momento da animação.

   Caixas (0 a 1) medidas na imagem por demo-prova/gerar.mjs → caixas.json.
   ================================================================== */

import type { Anotacao, Caixa, CorrecaoProva } from "./api";

export const PROVA_MOCADA = process.env.NEXT_PUBLIC_PROVA_MOCADA === "1";

const IMAGEM = { arquivo: "/demo/prova-joao.jpg", largura: 1240, altura: 1754 };
const ALUNO = "João Pedro Santos";

type Linha = { texto: string; caixa: Caixa };
type Questao = {
  n: number;
  enunciado: string;
  linhas: Linha[];
  /** observações escritas na folha depois do ✓ ou do bilhete */
  anotacoes?: Anotacao[];
  /** ausente = certa */
  erro?: { linha: number; trecho: string; caixa: Caixa; escreveu: string; certo: string; bilhete: string; explicacao: string };
};

const ROTEIRO: Questao[] = [
  {
    n: 1,
    enunciado: "Resolva a equação: 3x − 7 = −2x + 8",
    linhas: [
      { texto: "3x + 2x = 8 + 7", caixa: [0.1029, 0.2369, 0.3303, 0.2682] },
      { texto: "5x = 15", caixa: [0.1128, 0.2677, 0.2141, 0.2967] },
      { texto: "x = 3", caixa: [0.1092, 0.2969, 0.1915, 0.3268] },
    ],
    anotacoes: [{ texto: "Isolou o x direitinho. Muito bem!", em: [0.4, 0.258] }],
  },
  {
    n: 2,
    enunciado: "Simplifique a expressão: −2(x − 3) + 4x",
    linhas: [
      { texto: "−2x − 6 + 4x", caixa: [0.0998, 0.3733, 0.2768, 0.4032] },
      { texto: "= 2x − 6", caixa: [0.1206, 0.4039, 0.2388, 0.4342] },
    ],
    anotacoes: [
      { texto: "o resultado herdou o sinal: era 2x + 6", em: [0.3, 0.408], sublinha: [0.1206, 0.4039, 0.2388, 0.4342] },
    ],
    erro: {
      linha: 0,
      trecho: "− 6",
      caixa: [0.158, 0.3734, 0.1997, 0.4027],
      escreveu: "−2·(−3) = −6",
      certo: "−2·(−3) = +6",
      bilhete: "(−2)·(−3) = +6 → 2x + 6",
      explicacao: "Na distributiva, multiplicou −2 por −3 e manteve o sinal negativo. Menos vezes menos dá mais.",
    },
  },
  {
    n: 3,
    enunciado: "Resolva: x² + 5x − 6 = 0",
    linhas: [
      { texto: "Δ = 25 − 4·1·(−6)", caixa: [0.1013, 0.4797, 0.3993, 0.5112] },
      { texto: "Δ = 25 − 24 = 1", caixa: [0.1044, 0.5098, 0.3406, 0.5427] },
      { texto: "x = (−5 ± 1) / 2", caixa: [0.1096, 0.5423, 0.3421, 0.5717] },
      { texto: "x' = −2   x'' = −3", caixa: [0.1061, 0.572, 0.3389, 0.6036] },
    ],
    anotacoes: [
      { texto: "Montou o Δ certinho!", em: [0.43, 0.474] },
      { texto: "com Δ = 49 → x' = 1 e x'' = −6", em: [0.37, 0.576], sublinha: [0.1061, 0.572, 0.3389, 0.6036] },
    ],
    erro: {
      linha: 1,
      trecho: "25 − 24",
      caixa: [0.1766, 0.5104, 0.2799, 0.5413],
      escreveu: "−4·1·(−6) = −24",
      certo: "−4·1·(−6) = +24",
      bilhete: "−4·(−6) = +24 → Δ = 49",
      explicacao: "Montou o Δ certo, mas fez −4·(−6) = −24. Com Δ = 49 as raízes seriam 1 e −6.",
    },
  },
  {
    n: 4,
    enunciado: "Encontre o vértice da parábola f(x) = x² − 4x + 3",
    linhas: [
      { texto: "xv = −(−4) / 2 = −2", caixa: [0.1013, 0.6517, 0.3654, 0.6835] },
      { texto: "yv = 4 + 8 + 3 = 15", caixa: [0.1063, 0.6833, 0.386, 0.7135] },
      { texto: "V = (−2, 15)", caixa: [0.1107, 0.7133, 0.2724, 0.7451] },
    ],
    anotacoes: [
      { texto: "A fórmula está certa, só o sinal escorregou.", em: [0.41, 0.69] },
      { texto: "vértice: V = (2, −1)", em: [0.3, 0.722], sublinha: [0.1107, 0.7133, 0.2724, 0.7451] },
    ],
    erro: {
      linha: 0,
      trecho: "−(−4) / 2 = −2",
      caixa: [0.1784, 0.6512, 0.3654, 0.6825],
      escreveu: "−(−4) = −4",
      certo: "−(−4) = +4",
      bilhete: "−(−4) = +4 → xv = 2, V = (2, −1)",
      explicacao: "A fórmula do vértice está certa; o erro é o oposto de −4, que é +4. O resto da conta herdou o sinal.",
    },
  },
  {
    n: 5,
    enunciado: "Resolva: x/2 + 1/3 = 5/6",
    linhas: [
      { texto: "mmc = 6", caixa: [0.0997, 0.7936, 0.3102, 0.8244] },
      { texto: "3x + 2 = 5", caixa: [0.1095, 0.8252, 0.2656, 0.8544] },
      { texto: "3x = 3 → x = 1", caixa: [0.1125, 0.8544, 0.3537, 0.8868] },
    ],
    anotacoes: [{ texto: "Bem organizado! Usou o mmc certo.", em: [0.4, 0.8] }],
  },
];

/* --------------------------- ritmo (ms) --------------------------- */
/** Faixa de leitura passando pela folha antes da primeira marcação. */
const LEITURA_DA_PAGINA = 2600;
/** Da questão lida (marca-texto) até a conferência (✓ ou círculo + bilhete). */
const CONFERIR = 1600;
/** Uma questão inteira, do marca-texto até a próxima começar (dá tempo de escrever as observações). */
const POR_QUESTAO = 5600;
/** Tempo total até a nota aparecer. */
export const DURACAO_MOCADA = LEITURA_DA_PAGINA + ROTEIRO.length * POR_QUESTAO + 600;

const PREFIXO = "demo-";
export const ehMocada = (id: string) => id.startsWith(PREFIXO);
const inicioDo = (id: string) => Number(id.slice(PREFIXO.length).split("-")[0]) || Date.now();

/** Começa uma correção nova agora. */
export function novaCorrecaoMocada(): CorrecaoProva {
  return correcaoMocada(`${PREFIXO}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
}

/** A correção como está neste instante do roteiro. */
export function correcaoMocada(id: string, agora = Date.now()): CorrecaoProva {
  const t = Math.max(0, agora - inicioDo(id));
  const lidas = ROTEIRO.filter((_, k) => t >= LEITURA_DA_PAGINA + k * POR_QUESTAO);
  const conferidas = ROTEIRO.filter((_, k) => t >= LEITURA_DA_PAGINA + k * POR_QUESTAO + CONFERIR);
  const pronta = t >= DURACAO_MOCADA;
  const certas = conferidas.filter((q) => !q.erro).length;

  const atual = lidas[lidas.length - 1];
  const andamento = pronta
    ? undefined
    : !atual
      ? "Lendo a página 1"
      : conferidas.includes(atual)
        ? atual.erro ? `Anotando o erro da questão ${atual.n}` : `Questão ${atual.n} certa`
        : `Conferindo a questão ${atual.n}`;

  return {
    id,
    aluno: ALUNO,
    imagem: IMAGEM,
    paginas: [IMAGEM],
    leitura: {
      aluno: ALUNO,
      modelo: "demo",
      questoes: lidas.map((q) => ({
        n: q.n,
        pagina: 0,
        enunciado: q.enunciado,
        linhas: q.linhas.map((l, i) => ({ i, texto: l.texto, caixa: l.caixa, confianca: 0.97 })),
      })),
    },
    conferencias: conferidas.map((q) => ({
      n: q.n,
      status: q.erro ? "erro" : "certa",
      erroLinha: q.erro?.linha ?? null,
      motivo: q.erro?.explicacao ?? "Conta e resultado corretos.",
    })),
    diagnosticos: conferidas.map((q) => ({
      n: q.n,
      pagina: 0,
      resultado: q.erro ? "errada" : "certa",
      erroLinha: q.erro?.linha ?? null,
      trecho: q.erro?.trecho ?? null,
      caixaTrecho: q.erro?.caixa,
      anotacoes: q.anotacoes,
      escreveu: q.erro?.escreveu ?? null,
      certo: q.erro?.certo ?? null,
      tipo: q.erro ? "Acha que (−)·(−) = (−)" : null,
      bilhete: q.erro?.bilhete ?? null,
      explicacao: q.erro?.explicacao ?? "",
      degrau: q.erro ? "sinais" : null,
      confianca: 0.95,
    })),
    degrau: conferidas.some((q) => q.erro) ? "sinais" : null,
    resumo: pronta
      ? "Domina a montagem das equações, mas erra o sinal sempre que multiplica dois negativos (questões 2, 3 e 4)."
      : "",
    roteiro: [],
    estado: pronta ? "pronta" : "corrigindo",
    andamento,
    notaTexto: pronta ? `${(certas * 2).toFixed(1).replace(".", ",")}` : undefined,
    comentarioFinal: pronta
      ? { texto: "João, você monta bem as contas! Revise a regra de sinais: (−)·(−) = (+) e −(−a) = +a. Refaça a 2, a 3 e a 4.", em: [0.09, 0.905] }
      : undefined,
  };
}
