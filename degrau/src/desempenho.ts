/**
 * Desempenho a partir das provas corrigidas (código puro, sem IA, sem armazenamento).
 * É isto que alimenta o mapa da turma no front.
 */
import { DEGRAUS, maisBaixo, type DegrauId } from "./escada.ts";
import { diagnosticoDa } from "./etapas/roteiro.ts";
import { montarTurma } from "./etapas/turma.ts";
import type { AlunoCadastro, Avaliacao, CorrecaoProva, TurmaCadastro } from "./schemas.ts";

export type ResultadoQuestao = "certa" | "errada" | "branco";

export interface QuestaoAluno {
  n: number;
  enunciado: string;
  resultado: ResultadoQuestao;
  degrau: DegrauId | null;
  tipo: string | null;
  erroLinha: number | null;
  escreveu: string | null;
  certo: string | null;
  bilhete: string | null;
}

export interface DesempenhoProva {
  provaId: string;
  alunoId: string | null;
  nome: string;
  avaliacaoId: string | null;
  /** 0 a 10, uma casa decimal */
  nota: number;
  acertos: number;
  erros: number;
  brancos: number;
  total: number;
  /** Degrau mais baixo em que travou (null = pode avançar) */
  degrau: DegrauId | null;
  /** lacuna = travou num degrau; lapso = errou sem degrau apontado; domina = acertou tudo */
  tipo: "lacuna" | "lapso" | "domina";
  resumo: string;
  imagem: string;
  questoes: QuestaoAluno[];
}

export function desempenhoProva(p: CorrecaoProva): DesempenhoProva {
  const questoes: QuestaoAluno[] = p.leitura.questoes.map((q, i) => {
    const d = diagnosticoDa(q, p.diagnosticos) ?? p.diagnosticos[i];
    const branco = q.linhas.every((l) => !l.texto.trim());
    const resultado: ResultadoQuestao = branco ? "branco" : d?.resultado === "errada" ? "errada" : "certa";
    const errada = resultado === "errada";
    return {
      n: q.n,
      enunciado: q.enunciado,
      resultado,
      degrau: errada ? (d?.degrau ?? null) : null,
      tipo: errada ? (d?.tipo ?? null) : null,
      erroLinha: errada ? (d?.erroLinha ?? null) : null,
      escreveu: errada ? (d?.escreveu ?? null) : null,
      certo: errada ? (d?.certo ?? null) : null,
      bilhete: errada ? (d?.bilhete ?? null) : null,
    };
  });
  const acertos = questoes.filter((q) => q.resultado === "certa").length;
  const erros = questoes.filter((q) => q.resultado === "errada").length;
  const total = questoes.length;
  const degrau = p.degrau ?? maisBaixo(questoes.map((q) => q.degrau));
  return {
    provaId: p.id,
    alunoId: p.alunoId ?? null,
    nome: p.aluno,
    avaliacaoId: p.avaliacaoId ?? null,
    nota: total ? Math.round((acertos / total) * 100) / 10 : 0,
    acertos,
    erros,
    brancos: total - acertos - erros,
    total,
    degrau,
    tipo: degrau ? "lacuna" : erros + (total - acertos - erros) > 0 ? "lapso" : "domina",
    resumo: p.resumo,
    imagem: p.imagem.arquivo,
    questoes,
  };
}

const quando = (p: CorrecaoProva) => p.criadaEm ?? p.id;

/** Se o mesmo aluno tiver mais de uma prova na mesma avaliação, vale a mais recente. */
export function maisRecentePorAluno(provas: CorrecaoProva[]): CorrecaoProva[] {
  const porChave = new Map<string, CorrecaoProva>();
  for (const p of provas) {
    const chave = p.alunoId ?? `prova:${p.id}`;
    const atual = porChave.get(chave);
    if (!atual || quando(p) > quando(atual)) porChave.set(chave, p);
  }
  return [...porChave.values()];
}

const media = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
const porNome = <T extends { nome: string }>(a: T, b: T) => a.nome.localeCompare(b.nome, "pt-BR");

