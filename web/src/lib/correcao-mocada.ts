/* ==================================================================
   Correção PRONTA das provas de exemplo.

   Quando o professor escolhe uma das 5 provas de exemplo (provas-exemplo.tsx),
   o agente NÃO é chamado: a correção segue o roteiro pronto dessa prova
   (provas-roteiros.ts), sempre igual e rápida. A caneta lê cada questão, dá ✓
   nas certas, circula o erro e escreve o bilhete na margem, e no fim circula
   a nota. Fotos enviadas de verdade (câmera, upload, celular) vão para o
   agente de verdade, sem passar por aqui.

   O estado depende só do tempo desde o envio (o id carrega o horário e o aluno),
   então qualquer aba que pergunte pela prova vê o mesmo momento da animação.
   ================================================================== */

import type { CorrecaoProva } from "./api";
import { ROTEIROS, caixaDaLinha, caixaDoTrecho, imagemDaProva, posicaoNota } from "./provas-roteiros";

/** Fotos que vieram da lista de provas de exemplo → id do aluno dono da prova. */
const exemplos = new WeakMap<Blob, string>();
export const marcarProvaExemplo = (foto: Blob, alunoId: string) => void exemplos.set(foto, alunoId);
/** A foto (ou uma das fotos) é de uma prova de exemplo? Devolve o aluno. */
export function alunoDaProvaExemplo(fotos: Blob | Blob[]): string | undefined {
  for (const f of Array.isArray(fotos) ? fotos : [fotos]) {
    const id = exemplos.get(f);
    if (id && ROTEIROS[id]) return id;
  }
}

const ROTEIRO_PADRAO = ROTEIROS["joao-pedro"];
const NQ = ROTEIRO_PADRAO.questoes.length;

/* --------------------------- ritmo (ms) --------------------------- */
/** Faixa de leitura passando pela folha antes da primeira marcação. */
const LEITURA_DA_PAGINA = 2600;
/** Da questão lida (marca-texto) até a conferência (✓ ou círculo + bilhete). */
const CONFERIR = 1600;
/** Uma questão inteira, do marca-texto até a próxima começar (dá tempo de escrever as observações). */
const POR_QUESTAO = 5600;
/** Tempo total até a nota aparecer. */
export const DURACAO_MOCADA = LEITURA_DA_PAGINA + NQ * POR_QUESTAO + 600;

const PREFIXO = "demo-";
export const ehMocada = (id: string) => id.startsWith(PREFIXO);
const partes = (id: string) => id.slice(PREFIXO.length).split("-");
const inicioDo = (id: string) => Number(partes(id)[0]) || Date.now();
const alunoDo = (id: string) => partes(id).slice(2).join("-");

/** Começa a correção pronta da prova desse aluno agora. */
export function novaCorrecaoMocada(alunoId: string): CorrecaoProva {
  return correcaoMocada(`${PREFIXO}${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${alunoId}`);
}

/** A correção como está neste instante do roteiro. */
export function correcaoMocada(id: string, agora = Date.now()): CorrecaoProva {
  const alunoId = ROTEIROS[alunoDo(id)] ? alunoDo(id) : "joao-pedro";
  const roteiro = ROTEIROS[alunoId];
  const ROTEIRO = roteiro.questoes;
  const imagem = imagemDaProva(alunoId);
  const t = Math.max(0, agora - inicioDo(id));
  const lidas = ROTEIRO.filter((_, k) => t >= LEITURA_DA_PAGINA + k * POR_QUESTAO);
  const conferidas = ROTEIRO.filter((_, k) => t >= LEITURA_DA_PAGINA + k * POR_QUESTAO + CONFERIR);
  const pronta = t >= DURACAO_MOCADA;
  const certas = conferidas.filter((q) => !q.erro).length;
  const caixa = (n: number, i: number) => caixaDaLinha(alunoId, n, i);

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
    aluno: roteiro.nome,
    imagem,
    paginas: [imagem],
    leitura: {
      aluno: roteiro.nome,
      modelo: "demo",
      questoes: lidas.map((q) => ({
        n: q.n,
        pagina: 0,
        enunciado: q.enunciado,
        linhas: q.linhas.map((texto, i) => ({ i, texto, caixa: caixa(q.n, i), confianca: 0.97 })),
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
      caixaTrecho: q.erro ? caixaDoTrecho(caixa(q.n, q.erro.linha), q.linhas[q.erro.linha], q.erro.trecho) : undefined,
      anotacoes: q.notas.map((nota) => ({
        texto: nota.texto,
        em: posicaoNota(alunoId, q, nota.linha),
        sublinha: nota.sublinha ? caixa(q.n, nota.linha) : undefined,
      })),
      escreveu: q.erro?.escreveu ?? null,
      certo: q.erro?.certo ?? null,
      tipo: q.erro?.tipo ?? null,
      bilhete: q.erro?.bilhete ?? null,
      explicacao: q.erro?.explicacao ?? "",
      degrau: q.erro?.degrau ?? null,
      confianca: 0.95,
    })),
    degrau: conferidas.some((q) => q.erro) ? roteiro.degrau : null,
    resumo: pronta ? roteiro.resumo : "",
    roteiro: [],
    estado: pronta ? "pronta" : "corrigindo",
    andamento,
    notaTexto: pronta ? `${(certas * 2).toFixed(1).replace(".", ",")}` : undefined,
    comentarioFinal: pronta ? { texto: roteiro.comentario, em: [0.09, 0.905] } : undefined,
  };
}
