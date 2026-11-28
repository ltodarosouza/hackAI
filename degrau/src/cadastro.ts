/** Turmas, alunos, avaliações e provas guardados no armazém. */
import { apagar, lerJson, listarJson, salvarJson } from "./armazem.ts";
import { AlunoCadastro, Avaliacao, CorrecaoProva, TurmaCadastro, type QuestaoAvaliacao } from "./schemas.ts";
import type { z } from "zod";

const agora = () => new Date().toISOString();

/** "João Pedro" → "joao-pedro" */
export const slug = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Mesmo id que o front usa (lib/conta.tsx): "2º B" → "2b" */
export const idTurma = (nome: string) => slug(nome).replace(/-/g, "");
export const idAluno = (turmaId: string, nome: string) => `${turmaId}--${slug(nome)}`;

const chave = {
  turma: (id: string) => `cadastro/turmas/${id}.json`,
  aluno: (id: string) => `cadastro/alunos/${id}.json`,
  avaliacao: (id: string) => `cadastro/avaliacoes/${id}.json`,
  prova: (id: string) => `resultados/${id}.json`,
};

const idSeguro = (id: string) => /^[a-z0-9-]+$/i.test(id);

// --------------------------------------------------------------------------- turmas
export const listarTurmas = () => listarJson("cadastro/turmas", TurmaCadastro);
export const lerTurma = (id: string) => (idSeguro(id) ? lerJson(chave.turma(id), TurmaCadastro) : Promise.resolve(null));

/** Cria a turma; se já existir com o mesmo id, devolve a existente. */
export async function criarTurma(nome: string): Promise<{ turma: TurmaCadastro; criada: boolean }> {
  const id = idTurma(nome);
  if (!id) throw new ErroCadastro("Dê um nome para a turma.");
  const existente = await lerTurma(id);
  if (existente) return { turma: existente, criada: false };
  const turma = TurmaCadastro.parse({ id, nome: nome.trim(), criadaEm: agora() });
  await salvarJson(chave.turma(id), turma);
  return { turma, criada: true };
}

// --------------------------------------------------------------------------- alunos
export const listarAlunos = async (turmaId?: string) => {
  const todos = await listarJson("cadastro/alunos", AlunoCadastro);
  return turmaId ? todos.filter((a) => a.turmaId === turmaId) : todos;
};
export const lerAluno = (id: string) => (idSeguro(id) ? lerJson(chave.aluno(id), AlunoCadastro) : Promise.resolve(null));

/** Acha o aluno pelo nome dentro da turma, ou cria. */
export async function garantirAluno(turmaId: string, nome: string): Promise<AlunoCadastro> {
  const limpo = nome.trim().replace(/\s+/g, " ");
  if (!slug(limpo)) throw new ErroCadastro("Nome de aluno inválido.");
  const id = idAluno(turmaId, limpo);
  const existente = await lerAluno(id);
  if (existente) return existente;
  const aluno = AlunoCadastro.parse({ id, turmaId, nome: limpo, criadoEm: agora() });
  await salvarJson(chave.aluno(id), aluno);
  return aluno;
}

// --------------------------------------------------------------------------- avaliações
export const listarAvaliacoes = async (turmaId?: string) => {
  const todas = await listarJson("cadastro/avaliacoes", Avaliacao);
  return (turmaId ? todas.filter((a) => a.turmaId === turmaId) : todas).sort((a, b) => b.data.localeCompare(a.data) || b.criadaEm.localeCompare(a.criadaEm));
};
export const lerAvaliacao = (id: string) => (idSeguro(id) ? lerJson(chave.avaliacao(id), Avaliacao) : Promise.resolve(null));

