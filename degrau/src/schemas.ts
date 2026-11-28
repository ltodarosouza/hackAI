/**
 * Contratos de dados entre as etapas e com o front.
 *
 * Regra: coordenadas SEMPRE de 0 a 1, relativas à imagem tratada da etapa 0
 * (a mesma que o front mostra). Caixa = [x0, y0, x1, y1].
 */
import { z } from "zod";
import { DEGRAU_IDS } from "./escada.ts";

const unidade = z.number().min(0).max(1);
export const Caixa = z.tuple([unidade, unidade, unidade, unidade]);
export const DegrauId = z.enum(DEGRAU_IDS);

// ---------------------------------------------------------------------------
// Etapa 0 – imagem tratada
// ---------------------------------------------------------------------------
export const Imagem = z.object({
  arquivo: z.string().describe("Nome da imagem tratada dentro de data/resultados"),
  largura: z.number().int(),
  altura: z.number().int(),
});

// ---------------------------------------------------------------------------
// Etapa 1 – leitura (modelo de visão)
// ---------------------------------------------------------------------------
export const Linha = z.object({
  i: z.number().int().describe("Índice da linha dentro da questão, começando em 0"),
  texto: z.string().describe("Exatamente o que o aluno escreveu, inclusive erros"),
  caixa: Caixa,
  confianca: unidade,
});

export const QuestaoLida = z.object({
  n: z.number().int(),
  enunciado: z.string(),
  linhas: z.array(Linha),
});

export const Leitura = z.object({
  aluno: z.string().nullable(),
  questoes: z.array(QuestaoLida),
  modelo: z.string(),
});

// ---------------------------------------------------------------------------
// Etapa 2a – conferência da conta (código)
// ---------------------------------------------------------------------------
export const Conferencia = z.object({
  n: z.number().int(),
  status: z.enum(["certa", "erro", "indeterminado"]),
  erroLinha: z.number().int().nullable().describe("Primeira linha que não bate com a anterior"),
  motivo: z.string(),
});

// ---------------------------------------------------------------------------
// Etapa 2b – diagnóstico (modelo de raciocínio)
// ---------------------------------------------------------------------------
export const Diagnostico = z.object({
  n: z.number().int(),
  resultado: z.enum(["certa", "errada"]),
  erroLinha: z.number().int().nullable(),
  trecho: z.string().nullable().describe('Parte exata da linha que está errada, ex.: "− 15"'),
  escreveu: z.string().nullable(),
  certo: z.string().nullable(),
  tipo: z.string().nullable().describe("Tipo de erro em linguagem de professor"),
  bilhete: z.string().nullable().describe("Bilhete curto de caneta vermelha (até ~12 palavras)"),
  explicacao: z.string(),
  degrau: DegrauId.nullable(),
  confianca: unidade,
});

// ---------------------------------------------------------------------------
// Etapa 4 – roteiro da reprodução na tela
// ---------------------------------------------------------------------------
export const Passo = z.object({
  t: z.number().describe("Segundos desde o início da reprodução"),
  acao: z.enum(["cursor_ir", "marcar", "pausar", "reler", "circular", "escrever", "certo", "narrar", "nota"]),
  duracao: z.number(),
  questao: z.number().int().optional(),
  linha: z.number().int().optional(),
  para: z.tuple([unidade, unidade]).optional().describe("Ponto (x, y) de 0 a 1, para cursor_ir"),
  caixa: Caixa.optional().describe("Área a marcar/circular, de 0 a 1"),
  texto: z.string().optional(),
  tom: z.enum(["passo", "ok", "erro", "insight"]).optional(),
});

// ---------------------------------------------------------------------------
// Resultado de uma prova (etapas 0 a 4) — é isto que o front consome
// ---------------------------------------------------------------------------
export const CorrecaoProva = z.object({
  id: z.string(),
  aluno: z.string(),
  imagem: Imagem,
  leitura: Leitura,
  conferencias: z.array(Conferencia),
  diagnosticos: z.array(Diagnostico),
  degrau: DegrauId.nullable().describe("Degrau mais baixo em que o aluno travou (null = pode avançar)"),
  resumo: z.string(),
  roteiro: z.array(Passo),
  // Vínculo com o cadastro (opcional: provas antigas e o script corrigir.ts não têm).
  turmaId: z.string().optional(),
  avaliacaoId: z.string().optional(),
  alunoId: z.string().optional().describe("Ausente = prova ainda não atribuída a um aluno"),
  criadaEm: z.string().optional().describe("ISO 8601"),
  pendente: z.string().optional().describe("A foto chegou, mas a correção não rodou (motivo). Fica fora do desempenho."),
});

// ---------------------------------------------------------------------------
// Etapa 2c – turma
// ---------------------------------------------------------------------------
export const AlunoTurma = z.object({ id: z.string(), nome: z.string(), degrau: DegrauId.nullable() });
export const Grupo = z.object({ degrau: z.union([DegrauId, z.literal("avancar")]), alunos: z.array(z.string()) });
export const Turma = z.object({
  nome: z.string(),
  alunos: z.array(AlunoTurma),
  contagem: z.record(z.string(), z.number()).describe('Alunos por degrau; "avancar" = não travou'),
  grupos: z.array(Grupo),
  destaque: z.string().describe('Ex.: "9 de 16 alunos travaram em Números negativos (7º ano)"'),
});

// ---------------------------------------------------------------------------
// Cadastro: turma → alunos e avaliações → provas
// ---------------------------------------------------------------------------
export const TurmaCadastro = z.object({
  id: z.string(),
  nome: z.string(),
  criadaEm: z.string(),
});

/** Não há lista de chamada: o aluno nasce quando a primeira prova dele é atribuída. */
export const AlunoCadastro = z.object({
  id: z.string(),
  turmaId: z.string(),
  nome: z.string(),
  criadoEm: z.string(),
});

export const QuestaoAvaliacao = z.object({
  n: z.number().int(),
  enunciado: z.string().optional(),
  degrau: DegrauId.optional().describe("Conteúdo cobrado pela questão, se o professor informar"),
});

export const Avaliacao = z.object({
  id: z.string(),
  turmaId: z.string(),
  titulo: z.string(),
  data: z.string().describe("AAAA-MM-DD"),
  questoes: z.array(QuestaoAvaliacao).default([]),
  criadaEm: z.string(),
});

export type Caixa = z.infer<typeof Caixa>;
export type Imagem = z.infer<typeof Imagem>;
export type Linha = z.infer<typeof Linha>;
export type QuestaoLida = z.infer<typeof QuestaoLida>;
export type Leitura = z.infer<typeof Leitura>;
export type Conferencia = z.infer<typeof Conferencia>;
export type Diagnostico = z.infer<typeof Diagnostico>;
export type Passo = z.infer<typeof Passo>;
export type CorrecaoProva = z.infer<typeof CorrecaoProva>;
export type Turma = z.infer<typeof Turma>;
export type TurmaCadastro = z.infer<typeof TurmaCadastro>;
export type AlunoCadastro = z.infer<typeof AlunoCadastro>;
export type Avaliacao = z.infer<typeof Avaliacao>;
