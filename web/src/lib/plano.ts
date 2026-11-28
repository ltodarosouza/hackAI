/* ==================================================================
   PLANO DE AULAS — cascata de retomadas (só para o professor)

   Ideia: o aluno erra o conteúdo atual por causa de uma lacuna antiga
   (ex.: erra o Δ porque acha que (−)·(−) = (−)). O plano NÃO para a
   matéria para dar "aula de 7º ano": ele diz em qual aula do conteúdo
   atual retomar cada lacuna, e o que isso destrava a seguir.

   - A ORDEM vem do mapa de pré-requisitos (SKILLS.prereqs), conferido
     contra o ano de cada habilidade na BNCC (validarMapa).
   - O CONTEÚDO de cada aula (por quê, roteiro, checagem) vem do agente
     ou do plano de exemplo; o agente não decide a ordem.
   ================================================================== */

import { SKILL, SKILLS, type Serie, type Skill, type Student } from "./data";
import type { PedidoPlano } from "./api";

/* ----------------------------- Tipos ----------------------------- */

/** estado de uma habilidade no mapa, num ponto da cascata */
export type EstadoHabilidade =
  | "lacuna" // raiz de erro da turma, ainda não retomada
  | "retomada" // lacuna já trabalhada numa aula anterior
  | "bloqueada" // depende de uma lacuna ainda não retomada
  | "livre"; // nenhuma lacuna pendente abaixo dela

/** uma lacuna trabalhada dentro de uma aula do conteúdo atual */
export type Retomada = {
  skill: string;
  /** ids dos alunos que mostraram essa lacuna */
  alunos: string[];
  /** true na primeira aula em que ela aparece; false = reforço */
  primeiraVez: boolean;
};

/** uma parada do marcador: uma aula do conteúdo atual */
export type PassoCascata = {
  ordem: number;
  /** habilidade do conteúdo atual que a aula trabalha */
  aula: string;
  /** questões da prova sobre esse conteúdo */
  questoes: number[];
  retomadas: Retomada[];
  /** habilidades que saem de "bloqueada" depois desta aula */
  desbloqueia: string[];
  /** alunos cuja lacuna foi retomada pela primeira vez nesta aula */
  alunosLiberados: string[];
  /** estado do mapa depois desta aula */
  estados: Record<string, EstadoHabilidade>;
};

export type Cascata = {
  /** estado do mapa antes da primeira aula */
  inicial: Record<string, EstadoHabilidade>;
  passos: PassoCascata[];
  /** alunos com dificuldade no próprio conteúdo atual (não é lacuna antiga) */
  dificuldadeAtual: { skill: string; alunos: string[] }[];
};

/* ---- conteúdo de cada aula: escrito pelo agente ou à mão (mesmo formato) ---- */

export type MomentoAula = {
  nome: string;
  minutos: number;
  descricao: string;
  /** habilidade retomada neste momento, se houver */
  retomada?: string;
};

export type ConteudoAula = {
  aula: string;
  titulo: string;
  /** por que esta aula vem nesta posição */
  porQue: string;
  objetivo: string;
  momentos: MomentoAula[];
  /** erros que o professor deve esperar, por habilidade */
  errosEsperados: { skill: string; erro: string }[];
  /** perguntas para o professor fazer no quadro ou oralmente */
  checagem: string[];
  /** o que o professor prepara (nada é entregue ao aluno) */
  preparo: string[];
};

export type PlanoAulas = {
  cascata: Cascata;
  aulas: Record<string, ConteudoAula>;
  fonte: "exemplo" | "agente";
};

/* ------------------------- Mapa de pré-requisitos ------------------------- */

const ORDEM_SERIE: Record<Serie, number> = { "6º": 0, "7º": 1, "8º": 2, "9º": 3, EM: 4 };

type PorId = Record<string, Skill>;

/** todas as habilidades das quais `id` depende, direta ou indiretamente */
export function ancestrais(id: string, porId: PorId = SKILL): Set<string> {
  const out = new Set<string>();
  const pilha = [...(porId[id]?.prereqs ?? [])];
  while (pilha.length) {
    const p = pilha.pop()!;
    if (out.has(p) || !porId[p]) continue;
    out.add(p);
    pilha.push(...porId[p].prereqs);
  }
  return out;
}

export type ProblemaMapa = { habilidade: string; prereq: string; motivo: string };

/**
 * Confere o mapa contra a BNCC: todo pré-requisito precisa existir, ser do
 * mesmo ano ou de um ano anterior, e o mapa não pode ter ciclos.
 * Lista vazia = mapa coerente com a ordem de ensino da BNCC.
 */