export interface MapaAvaliacao {
  avaliacao: Avaliacao;
  turma: TurmaCadastro;
  totais: {
    alunosNaTurma: number;
    provasCorrigidas: number;
    semAluno: number;
    mediaNota: number | null;
    /** degrau → quantidade; "avancar" = não travou */
    contagem: Record<string, number>;
  };
  destaque: string;
  /** Desempenho de cada aluno, em ordem alfabética */
  alunos: DesempenhoProva[];
  /** Alunos da turma que ainda não têm prova nesta avaliação */
  pendentes: { id: string; nome: string }[];
  /** Provas corrigidas que ainda não foram atribuídas a um aluno */
  semAluno: DesempenhoProva[];
  questoes: {
    n: number;
    enunciado: string;
    degrauCobrado: DegrauId | null;
    acertos: number;
    erros: number;
    brancos: number;
    /** 0 a 1 */
    taxaAcerto: number | null;
    /** Degraus apontados nos erros desta questão */
    degraus: Partial<Record<DegrauId, number>>;
  }[];
  /** A escada inteira, de baixo para cima, com quem travou em cada degrau */
  degraus: {
    id: DegrauId;
    titulo: string;
    ano: string;
    bncc: string | null;
    /** Alunos cujo degrau final (o mais baixo) é este */
    alunos: { id: string | null; nome: string }[];
    /** Alunos que erraram ao menos uma questão neste degrau (mesmo que o final seja outro) */
    tocaram: number;
    questoes: number[];
  }[];
  grupos: { degrau: DegrauId | "avancar"; alunos: { id: string | null; nome: string }[] }[];
}

export function mapaAvaliacao(turma: TurmaCadastro, avaliacao: Avaliacao, alunosTurma: AlunoCadastro[], provasDaAvaliacao: CorrecaoProva[]): MapaAvaliacao {
  const provas = maisRecentePorAluno(provasDaAvaliacao);
  const todos = provas.map(desempenhoProva);
  const atribuidos = todos.filter((d) => d.alunoId).sort(porNome);
  const semAluno = todos.filter((d) => !d.alunoId);
  const comProva = new Set(atribuidos.map((d) => d.alunoId));

  const nums = [...new Set([...avaliacao.questoes.map((q) => q.n), ...todos.flatMap((d) => d.questoes.map((q) => q.n))])].sort((a, b) => a - b);
  const questoes = nums.map((n) => {
    const cadastro = avaliacao.questoes.find((q) => q.n === n);
    const respostas = todos.flatMap((d) => d.questoes.filter((q) => q.n === n));
    const acertos = respostas.filter((q) => q.resultado === "certa").length;
    const erros = respostas.filter((q) => q.resultado === "errada").length;
    const degraus: Partial<Record<DegrauId, number>> = {};
    for (const q of respostas) if (q.degrau) degraus[q.degrau] = (degraus[q.degrau] ?? 0) + 1;
    return {
      n,
      enunciado: cadastro?.enunciado ?? respostas.find((q) => q.enunciado)?.enunciado ?? "",
      degrauCobrado: cadastro?.degrau ?? null,
      acertos,
      erros,
      brancos: respostas.length - acertos - erros,
      taxaAcerto: respostas.length ? Math.round((acertos / respostas.length) * 100) / 100 : null,
      degraus,
    };
  });

  const ref = (d: DesempenhoProva) => ({ id: d.alunoId, nome: d.nome });
  const degraus = DEGRAUS.map((g) => ({
    id: g.id,
    titulo: g.titulo,
    ano: g.ano,
    bncc: g.bncc ?? null,
    alunos: todos.filter((d) => d.degrau === g.id).map(ref).sort(porNome),
    tocaram: todos.filter((d) => d.questoes.some((q) => q.degrau === g.id)).length,
    questoes: questoes.filter((q) => q.degraus[g.id]).map((q) => q.n),
  }));

  // Reaproveita a etapa 2c para contagem, grupos e destaque.
  const turmaLegada = montarTurma(turma.nome, provas);
  const nomePorProva = new Map(todos.map((d) => [d.provaId, ref(d)]));
  const grupos = turmaLegada.grupos.map((g) => ({
    degrau: g.degrau,
    alunos: turmaLegada.alunos
      .filter((a) => (g.degrau === "avancar" ? !a.degrau : a.degrau === g.degrau))
      .map((a) => nomePorProva.get(a.id)!),
  }));

  return {
    avaliacao,
    turma,
    totais: {
      alunosNaTurma: alunosTurma.length,
      provasCorrigidas: todos.length,
      semAluno: semAluno.length,
      mediaNota: media(todos.map((d) => d.nota)),
      contagem: turmaLegada.contagem,
    },
    destaque: turmaLegada.destaque,
    alunos: atribuidos,
    pendentes: alunosTurma.filter((a) => !comProva.has(a.id)).map((a) => ({ id: a.id, nome: a.nome })).sort(porNome),
    semAluno,
    questoes,
    degraus,
    grupos,
  };
}

