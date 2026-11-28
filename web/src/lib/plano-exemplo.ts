/* ==================================================================
   PLANO DE EXEMPLO — escrito à mão, no MESMO formato que o agente vai
   devolver. Serve para construir a tela antes do agente existir e como
   reserva na demo. Tudo aqui é para o professor; nada vai para o aluno.
   ================================================================== */

import { PROVA, STUDENTS, type Student } from "./data";
import { montarCascata, type ConteudoAula, type PlanoAulas } from "./plano";

export const AULAS_EXEMPLO: Record<string, ConteudoAula> = {
  eq1: {
    aula: "eq1",
    titulo: "Equação do 1º grau com frações",
    porQue:
      "Vem primeiro porque é a base das outras equações da prova, e porque a lacuna de frações aparece aqui (Q5). Retomar frações agora deixa a equação do 1º grau livre para quem travou nela.",
    objetivo: "Resolver equações do 1º grau com frações usando o mmc, entendendo por que os denominadores precisam ser iguais.",
    momentos: [
      {
        nome: "Abertura",
        minutos: 10,
        descricao:
          "Escreva no quadro, sem nome, a resolução errada mais comum da Q5: x/2 + 1/3 = (x + 1)/5. Pergunte à turma se 1/2 + 1/3 pode dar 2/5.",
      },
      {
        nome: "Retomada: frações",
        minutos: 15,
        retomada: "fracoes",
        descricao:
          "Desenhe barras de fração no quadro e mostre 1/2 e 1/3 divididos em sextos. Peça que a turma some 1/2 + 1/3 e depois 2/5 + 1/4.",
      },
      {
        nome: "Desenvolvimento",
        minutos: 20,
        descricao:
          "Volte à Q5: multiplique os dois lados por 6 e resolva com a turma. Depois proponha duas equações do mesmo tipo em duplas, juntando quem errou a Q5 com quem acertou.",
      },
      { nome: "Fechamento", minutos: 5, descricao: "Faça as perguntas de checagem no quadro e veja quem já acerta." },
    ],
    errosEsperados: [{ skill: "fracoes", erro: "Somar numeradores e denominadores: 1/2 + 1/3 = 2/5" }],
    checagem: ["1/2 + 1/3 = ?", "Resolva: x/3 + 1/2 = 7/6"],
    preparo: ["Barras de fração desenhadas no quadro", "Resolução da Q5 copiada sem o nome do aluno"],
  },

  distributiva: {
    aula: "distributiva",
    titulo: "Distributiva com números negativos",
    porQue:
      "É o primeiro ponto da prova em que a regra de sinais aparece sozinha, sem outras contas em volta (Q2). A mesma lacuna está por trás das questões 2, 3 e 4. Retomá-la aqui destrava expressões, Bhaskara, fatoração e a função quadrática.",
    objetivo: "Aplicar a distributiva com números negativos sem errar o sinal.",
    momentos: [
      {
        nome: "Abertura",
        minutos: 5,
        descricao:
          "Escreva −2(x − 3) no quadro e peça o resultado no caderno, em silêncio. Mostre as duas respostas que mais aparecerem: −2x − 6 e −2x + 6.",
      },
      {
        nome: "Retomada: regra de sinais",
        minutos: 20,
        retomada: "int_mult",
        descricao:
          "Construa a regra pela sequência (−3)·3, (−3)·2, (−3)·1, (−3)·0, (−3)·(−1)… e peça que a turma explique o padrão. Evite apresentar como regra para decorar.",
      },
      {
        nome: "Desenvolvimento",
        minutos: 20,
        descricao: "Volte à distributiva com três expressões que tenham dois negativos. Chame ao quadro quem já domina para explicar o passo do sinal.",
      },
      { nome: "Fechamento", minutos: 5, descricao: "Faça as perguntas de checagem no quadro." },
    ],
    errosEsperados: [{ skill: "int_mult", erro: "Achar que (−)·(−) = (−): −2·(−3) = −6" }],
    checagem: ["(−4)·(−5) = ?", "Simplifique: −3(2 − x)"],
    preparo: ["Sequência de multiplicações escrita no quadro", "Reta numérica desenhada"],
  },

  eq2: {
    aula: "eq2",
    titulo: "Equação do 2º grau: Δ e produto nulo",
    porQue:
      "Depende da regra de sinais, já retomada na aula anterior: o erro mais comum da Q3 foi no cálculo do Δ. É também onde alguns alunos erraram o próprio conteúdo (produto nulo com o lado diferente de zero).",
    objetivo: "Calcular o Δ corretamente e saber quando o produto nulo vale.",
    momentos: [
      {
        nome: "Abertura",
        minutos: 10,
        descricao: "Calcule com a turma o Δ de x² + 5x − 6 = 0, parando no −4·1·(−6). Pergunte qual é o sinal antes de seguir.",
      },
      {
        nome: "Reforço: regra de sinais",
        minutos: 10,
        retomada: "int_mult",
        descricao: "Três cálculos de Δ com o termo c negativo, em duplas.",
      },
      {
        nome: "Desenvolvimento",
        minutos: 25,
        descricao: "Compare x(x + 5) = 0 com x(x + 5) = 6. Peça que a turma explique por que a segunda não dá x = 6.",
      },
      { nome: "Fechamento", minutos: 5, descricao: "Faça as perguntas de checagem no quadro." },
    ],
    errosEsperados: [
      { skill: "int_mult", erro: "Δ = 25 − 24 = 1, em vez de 25 + 24 = 49" },
      { skill: "eq2", erro: "x(x + 5) = 6, logo x = 6 (produto nulo com o lado diferente de zero)" },
    ],
    checagem: ["Calcule o Δ de x² − 2x − 8", "Resolva: x(x − 2) = 0"],
    preparo: ["Resolução da Q3 com o erro do Δ, sem o nome do aluno"],
  },

  quadratica: {
    aula: "quadratica",
    titulo: "Vértice da função quadrática",
    porQue:
      "É o conteúdo atual e o fim da cadeia: depende da equação do 2º grau e da regra de sinais. Chega aqui quando as lacunas anteriores já foram retomadas.",
    objetivo: "Encontrar o vértice de uma parábola e interpretar o resultado no gráfico.",
    momentos: [
      { nome: "Abertura", minutos: 5, descricao: "Mostre, sem nome, o erro −(−4) = −4 no cálculo de xv da Q4." },
      {
        nome: "Reforço: regra de sinais",
        minutos: 10,
        retomada: "int_mult",
        descricao: "Calcule −b/2a para três funções com b negativo.",
      },
      {
        nome: "Desenvolvimento",
        minutos: 30,
        descricao: "Monte com a turma a tabela de f(x) = x² − 4x + 3, marque os pontos e localize o vértice no gráfico.",
      },
      { nome: "Fechamento", minutos: 5, descricao: "Faça as perguntas de checagem no quadro." },
    ],
    errosEsperados: [{ skill: "int_mult", erro: "−(−4) = −4 no cálculo de xv" }],
    checagem: ["Vértice de f(x) = −x² + 6x", "Raízes de 2x² − 8 = 0"],
    preparo: ["Plano cartesiano desenhado no quadro"],
  },
};

/** plano completo de exemplo: cascata calculada + conteúdo escrito à mão */
export function planoExemplo(students: Student[] = STUDENTS, prova: { id: string; questoes: typeof PROVA.questoes } = PROVA): PlanoAulas {
  return {
    cascata: montarCascata(students, prova.questoes),
    // o roteiro escrito à mão é só da Prova 3; nas outras provas, só o agente escreve
    aulas: prova.id === PROVA.id ? AULAS_EXEMPLO : {},
    fonte: "exemplo",
  };
}
