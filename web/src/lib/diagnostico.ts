/* ==================================================================
   DIAGNÓSTICO DA TURMA — onde a turma travou (só para o professor)

   Junta a correção de todos os alunos por habilidade: quantos travaram
   ali, em quais questões, o que escreveram e por qual caminho do mapa o
   erro chegou lá. O agente do backend lê esses padrões e explica de onde
   vem cada problema; enquanto ele escreve (ou se falhar) vale o
   diagnóstico de exemplo, montado só com as contagens.
   ================================================================== */

import { SKILL, serieLabel, type Serie, type Skill, type Student } from "./data";
import type { DiagnosticoTurma, PadraoTurma, PedidoDiagnostico, PedidoPlano } from "./api";

type Prova = { titulo: string; turma: string; questoes: { n: number; enunciado: string; skill: string }[] };

const unicos = (xs: (string | undefined)[], max: number) =>
  [...new Set(xs.filter((x): x is string => !!x && x.trim().length > 0))].slice(0, max);

const qs = (ns: number[]) => ns.map((n) => `Q${n}`).join(", ").replace(/, (Q\d+)$/, " e $1");

/**
 * O que vai para o agente: a turma inteira agrupada por habilidade, com
 * contagens e trechos escritos na prova. Nenhum nome de aluno sai daqui.
 * null = ainda não há erro nenhum para diagnosticar.
 */
export function pedidoDoDiagnostico(
  students: Student[],
  prova: Prova,
  totalAlunos: number,
  porId: Record<string, Skill> = SKILL,
): PedidoDiagnostico | null {
  if (!students.length) return null;

  const conteudoDe = Object.fromEntries(prova.questoes.map((q) => [q.n, q.skill]));
  const conteudosDaProva = new Set(prova.questoes.map((q) => q.skill));
  const erradas = students.flatMap((s) => s.respostas.filter((r) => r.status === "errada").map((r) => ({ s, r })));
  erradas.forEach(({ r }) => r.questaoSkill && conteudosDaProva.add(r.questaoSkill));

  const habilidades = [...new Set(erradas.map(({ r }) => r.skill).filter((g): g is string => !!g && !!porId[g]))];

  const lacunas = habilidades
    .map((g) => {
      const k = porId[g];
      const aqui = erradas.filter(({ r }) => r.skill === g);
      // caminho mais comum do conteúdo cobrado até a habilidade
      const caminhos: Record<string, number> = {};
      aqui.forEach(({ r }) => {
        const c = (r.path ?? []).filter((id) => porId[id]).map((id) => porId[id].nome);
        if (c.length) caminhos[JSON.stringify(c)] = (caminhos[JSON.stringify(c)] ?? 0) + 1;
      });
      const caminho = Object.entries(caminhos).sort((a, b) => b[1] - a[1])[0]?.[0];
      return {
        skill: g,
        nome: k.nome,
        bncc: k.bncc,
        serie: k.serie,
        atual: conteudosDaProva.has(g),
        alunos: students.filter((s) => s.raiz === g).length,
        tocaram: new Set(aqui.map(({ s }) => s.id)).size,
        questoes: [...new Set(aqui.map(({ r }) => r.q))].sort((a, b) => a - b),
        caminho: caminho ? (JSON.parse(caminho) as string[]) : [k.nome],
        erros: unicos(aqui.map(({ r }) => r.citacao), 6),
        concepcoes: unicos(aqui.map(({ r }) => r.misconception), 4),
      };
    })
    .sort((a, b) => b.alunos - a.alunos || b.tocaram - a.tocaram)
    .slice(0, 10);
  if (!lacunas.length) return null;

  const numeros = [...new Set(students.flatMap((s) => s.respostas.map((r) => r.q)))].sort((a, b) => a - b);
  const questoes = numeros.slice(0, 20).map((n) => {
    const respostas = students.flatMap((s) => s.respostas.filter((r) => r.q === n));
    const conteudo = conteudoDe[n] ?? respostas.find((r) => r.questaoSkill)?.questaoSkill ?? undefined;
    return {
      n,
      enunciado: prova.questoes.find((q) => q.n === n)?.enunciado ?? respostas.find((r) => r.enunciado)?.enunciado ?? "",
      conteudo: conteudo ? porId[conteudo]?.nome ?? conteudo : "",
      acertos: respostas.filter((r) => r.status === "certa").length,
      erros: respostas.filter((r) => r.status === "errada").length,
      brancos: respostas.filter((r) => r.status === "branco").length,
    };
  });

  return {
    turma: prova.turma,
    prova: prova.titulo,
    totalAlunos,
    corrigidos: students.length,
    perfis: {
      lacuna: students.filter((s) => s.tipo === "lacuna").length,
      lapso: students.filter((s) => s.tipo === "lapso").length,
      domina: students.filter((s) => s.tipo === "domina").length,
    },
    questoes,
    lacunas,
  };
}

/** Diagnóstico sem o agente: as mesmas contagens, com frases montadas à mão. */
export function diagnosticoExemplo(pedido: PedidoDiagnostico): DiagnosticoTurma {
  const padroes: PadraoTurma[] = pedido.lacunas.slice(0, 4).map((l) => {
    const serie = l.serie as Serie;
    const conteudos = l.caminho.filter((n) => n !== l.nome);
    return {
      ...l,
      titulo: l.nome,
      oQueErram: l.concepcoes[0] ? `${l.concepcoes[0]}.` : `Erram as contas de ${l.nome.toLowerCase()}.`,
      deOndeVem: l.atual
        ? "É dificuldade no próprio conteúdo da prova, não um conteúdo antigo."
        : `Vem de ${l.nome.toLowerCase()}, conteúdo do ${serieLabel(serie)}` +
          (conteudos.length ? `, que aparece dentro de ${conteudos[0].toLowerCase()}.` : "."),
      impacto: `Aparece em ${qs(l.questoes)}.`,
      evidencias: l.erros.slice(0, 3),
    };
  });
  const top = pedido.lacunas[0];
  const bem = pedido.perfis.domina;
  return {
    manchete: `${top.alunos || top.tocaram} de ${pedido.corrigidos} alunos travaram em ${top.nome.toLowerCase()}`,
    resumo:
      `${pedido.perfis.lacuna} de ${pedido.corrigidos} alunos erraram por causa de uma mesma habilidade` +
      (pedido.lacunas.length > 1 ? `; as mais comuns são ${pedido.lacunas.slice(0, 2).map((l) => l.nome.toLowerCase()).join(" e ")}.` : ".") +
      (bem ? ` ${bem} ${bem === 1 ? "aluno acertou" : "alunos acertaram"} tudo.` : ""),
    prioridade: `Comece por ${top.nome.toLowerCase()}: aparece em ${qs(top.questoes)}.`,
    padroes,
  };
}

/**
 * O que o plano de aulas recebe do diagnóstico: só a origem de cada erro que
 * o plano retoma. O que erram e os trechos da prova já vão nas retomadas,
 * e um pedido menor deixa o modelo do plano mais rápido.
 */
export function diagnosticoParaPlano(d: DiagnosticoTurma, plano: PedidoPlano): NonNullable<PedidoPlano["diagnostico"]> {
  const noPlano = new Set(plano.aulas.flatMap((a) => [...a.retomadas.map((r) => r.skill), ...(a.dificuldadeAtual ? [a.aula] : [])]));
  return {
    resumo: "",
    padroes: d.padroes
      .filter((p) => noPlano.has(p.skill))
      .map((p) => ({ skill: p.skill, oQueErram: "", deOndeVem: p.deOndeVem })),
  };
}