export interface HistoricoAluno {
  aluno: AlunoCadastro;
  /** Degrau da avaliação mais recente */
  degrauAtual: DegrauId | null;
  mediaNota: number | null;
  /** Quantas vezes errou em cada degrau, somando todas as avaliações */
  errosPorDegrau: Partial<Record<DegrauId, number>>;
  avaliacoes: { avaliacao: Pick<Avaliacao, "id" | "titulo" | "data"> | null; desempenho: DesempenhoProva }[];
}

export function historicoAluno(aluno: AlunoCadastro, provasDoAluno: CorrecaoProva[], avaliacoes: Avaliacao[]): HistoricoAluno {
  const porAvaliacao = new Map<string, CorrecaoProva[]>();
  for (const p of provasDoAluno) {
    const k = p.avaliacaoId ?? `prova:${p.id}`;
    porAvaliacao.set(k, [...(porAvaliacao.get(k) ?? []), p]);
  }
  const itens = [...porAvaliacao.values()]
    .map((ps) => maisRecentePorAluno(ps)[0])
    .map((p) => {
      const av = avaliacoes.find((a) => a.id === p.avaliacaoId);
      return { p, avaliacao: av ? { id: av.id, titulo: av.titulo, data: av.data } : null, desempenho: desempenhoProva(p) };
    })
    .sort((a, b) => (a.avaliacao?.data ?? quando(a.p)).localeCompare(b.avaliacao?.data ?? quando(b.p)) || quando(a.p).localeCompare(quando(b.p)));

  const errosPorDegrau: Partial<Record<DegrauId, number>> = {};
  for (const { desempenho } of itens) for (const q of desempenho.questoes) if (q.degrau) errosPorDegrau[q.degrau] = (errosPorDegrau[q.degrau] ?? 0) + 1;

  return {
    aluno,
    degrauAtual: itens.at(-1)?.desempenho.degrau ?? null,
    mediaNota: media(itens.map((i) => i.desempenho.nota)),
    errosPorDegrau,
    avaliacoes: itens.map(({ avaliacao, desempenho }) => ({ avaliacao, desempenho })),
  };
}

export interface DesempenhoTurma {
  turma: TurmaCadastro;
  avaliacoes: { id: string; titulo: string; data: string; provasCorrigidas: number; mediaNota: number | null; destaque: string; contagem: Record<string, number> }[];
  alunos: { id: string; nome: string; degrauAtual: DegrauId | null; mediaNota: number | null; avaliacoesFeitas: number; errosPorDegrau: Partial<Record<DegrauId, number>> }[];
  /** Na última avaliação de cada aluno, quantos estão em cada degrau */
  contagemAtual: Record<string, number>;
}

export function desempenhoTurma(turma: TurmaCadastro, alunos: AlunoCadastro[], avaliacoes: Avaliacao[], provas: CorrecaoProva[]): DesempenhoTurma {
  const avs = [...avaliacoes].sort((a, b) => a.data.localeCompare(b.data) || a.criadaEm.localeCompare(b.criadaEm));
  const resumoAvs = avs.map((av) => {
    const m = mapaAvaliacao(turma, av, alunos, provas.filter((p) => p.avaliacaoId === av.id));
    return { id: av.id, titulo: av.titulo, data: av.data, provasCorrigidas: m.totais.provasCorrigidas, mediaNota: m.totais.mediaNota, destaque: m.destaque, contagem: m.totais.contagem };
  });
  const resumoAlunos = alunos
    .map((a) => {
      const h = historicoAluno(a, provas.filter((p) => p.alunoId === a.id), avaliacoes);
      return { id: a.id, nome: a.nome, degrauAtual: h.degrauAtual, mediaNota: h.mediaNota, avaliacoesFeitas: h.avaliacoes.length, errosPorDegrau: h.errosPorDegrau };
    })
    .sort(porNome);
  const contagemAtual: Record<string, number> = {};
  for (const a of resumoAlunos) {
    if (!a.avaliacoesFeitas) continue;
    const k = a.degrauAtual ?? "avancar";
    contagemAtual[k] = (contagemAtual[k] ?? 0) + 1;
  }
  return { turma, avaliacoes: resumoAvs, alunos: resumoAlunos, contagemAtual };
}
