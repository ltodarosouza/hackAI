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
  pagina: z.number().int().min(0).optional().describe("Página da prova (0 = primeira foto). Ausente = 0"),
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
  pagina: z.number().int().min(0).optional(),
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
  pagina: z.number().int().min(0).optional(),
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
  imagem: Imagem.describe("Primeira página (o mesmo que paginas[0])"),
  paginas: z.array(Imagem).optional().describe("Todas as fotos da prova, na ordem. Ausente = só `imagem`"),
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
  estado: z.enum(["corrigindo", "pronta", "erro"]).optional().describe("Ausente = pronta (provas antigas)"),
  andamento: z.string().optional().describe('O que o agente está fazendo agora, ex.: "Lendo a página 2"'),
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
/** Conta do professor: quem entrou pelo Supabase Auth e as turmas que ele acompanha. */
export const ContaProfessor = z.object({
  email: z.string(),
  nome: z.string(),
  turmas: z.array(z.object({ id: z.string(), nome: z.string() })).max(200),
});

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

// ---------------------------------------------------------------------------
// Plano de aulas (só para o professor)
// O front manda a cascata já ordenada pelo mapa de pré-requisitos; o modelo
// só escreve o conteúdo de cada aula. Nada de nomes de alunos: só contagens
// e trechos do que foi escrito na prova.
// ---------------------------------------------------------------------------
const texto = z.string().trim().min(1);

export const RetomadaPedida = z.object({
  skill: z.string(),
  nome: texto,
  bncc: z.string(),
  serie: z.string(),
  alunos: z.number().int().min(0),
  primeiraVez: z.boolean().describe("false = reforço de uma lacuna já retomada antes"),
  erros: z.array(z.string()).max(5).default([]).describe('Trechos escritos pelos alunos, ex.: "−2·(−3) = −6"'),
  concepcao: z.string().nullable().default(null).describe('Ex.: "Acha que (−)·(−) = (−)"'),
});

export const AulaPedida = z.object({
  aula: z.string(),
  ordem: z.number().int().min(1),
  nome: texto,
  bncc: z.string(),
  serie: z.string(),
  questoes: z.array(z.object({ n: z.number().int(), enunciado: z.string() })),
  retomadas: z.array(RetomadaPedida),
  desbloqueia: z.array(z.string()).describe("Nomes das habilidades que ficam liberadas depois desta aula"),
  dificuldadeAtual: z
    .object({ alunos: z.number().int().min(0), erros: z.array(z.string()).max(5).default([]) })
    .nullable()
    .default(null),
});

/** O que o diagnóstico da turma já descobriu, para o plano usar (resumo, sem nomes). */
export const DiagnosticoNoPlano = z.object({
  resumo: z.string().default(""),
  padroes: z
    .array(z.object({ skill: z.string(), oQueErram: z.string(), deOndeVem: z.string() }))
    .max(6)
    .default([]),
});

export const PedidoPlano = z.object({
  turma: z.string(),
  prova: z.string(),
  totalAlunos: z.number().int().min(0),
  corrigidos: z.number().int().min(0),
  minutosPorAula: z.number().int().min(20).max(120).default(50),
  aulas: z.array(AulaPedida).min(1).max(8),
  diagnostico: DiagnosticoNoPlano.nullable().default(null),
});

export const MomentoAula = z.object({
  nome: texto,
  minutos: z.number().int().min(1).max(120),
  descricao: texto,
  retomada: z.string().optional().describe("Habilidade retomada neste momento, se houver"),
});

/** mesmo formato de ConteudoAula em web/src/lib/plano.ts */
export const ConteudoAula = z.object({
  aula: z.string(),
  titulo: texto,
  porQue: texto,
  objetivo: texto,
  momentos: z.array(MomentoAula).min(2).max(6),
  errosEsperados: z.array(z.object({ skill: z.string(), erro: texto })).max(4),
  checagem: z.array(texto).min(1).max(4),
  preparo: z.array(texto).max(4),
});

export const RespostaPlano = z.object({
  aulas: z.record(z.string(), ConteudoAula),
  fonte: z.literal("agente"),
  modelo: z.string(),
});

// ---------------------------------------------------------------------------
// Diagnóstico da turma (só para o professor)
// O front manda as contagens e trechos da correção, agrupados por habilidade;
// o modelo lê os padrões e explica de onde vem cada problema. Sem nomes.
// ---------------------------------------------------------------------------
export const LacunaPedida = z.object({
  skill: z.string(),
  nome: texto,
  bncc: z.string(),
  serie: z.string(),
  atual: z.boolean().describe("true = conteúdo da própria prova; false = conteúdo de anos anteriores"),
  alunos: z.number().int().min(0).describe("Alunos cuja habilidade-raiz do erro é esta"),
  tocaram: z.number().int().min(0).describe("Alunos que erraram alguma questão por causa dela"),
  questoes: z.array(z.number().int()).default([]),
  caminho: z.array(z.string()).default([]).describe("Do conteúdo cobrado até esta habilidade, em nomes"),
  erros: z.array(z.string()).max(6).default([]).describe("Trechos escritos pelos alunos"),
  concepcoes: z.array(z.string()).max(4).default([]),
});

export const PedidoDiagnostico = z.object({
  turma: z.string(),
  prova: z.string(),
  totalAlunos: z.number().int().min(0),
  corrigidos: z.number().int().min(1),
  perfis: z.object({
    lacuna: z.number().int().min(0).describe("Travaram numa habilidade"),
    lapso: z.number().int().min(0).describe("Erraram, mas sem uma habilidade que se repete"),
    domina: z.number().int().min(0).describe("Acertaram tudo"),
  }),
  questoes: z
    .array(
      z.object({
        n: z.number().int(),
        enunciado: z.string(),
        conteudo: z.string(),
        acertos: z.number().int().min(0),
        erros: z.number().int().min(0),
        brancos: z.number().int().min(0),
      }),
    )
    .max(20),
  lacunas: z.array(LacunaPedida).min(1).max(10),
});

/** Um padrão de erro da turma: números vêm do pedido, os textos do modelo. */
export const PadraoTurma = z.object({
  skill: z.string(),
  nome: texto,
  bncc: z.string(),
  serie: z.string(),
  atual: z.boolean(),
  alunos: z.number().int().min(0),
  tocaram: z.number().int().min(0),
  questoes: z.array(z.number().int()),
  titulo: texto,
  oQueErram: texto,
  deOndeVem: texto,
  impacto: texto,
  evidencias: z.array(z.string()).max(3),
});

/** mesmo formato de DiagnosticoTurma em web/src/lib/diagnostico.ts */
export const DiagnosticoTurma = z.object({
  manchete: texto,
  resumo: texto,
  prioridade: texto,
  padroes: z.array(PadraoTurma).min(1).max(5),
});

export const RespostaDiagnostico = z.object({
  diagnostico: DiagnosticoTurma,
  fonte: z.literal("agente"),
  modelo: z.string(),
});

export type PedidoDiagnostico = z.infer<typeof PedidoDiagnostico>;
export type PadraoTurma = z.infer<typeof PadraoTurma>;
export type DiagnosticoTurma = z.infer<typeof DiagnosticoTurma>;
export type RespostaDiagnostico = z.infer<typeof RespostaDiagnostico>;
export type PedidoPlano = z.infer<typeof PedidoPlano>;
export type ConteudoAula = z.infer<typeof ConteudoAula>;
export type RespostaPlano = z.infer<typeof RespostaPlano>;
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