export function validarMapa(skills: Skill[] = SKILLS): ProblemaMapa[] {
  const porId: PorId = Object.fromEntries(skills.map((k) => [k.id, k]));
  const problemas: ProblemaMapa[] = [];
  for (const k of skills) {
    for (const p of k.prereqs) {
      const pre = porId[p];
      if (!pre) {
        problemas.push({ habilidade: k.id, prereq: p, motivo: "pré-requisito não existe no mapa" });
      } else if (ORDEM_SERIE[pre.serie] > ORDEM_SERIE[k.serie]) {
        problemas.push({
          habilidade: k.id,
          prereq: p,
          motivo: `${pre.nome} (${pre.serie}) é ensinado depois de ${k.nome} (${k.serie}) na BNCC`,
        });
      }
    }
    if (ancestrais(k.id, porId).has(k.id)) {
      problemas.push({ habilidade: k.id, prereq: k.id, motivo: "ciclo de pré-requisitos" });
    }
  }
  return problemas;
}

const porSerieEPosicao = (porId: PorId) => (a: string, b: string) =>
  ORDEM_SERIE[porId[a].serie] - ORDEM_SERIE[porId[b].serie] || porId[a].x - porId[b].x;

/** ordena habilidades para que cada uma venha depois das que ela depende */
export function ordenarPorPrereqs(ids: string[], porId: PorId = SKILL): string[] {
  const restantes = new Set(ids.filter((id) => porId[id]));
  const ordem: string[] = [];
  while (restantes.size) {
    const prontos = [...restantes]
      .filter((id) => ![...ancestrais(id, porId)].some((a) => restantes.has(a)))
      .sort(porSerieEPosicao(porId));
    // ciclo (validarMapa acusa): segue pela série para não travar
    const proximo = prontos[0] ?? [...restantes].sort(porSerieEPosicao(porId))[0];
    ordem.push(proximo);
    restantes.delete(proximo);
  }
  return ordem;
}

/** aulas do plano = conteúdos cobrados na prova, em ordem de dependência */
export function aulasDaProva(questoes: { n: number; skill: string }[], porId: PorId = SKILL): string[] {
  return ordenarPorPrereqs([...new Set(questoes.map((q) => q.skill))], porId);
}

/* ------------------------------ Cascata ------------------------------ */

/**
 * Monta a cascata: em que aula do conteúdo atual cada lacuna é retomada,
 * o estado do mapa depois de cada aula e o que cada aula destrava.
 *
 * Regras:
 * - Lacuna = habilidade-raiz de algum aluno do tipo "lacuna" que NÃO é um
 *   conteúdo da própria prova (essa vira "dificuldade no conteúdo atual").
 * - Uma lacuna entra na primeira aula em que alunos erraram por causa dela;
 *   sem essa informação, na primeira aula que depende dela no mapa.
 * - Nas aulas seguintes em que o mesmo erro aparece, ela volta como reforço.
 */