export async function criarAvaliacao(turmaId: string, dados: { titulo: string; data?: string; questoes?: z.input<typeof QuestaoAvaliacao>[] }) {
  if (!dados.titulo?.trim()) throw new ErroCadastro("Dê um título para a avaliação.");
  const criadaEm = agora();
  const avaliacao = Avaliacao.parse({
    id: `${turmaId}--${slug(dados.titulo).slice(0, 40)}-${Date.now().toString(36)}`,
    turmaId,
    titulo: dados.titulo.trim(),
    data: dados.data ?? criadaEm.slice(0, 10),
    questoes: dados.questoes ?? [],
    criadaEm,
  });
  await salvarJson(chave.avaliacao(avaliacao.id), avaliacao);
  return avaliacao;
}

// --------------------------------------------------------------------------- provas
export const listarProvas = () => listarJson("resultados", CorrecaoProva);
export const lerProva = (id: string) => (idSeguro(id) ? lerJson(chave.prova(id), CorrecaoProva) : Promise.resolve(null));
export const salvarProva = (p: CorrecaoProva) => salvarJson(chave.prova(p.id), CorrecaoProva.parse(p));
export const apagarProva = async (id: string) => {
  const prova = await lerProva(id);
  await apagar(chave.prova(id));
  const fotos = prova?.paginas?.map((p) => p.arquivo) ?? [`${id}.jpg`];
  await Promise.all(fotos.map((f) => apagar(`resultados/${f}`)));
};

/**
 * Liga a prova a uma avaliação/turma/aluno.
 * - `alunoId` tem prioridade; senão usa `nome`; senão o nome que o modelo leu na folha.
 * - Sem nome nenhum, a prova fica sem aluno (aparece em `semAluno` no mapa).
 */
export async function vincularProva(
  prova: CorrecaoProva,
  alvo: { turmaId?: string; avaliacaoId?: string; alunoId?: string; nome?: string },
): Promise<CorrecaoProva> {
  let turmaId = alvo.turmaId ?? prova.turmaId;
  let avaliacaoId = alvo.avaliacaoId ?? prova.avaliacaoId;

  if (alvo.avaliacaoId) {
    const av = await lerAvaliacao(alvo.avaliacaoId);
    if (!av) throw new ErroCadastro("Avaliação não encontrada.", 404);
    if (alvo.turmaId && alvo.turmaId !== av.turmaId) throw new ErroCadastro("A avaliação não é desta turma.");
    turmaId = av.turmaId;
    avaliacaoId = av.id;
  } else if (alvo.turmaId && alvo.turmaId !== prova.turmaId) {
    avaliacaoId = undefined; // trocou de turma sem dizer a avaliação
  }
  if (turmaId && !(await lerTurma(turmaId))) throw new ErroCadastro("Turma não encontrada.", 404);

  let aluno: AlunoCadastro | null = null;
  if (alvo.alunoId) {
    aluno = await lerAluno(alvo.alunoId);
    if (!aluno) throw new ErroCadastro("Aluno não encontrado.", 404);
    if (turmaId && aluno.turmaId !== turmaId) throw new ErroCadastro("O aluno não é desta turma.");
    turmaId = aluno.turmaId;
  } else if (turmaId) {
    const mantem = !alvo.nome?.trim() && prova.alunoId && prova.turmaId === turmaId;
    if (mantem) aluno = await lerAluno(prova.alunoId!);
    else {
      // Mudou de turma: leva o aluno junto pelo nome. Prova nova: usa o nome lido na folha.
      const nome = alvo.nome?.trim() || (prova.alunoId ? prova.aluno : prova.leitura.aluno?.trim());
      if (nome) aluno = await garantirAluno(turmaId, nome);
    }
  }

  const atualizada: CorrecaoProva = {
    ...prova,
    turmaId,
    avaliacaoId,
    alunoId: aluno?.id,
    aluno: aluno?.nome ?? alvo.nome?.trim() ?? prova.aluno,
    criadaEm: prova.criadaEm ?? agora(),
  };
  await salvarProva(atualizada);
  return atualizada;
}

export class ErroCadastro extends Error {
  constructor(mensagem: string, readonly status: 400 | 404 = 400) {
    super(mensagem);
  }
}