export function montarCascata(
  students: Student[],
  questoes: { n: number; skill: string }[],
  skills: Skill[] = SKILLS,
): Cascata {
  const porId: PorId = Object.fromEntries(skills.map((k) => [k.id, k]));
  const aulas = aulasDaProva(questoes, porId);
  const conteudoDaQuestao = Object.fromEntries(questoes.map((q) => [q.n, q.skill]));
  const anc = Object.fromEntries(skills.map((k) => [k.id, ancestrais(k.id, porId)]));

  const donos: Record<string, string[]> = {};
  for (const st of students) {
    if (st.tipo === "lacuna" && st.raiz && porId[st.raiz]) (donos[st.raiz] ??= []).push(st.id);
  }
  const lacunas = Object.keys(donos).filter((g) => !aulas.includes(g));
  const dificuldadeAtual = Object.keys(donos)
    .filter((g) => aulas.includes(g))
    .map((skill) => ({ skill, alunos: donos[skill] }));

  /** alunos que erraram por causa de `g` numa questão da aula `a` */
  const erraramNaAula = (a: string, g: string) =>
    students
      .filter((st) =>
        st.respostas.some(
          (r) => r.status === "errada" && r.skill === g && (r.questaoSkill ?? conteudoDaQuestao[r.q]) === a,
        ),
      )
      .map((st) => st.id);

  const primeiraAula: Record<string, string | undefined> = {};
  for (const g of lacunas) {
    const candidatas = aulas.filter((a) => anc[a]?.has(g));
    primeiraAula[g] = candidatas.find((a) => erraramNaAula(a, g).length > 0) ?? candidatas[0];
  }

  const estadoCom = (pendentes: Set<string>) => {
    const est: Record<string, EstadoHabilidade> = {};
    for (const k of skills) {
      if (lacunas.includes(k.id)) est[k.id] = pendentes.has(k.id) ? "lacuna" : "retomada";
      else if ([...anc[k.id]].some((a) => pendentes.has(a))) est[k.id] = "bloqueada";
      else est[k.id] = "livre";
    }
    return est;
  };

  // lacunas sem nenhuma aula que dependa delas ficam pendentes (não bloqueiam a prova)
  const pendentes = new Set(lacunas);
  const inicial = estadoCom(pendentes);
  let antes = inicial;

  const passos: PassoCascata[] = aulas.map((aula, i) => {
    const retomadas: Retomada[] = [];
    for (const g of lacunas) {
      const aqui = erraramNaAula(aula, g);
      const primeiraVez = primeiraAula[g] === aula;
      if (!primeiraVez && (aqui.length === 0 || pendentes.has(g))) continue;
      retomadas.push({
        skill: g,
        alunos: primeiraVez ? [...new Set([...donos[g], ...aqui])] : aqui,
        primeiraVez,
      });
    }

    const novas = retomadas.filter((r) => r.primeiraVez).map((r) => r.skill);
    novas.forEach((g) => pendentes.delete(g));
    const estados = estadoCom(pendentes);
    const desbloqueia = skills
      .map((k) => k.id)
      .filter((id) => antes[id] === "bloqueada" && estados[id] !== "bloqueada")
      .sort(porSerieEPosicao(porId));
    antes = estados;

    return {
      ordem: i + 1,
      aula,
      questoes: questoes.filter((q) => q.skill === aula).map((q) => q.n),
      retomadas,
      desbloqueia,
      alunosLiberados: [...new Set(novas.flatMap((g) => donos[g]))],
      estados,
    };
  });

  return { inicial, passos, dificuldadeAtual };
}

/* --------------------------- Pedido ao agente --------------------------- */

const unicos = (xs: (string | undefined)[], max: number) =>
  [...new Set(xs.filter((x): x is string => !!x && x.trim().length > 0))].slice(0, max);

/**
 * O que vai para o agente escrever o roteiro: a cascata já ordenada, com
 * contagens e trechos escritos na prova. Nenhum nome de aluno sai daqui.
 */
export function pedidoDoPlano(
  cascata: Cascata,
  students: Student[],
  prova: { titulo: string; turma: string; questoes: { n: number; enunciado: string; skill: string }[] },
  totalAlunos: number,
  porId: Record<string, Skill> = SKILL,
): PedidoPlano {
  const errosDe = (skill: string, alunos?: Set<string>) =>
    students
      .filter((s) => !alunos || alunos.has(s.id))
      .flatMap((s) => s.respostas.filter((r) => r.status === "errada" && r.skill === skill));

  return {
    turma: prova.turma,
    prova: prova.titulo,
    totalAlunos,
    corrigidos: students.length,
    aulas: cascata.passos.map((p) => {
      const k = porId[p.aula];
      const dificuldade = cascata.dificuldadeAtual.find((d) => d.skill === p.aula);
      return {
        aula: p.aula,
        ordem: p.ordem,
        nome: k?.nome ?? p.aula,
        bncc: k?.bncc ?? "",
        serie: k?.serie ?? "",
        questoes: prova.questoes.filter((q) => q.skill === p.aula).map((q) => ({ n: q.n, enunciado: q.enunciado })),
        retomadas: p.retomadas.map((r) => {
          const g = porId[r.skill];
          const respostas = errosDe(r.skill, new Set(r.alunos));
          return {
            skill: r.skill,
            nome: g?.nome ?? r.skill,
            bncc: g?.bncc ?? "",
            serie: g?.serie ?? "",
            alunos: r.alunos.length,
            primeiraVez: r.primeiraVez,
            erros: unicos(respostas.map((x) => x.citacao), 3),
            concepcao: unicos(respostas.map((x) => x.misconception), 1)[0] ?? null,
          };
        }),
        desbloqueia: p.desbloqueia.map((id) => porId[id]?.nome ?? id),
        dificuldadeAtual: dificuldade
          ? {
              alunos: dificuldade.alunos.length,
              erros: unicos(errosDe(p.aula, new Set(dificuldade.alunos)).map((x) => x.citacao), 3),
            }
          : null,
      };
    }),
  };
}
