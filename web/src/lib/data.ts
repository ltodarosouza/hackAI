/* ==================================================================
   DADOS MOCKADOS — tudo aqui é fixo para a demo visual.
   Quando o backend existir, substitua estas constantes pelas
   respostas da API mantendo os mesmos tipos.
   ================================================================== */

export type Serie = "6º" | "7º" | "8º" | "9º" | "EM";

export type Skill = {
  id: string;
  nome: string;
  bncc: string;
  serie: Serie;
  /** posição fixa no palco do mapa (coordenadas 0–1000 × 0–640) */
  x: number;
  y: number;
  prereqs: string[];
};

export const SERIES: Serie[] = ["EM", "9º", "8º", "7º", "6º"];
export const SERIE_Y: Record<Serie, number> = { EM: 70, "9º": 195, "8º": 320, "7º": 445, "6º": 570 };

const s = (
  id: string,
  nome: string,
  bncc: string,
  serie: Serie,
  x: number,
  prereqs: string[] = [],
): Skill => ({ id, nome, bncc, serie, x, y: SERIE_Y[serie], prereqs });

export const SKILLS: Skill[] = [
  s("eq2", "Equação do 2º grau", "EM13MAT302", "EM", 360, ["bhaskara", "fatoracao"]),
  s("quadratica", "Função quadrática", "EM13MAT402", "EM", 680, ["eq2", "potencia_real", "expr_alg"]),

  s("bhaskara", "Fórmula de Bhaskara", "EF09MA09", "9º", 230, ["raiz_q", "expr_alg"]),
  s("fatoracao", "Fatoração", "EF09MA09", "9º", 500, ["distributiva", "expr_alg"]),
  s("potencia_real", "Potências e raízes", "EF09MA03", "9º", 790, ["raiz_q", "potencias"]),

  s("expr_alg", "Expressões algébricas", "EF08MA06", "8º", 200, ["int_mult", "int_soma"]),
  s("distributiva", "Propriedade distributiva", "EF08MA06", "8º", 440, ["int_mult"]),
  s("raiz_q", "Raiz quadrada", "EF08MA02", "8º", 690, ["potencias"]),

  s("int_mult", "Multiplicação de inteiros", "EF07MA04", "7º", 270, ["nat_ops"]),
  s("int_soma", "Adição de inteiros", "EF07MA03", "7º", 500, ["nat_ops"]),
  s("eq1", "Equação do 1º grau", "EF07MA18", "7º", 750, ["int_soma", "fracoes"]),

  s("nat_ops", "Operações com naturais", "EF06MA03", "6º", 330, []),
  s("fracoes", "Frações", "EF06MA07", "6º", 590, ["nat_ops"]),
  s("potencias", "Potenciação", "EF06MA11", "6º", 820, ["nat_ops"]),
];

export const SKILL = Object.fromEntries(SKILLS.map((k) => [k.id, k])) as Record<string, Skill>;

export const EDGES: { from: string; to: string }[] = SKILLS.flatMap((k) =>
  k.prereqs.map((p) => ({ from: k.id, to: p })),
);

/* ---------------------------- Prova ---------------------------- */

export type Question = {
  n: number;
  enunciado: string;
  skill: string; // conteúdo cobrado
};

export const PROVA = {
  id: "prova-3",
  titulo: "Prova 3 — Equações e funções",
  turma: "2º B",
  escola: "E.E. Prof. Maria Cândida",
  data: "26 nov 2026",
  questoes: [
    { n: 1, enunciado: "Resolva: 3x − 7 = −2x + 8", skill: "eq1" },
    { n: 2, enunciado: "Simplifique: −2(x − 3) + 4x", skill: "distributiva" },
    { n: 3, enunciado: "Resolva: x² + 5x − 6 = 0", skill: "eq2" },
    { n: 4, enunciado: "Encontre o vértice de f(x) = x² − 4x + 3", skill: "quadratica" },
    { n: 5, enunciado: "Resolva: x/2 + 1/3 = 5/6", skill: "eq1" },
  ] as Question[],
};

/* --------------------- Modelos de resolução --------------------- */

type Work = { linhas: string[]; erroLinha?: number };

/** resolução certa e variantes de erro (por misconception) para cada questão */
const WORK: Record<number, Record<string, Work>> = {
  1: {
    certo: { linhas: ["3x + 2x = 8 + 7", "5x = 15", "x = 3"] },
    int_soma: { linhas: ["3x + 2x = 8 − 7", "5x = 1", "x = 1/5"], erroLinha: 0 },
  },
  2: {
    certo: { linhas: ["−2x + 6 + 4x", "= 2x + 6"] },
    int_mult: { linhas: ["−2x − 6 + 4x", "= 2x − 6"], erroLinha: 0 },
  },
  3: {
    certo: { linhas: ["Δ = 25 − 4·1·(−6)", "Δ = 25 + 24 = 49", "x = (−5 ± 7) / 2", "x' = 1    x'' = −6"] },
    int_mult: {
      linhas: ["Δ = 25 − 4·1·(−6)", "Δ = 25 − 24 = 1", "x = (−5 ± 1) / 2", "x' = −2    x'' = −3"],
      erroLinha: 1,
    },
    eq2: { linhas: ["x² + 5x = 6", "x(x + 5) = 6", "x = 6  ou  x + 5 = 6", "x = 6  ou  x = 1"], erroLinha: 2 },
  },
  4: {
    certo: { linhas: ["xv = −(−4) / 2·1 = 2", "yv = 4 − 8 + 3 = −1", "V = (2, −1)"] },
    int_mult: { linhas: ["xv = −(−4) / 2 = −2", "yv = 4 + 8 + 3 = 15", "V = (−2, 15)"], erroLinha: 0 },
  },
  5: {
    certo: { linhas: ["mmc = 6", "3x + 2 = 5", "3x = 3  →  x = 1"] },
    fracoes: { linhas: ["(x + 1) / (2 + 3) = 5/6", "(x + 1) / 5 = 5/6", "x = 19/6"], erroLinha: 0 },
  },
};

/** caminho do conteúdo cobrado até a raiz, para cada (questão, raiz) */
const PATHS: Record<string, string[]> = {
  "1:int_soma": ["eq1", "int_soma"],
  "2:int_mult": ["distributiva", "int_mult"],
  "3:int_mult": ["eq2", "bhaskara", "expr_alg", "int_mult"],
  "3:eq2": ["eq2"],
  "4:int_mult": ["quadratica", "expr_alg", "int_mult"],
  "5:fracoes": ["eq1", "fracoes"],
};

const MISCONCEPTION: Record<string, { id: string; desc: string; citacao: Record<number, string> }> = {
  int_mult: {
    id: "sinal_menos_menos",
    desc: "Acha que (−)·(−) = (−)",
    citacao: { 2: "−2·(−3) = −6", 3: "−4·1·(−6) = −24", 4: "−(−4) = −4" },
  },
  int_soma: { id: "troca_sinal", desc: "Troca o sinal ao mudar de membro", citacao: { 1: "−7 → −7 no outro lado" } },
  fracoes: { id: "soma_direta", desc: "Soma numeradores e denominadores", citacao: { 5: "x/2 + 1/3 = (x+1)/5" } },
  eq2: { id: "produto_nao_nulo", desc: "Aplica o produto nulo com lado ≠ 0", citacao: { 3: "x(x+5) = 6 ⇒ x = 6" } },
};

/** em quais questões a resolução esperada USA cada habilidade (para lapso × lacuna) */
const USOS: Record<string, number[]> = {
  int_mult: [2, 3, 4],
  int_soma: [1, 3, 4, 5],
  fracoes: [5],
  eq2: [3],
};

/* --------------------------- Alunos --------------------------- */

export type Answer = {
  q: number;
  status: "certa" | "errada" | "branco";
  linhas: string[];
  erroLinha?: number;
  skill?: string; // habilidade onde falhou
  path?: string[]; // do conteúdo até a raiz
  misconception?: string;
  citacao?: string;
  enunciado?: string; // prova real: enunciado lido da foto
  questaoSkill?: string | null; // prova real: conteúdo cobrado (null = desconhecido)
};

export type Student = {
  id: string;
  nome: string;
  iniciais: string;
  cor: string;
  nota: number;
  respostas: Answer[];
  raiz: string | null; // null = domina
  tipo: "lacuna" | "lapso" | "domina";
  evidencia?: { erros: number; usos: number };
};

const AVATAR_CORES = ["#E9D8FD", "#FDE2C8", "#CDEBDD", "#D6E4FF", "#FBD5DC", "#FFF1B8", "#D3F0F5", "#E8E0D2"];

/** [nome, mapa questão→erro ('certo' | raiz | 'branco')] */
const ROSTER: [string, Record<number, string>][] = [
  ["Ana Beatriz", {}],
  ["Bruno Henrique", { 2: "int_mult", 3: "int_mult", 4: "int_mult" }],
  ["Carla Souza", { 2: "int_mult", 3: "int_mult", 4: "int_mult", 5: "fracoes" }],
  ["Davi Lucas", { 3: "eq2" }],
  ["Eduarda Lima", { 2: "int_mult", 3: "int_mult" }],
  ["Felipe Rocha", { 2: "int_mult", 3: "int_mult", 4: "int_mult", 1: "int_soma" }],
  ["Gabriela Melo", { 3: "eq2", 4: "branco" }],
  ["Heitor Alves", { 3: "int_mult", 4: "int_mult" }],
  ["Isabela Nunes", { 5: "fracoes" }],
  ["João Pedro", { 2: "int_mult", 3: "int_mult", 4: "int_mult" }],
  ["Kauã Ferreira", { 2: "int_mult", 3: "int_mult", 4: "int_mult" }],
  ["Larissa Costa", { 5: "fracoes", 4: "branco" }],
  ["Mateus Ribeiro", { 2: "int_mult", 4: "int_mult" }],
  ["Nicole Araújo", { 5: "fracoes" }],
  ["Otávio Martins", { 2: "int_mult", 3: "int_mult", 4: "int_mult" }],
  ["Pietra Gomes", { 1: "int_soma" }],
];

/** aluno cuja prova é fotografada AO VIVO na demo */
export const LIVE_STUDENT_ID = "joao-pedro";

const slug = (n: string) =>
  n
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "-");

export const STUDENTS: Student[] = ROSTER.map(([nome, erros], i) => {
  const respostas: Answer[] = PROVA.questoes.map(({ n }) => {
    const e = erros[n];
    if (!e) return { q: n, status: "certa", linhas: WORK[n].certo.linhas };
    if (e === "branco") return { q: n, status: "branco", linhas: [] };
    const w = WORK[n][e];
    const path = PATHS[`${n}:${e}`];
    return {
      q: n,
      status: "errada",
      linhas: w.linhas,
      erroLinha: w.erroLinha,
      skill: e,
      path,
      misconception: MISCONCEPTION[e].desc,
      citacao: MISCONCEPTION[e].citacao[n],
    };
  });

  // raiz = habilidade que mais aparece nas falhas
  const cont: Record<string, number> = {};
  respostas.forEach((r) => r.skill && (cont[r.skill] = (cont[r.skill] ?? 0) + 1));
  const raiz = Object.entries(cont).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  let tipo: Student["tipo"] = "domina";
  let evidencia: Student["evidencia"];
  if (raiz) {
    const usos = USOS[raiz].length;
    const errosRaiz = cont[raiz];
    evidencia = { erros: errosRaiz, usos };
    tipo = errosRaiz / usos >= 0.5 ? "lacuna" : "lapso";
  }

  const certas = respostas.filter((r) => r.status === "certa").length;
  const partes = nome.split(" ");

  return {
    id: slug(nome),
    nome,
    iniciais: (partes[0][0] + (partes[1]?.[0] ?? "")).toUpperCase(),
    cor: AVATAR_CORES[i % AVATAR_CORES.length],
    nota: Math.round((certas / 5) * 100) / 10,
    respostas,
    raiz: tipo === "lapso" ? null : raiz,
    tipo,
    evidencia,
  };
});

export const STUDENT = Object.fromEntries(STUDENTS.map((a) => [a.id, a])) as Record<string, Student>;

/* --------------------- Alunos conhecidos da turma --------------------- */
/* Não há lista de chamada: a turma é formada pelos alunos que já
   apareceram em alguma prova fotografada (esta ou anteriores). */

export type RosterEntry = { id: string; nome: string; iniciais: string; cor: string };

/** alunos que fizeram provas anteriores mas NÃO entregaram esta */
const AUSENTES = ["Rafael Dias"];

/** todos os alunos que a turma já conhece, em ordem alfabética */
export const TURMA_ROSTER: RosterEntry[] = [...ROSTER.map(([n]) => n), ...AUSENTES].map((nome, i) => {
  const partes = nome.split(" ");
  return {
    id: slug(nome),
    nome,
    iniciais: (partes[0][0] + (partes[1]?.[0] ?? "")).toUpperCase(),
    cor: AVATAR_CORES[i % AVATAR_CORES.length],
  };
});

/* --------------------------- Grupos --------------------------- */

export type Group = {
  id: string;
  raiz: string | null;
  titulo: string;
  subtitulo: string;
  tom: "pen" | "amber" | "brand" | "sage";
  atividade: { titulo: string; objetivo: string; passos: string[] };
  checagem: string[];
};

export const GROUPS: Group[] = [
  {
    id: "g-int-mult",
    raiz: "int_mult",
    titulo: "Regra de sinais",
    subtitulo: "Acha que (−)·(−) = (−)",
    tom: "pen",
    atividade: {
      titulo: "Descobrindo o padrão dos sinais",
      objetivo: "Construir a regra de sinais pela sequência, não pela decoreba.",
      passos: [
        "Complete a sequência: (−3)·3, (−3)·2, (−3)·1, (−3)·0, (−3)·(−1)…",
        "Explique em uma frase o que acontece com o resultado a cada passo.",
        "Reta numérica: multiplicar por −1 é 'virar de lado'. Represente 4 casos.",
        "Volte à sua Q3 e refaça o cálculo do Δ.",
      ],
    },
    checagem: ["(−4)·(−5) = ?", "Simplifique: −3(2 − x)", "Calcule Δ de x² − 2x − 8"],
  },
  {
    id: "g-fracoes",
    raiz: "fracoes",
    titulo: "Soma de frações",
    subtitulo: "Soma numeradores e denominadores",
    tom: "amber",
    atividade: {
      titulo: "Frações que se encaixam",
      objetivo: "Entender por que precisamos de denominadores iguais para somar.",
      passos: [
        "Com barras de fração, represente 1/2 e 1/3 lado a lado.",
        "Encontre uma divisão em que as duas barras 'se encaixam' (sextos).",
        "Some 1/2 + 1/3 usando a nova divisão.",
        "Refaça a Q5 usando o mmc.",
      ],
    },
    checagem: ["1/2 + 1/3 = ?", "2/5 + 1/4 = ?", "Resolva: x/3 + 1/2 = 7/6"],
  },
  {
    id: "g-eq2",
    raiz: "eq2",
    titulo: "Equação do 2º grau",
    subtitulo: "Aplica o produto nulo com lado ≠ 0",
    tom: "brand",
    atividade: {
      titulo: "Quando A·B = 0 (e quando não)",
      objetivo: "Conteúdo atual: diferenciar A·B = 0 de A·B = 6.",
      passos: [
        "Liste 3 pares de números cujo produto é 0. Depois, 3 cujo produto é 6.",
        "O que os pares do produto 0 têm em comum?",
        "Reescreva x² + 5x − 6 = 0 antes de fatorar.",
      ],
    },
    checagem: ["Resolva: x(x − 2) = 0", "Resolva: x² + x − 6 = 0", "x(x + 1) = 2 ⇒ x = 2? Explique."],
  },
  {
    id: "g-domina",
    raiz: null,
    titulo: "Domina os pré-requisitos",
    subtitulo: "Erros pontuais (lapsos) ou nenhum erro",
    tom: "sage",
    atividade: {
      titulo: "Desafio: parábolas no mundo real",
      objetivo: "Aprofundar: modelar uma trajetória com função quadrática.",
      passos: [
        "Uma bola é lançada: h(t) = −5t² + 20t. Qual a altura máxima?",
        "Em que instante ela toca o chão?",
        "Crie uma trajetória parecida e calcule a altura máxima dela.",
      ],
    },
    checagem: ["Vértice de f(x) = −x² + 6x", "Raízes de 2x² − 8 = 0"],
  },
];

export const groupOf = (st: Student) => GROUPS.find((g) => g.raiz === st.raiz) ?? GROUPS[GROUPS.length - 1];

/* --------------------------- Turmas --------------------------- */

export const TURMAS = [
  { id: "2b", nome: "2º B", alunos: 16, turno: "Manhã", ultima: PROVA.titulo, ativa: true },
  { id: "2a", nome: "2º A", alunos: 31, turno: "Manhã", ultima: "Prova 2 — Funções afins", ativa: false },
  { id: "1c", nome: "1º C", alunos: 28, turno: "Tarde", ultima: "Prova 3 — Conjuntos", ativa: false },
];

/** progresso da prova atual (mock): total de alunos da turma, fotos batidas e provas corrigidas e revisadas */
export const PROGRESSO = { alunos: 16, capturadas: 15, revisadas: 6 };

export type Pendente = {
  id: string;
  turma: string;
  titulo: string;
  data: string;
  alunos: number;
  capturadas: number;
  revisadas: number;
};

/** correções ainda não terminadas (mock), da mais recente para a mais antiga; só a primeira tem dados reais na demo */
export const PENDENTES: Pendente[] = [
  { id: PROVA.id, turma: PROVA.turma, titulo: "Prova 3", data: "26 nov", ...PROGRESSO },
  { id: "prova-3-2a", turma: "2º A", titulo: "Prova 3", data: "25 nov", alunos: 31, capturadas: 30, revisadas: 25 },
  { id: "prova-4-1c", turma: "1º C", titulo: "Prova 4", data: "22 nov", alunos: 28, capturadas: 20, revisadas: 3 },
  { id: "diag-3a", turma: "3º A", titulo: "Diagnóstica", data: "20 nov", alunos: 29, capturadas: 10, revisadas: 0 },
];

export type Avaliacao = {
  id: string;
  titulo: string;
  turma: string;
  data: string;
  /** destino do atalho; só a prova atual existe na demo */
  href?: string;
};

/** avaliações já concluídas (mock) */
export const ANTERIORES: Avaliacao[] = [
  { id: "prova-2b", titulo: "Prova 2 — Funções afins", turma: "2º B", data: "29 out 2026", href: "/avaliacao/prova-2b/mapa" },
  { id: "prova-2a", titulo: "Prova 2 — Funções afins", turma: "2º A", data: "28 out 2026" },
  { id: "prova-1c", titulo: "Prova 3 — Conjuntos", turma: "1º C", data: "21 out 2026" },
  { id: "diag-2b", titulo: "Diagnóstica — Frações", turma: "2º B", data: "12 ago 2026", href: "/avaliacao/diag-2b/mapa" },
];

/* ------------------- Provas concluídas da 2º B (mock) ------------------- */
/* Cada prova tem o seu próprio resultado: o diagnóstico e o plano da turma
   são sempre de UMA prova. Só a Prova 3 passa pela captura e correção ao vivo;
   estas já chegam corrigidas. */

export type ProvaDados = { id: string; titulo: string; turma: string; data: string; questoes: Question[] };
export type ProvaConcluida = { prova: ProvaDados; alunos: Student[] };

type ErroMock = { skill: string; path: string[]; citacao: string };

function montarProvaConcluida(
  prova: ProvaDados,
  descricoes: Record<string, string>,
  roster: [string, Record<number, ErroMock | "branco">][],
): ProvaConcluida {
  // em quais questões cada habilidade aparece como causa de erro (para lacuna × lapso)
  const usos: Record<string, Set<number>> = {};
  roster.forEach(([, erros]) =>
    Object.entries(erros).forEach(([q, e]) => e !== "branco" && (usos[e.skill] ??= new Set()).add(Number(q))),
  );

  const alunos = roster.map(([nome, erros], i): Student => {
    const respostas: Answer[] = prova.questoes.map(({ n, enunciado }) => {
      const e = erros[n];
      if (!e) return { q: n, status: "certa", linhas: [], enunciado };
      if (e === "branco") return { q: n, status: "branco", linhas: [], enunciado };
      return { q: n, status: "errada", linhas: [], enunciado, skill: e.skill, path: e.path, misconception: descricoes[e.skill], citacao: e.citacao };
    });
    const cont: Record<string, number> = {};
    respostas.forEach((r) => r.skill && (cont[r.skill] = (cont[r.skill] ?? 0) + 1));
    const raiz = Object.entries(cont).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    let tipo: Student["tipo"] = "domina";
    let evidencia: Student["evidencia"];
    if (raiz) {
      evidencia = { erros: cont[raiz], usos: usos[raiz].size };
      tipo = cont[raiz] / usos[raiz].size >= 0.5 ? "lacuna" : "lapso";
    }
    const partes = nome.split(" ");
    return {
      id: slug(nome),
      nome,
      iniciais: (partes[0][0] + (partes[1]?.[0] ?? "")).toUpperCase(),
      cor: AVATAR_CORES[i % AVATAR_CORES.length],
      nota: Math.round((respostas.filter((r) => r.status === "certa").length / respostas.length) * 100) / 10,
      respostas,
      raiz: tipo === "lapso" ? null : raiz,
      tipo,
      evidencia,
    };
  });
  return { prova, alunos };
}

const soma = (path: string[], citacao: string): ErroMock => ({ skill: "int_soma", path, citacao });
const mult = (path: string[], citacao: string): ErroMock => ({ skill: "int_mult", path, citacao });
const frac = (path: string[], citacao: string): ErroMock => ({ skill: "fracoes", path, citacao });
const nat = (path: string[], citacao: string): ErroMock => ({ skill: "nat_ops", path, citacao });

const P2 = {
  q1: soma(["expr_alg", "int_soma"], "f(−2) = −4 − 3 = −1"),
  q2: soma(["eq1", "int_soma"], "−3x + 6 = 0 ⇒ −3x = 6"),
  q3: mult(["distributiva", "int_mult"], "−2·(−4) = −8"),
  q4: frac(["eq1", "fracoes"], "x/3 − 1/2 = (x − 1)/1"),
};

const D = {
  q1f: frac(["fracoes"], "1/2 + 1/3 = 2/5"),
  q1n: nat(["fracoes", "nat_ops"], "mmc(2, 3) = 5"),
  q2f: frac(["fracoes"], "3/4 < 2/3, porque 4 > 3"),
  q3n: nat(["fracoes", "nat_ops"], "20 ÷ 4 = 4"),
  q4f: frac(["fracoes"], "2/5 + 1/4 = 3/9"),
};

export const PROVAS_CONCLUIDAS: Record<string, ProvaConcluida> = {
  "prova-2b": montarProvaConcluida(
    {
      id: "prova-2b",
      titulo: "Prova 2 — Funções afins",
      turma: "2º B",
      data: "29 out 2026",
      questoes: [
        { n: 1, enunciado: "Dada f(x) = 2x − 3, calcule f(−2)", skill: "expr_alg" },
        { n: 2, enunciado: "Encontre o zero de f(x) = −3x + 6", skill: "eq1" },
        { n: 3, enunciado: "Simplifique f(x) = −2(x − 4) + x", skill: "distributiva" },
        { n: 4, enunciado: "Resolva f(x) = 0 para f(x) = x/3 − 1/2", skill: "eq1" },
      ],
    },
    {
      int_soma: "Erra soma e subtração com negativos",
      int_mult: "Acha que (−)·(−) = (−)",
      fracoes: "Soma numeradores e denominadores",
    },
    [
      ["Ana Beatriz", {}],
      ["Bruno Henrique", { 1: P2.q1, 2: P2.q2 }],
      ["Carla Souza", { 1: P2.q1, 2: P2.q2, 4: P2.q4 }],
      ["Davi Lucas", { 3: P2.q3 }],
      ["Eduarda Lima", { 1: P2.q1, 2: P2.q2 }],
      ["Felipe Rocha", { 1: P2.q1, 2: P2.q2, 3: P2.q3 }],
      ["Gabriela Melo", { 4: P2.q4 }],
      ["Heitor Alves", { 1: P2.q1 }],
      ["Isabela Nunes", { 4: P2.q4 }],
      ["João Pedro", { 1: P2.q1, 2: P2.q2 }],
      ["Kauã Ferreira", { 2: P2.q2 }],
      ["Larissa Costa", { 4: P2.q4, 3: "branco" }],
      ["Mateus Ribeiro", {}],
      ["Nicole Araújo", { 4: P2.q4 }],
      ["Otávio Martins", { 1: P2.q1, 2: P2.q2 }],
      ["Pietra Gomes", { 3: P2.q3 }],
    ],
  ),
  "diag-2b": montarProvaConcluida(
    {
      id: "diag-2b",
      titulo: "Diagnóstica — Frações",
      turma: "2º B",
      data: "12 ago 2026",
      questoes: [
        { n: 1, enunciado: "Calcule 1/2 + 1/3", skill: "fracoes" },
        { n: 2, enunciado: "Qual é maior: 2/3 ou 3/4?", skill: "fracoes" },
        { n: 3, enunciado: "Quanto é 3/4 de 20?", skill: "fracoes" },
        { n: 4, enunciado: "Calcule 2/5 + 1/4", skill: "fracoes" },
      ],
    },
    {
      fracoes: "Soma numeradores e denominadores",
      nat_ops: "Erra múltiplos e divisões com números naturais",
    },
    [
      ["Ana Beatriz", {}],
      ["Bruno Henrique", { 1: D.q1f, 4: D.q4f }],
      ["Carla Souza", { 1: D.q1f, 2: D.q2f, 4: D.q4f }],
      ["Davi Lucas", { 1: D.q1n, 3: D.q3n }],
      ["Eduarda Lima", { 4: D.q4f }],
      ["Felipe Rocha", { 1: D.q1f, 4: D.q4f }],
      ["Gabriela Melo", {}],
      ["Heitor Alves", { 3: D.q3n }],
      ["Isabela Nunes", { 1: D.q1f, 2: D.q2f, 4: D.q4f }],
      ["João Pedro", { 1: D.q1n, 3: D.q3n }],
      ["Kauã Ferreira", { 4: D.q4f }],
      ["Larissa Costa", { 1: D.q1f, 4: D.q4f }],
      ["Mateus Ribeiro", { 2: D.q2f }],
      ["Nicole Araújo", { 1: D.q1f, 2: D.q2f }],
      ["Otávio Martins", { 3: D.q3n }],
      ["Pietra Gomes", {}],
    ],
  ),
};

/* --------------------------- Helpers --------------------------- */

export const serieLabel = (sr: Serie) => (sr === "EM" ? "Ensino Médio" : `${sr} ano`);

/** a turma está no 2º ano do EM: há quantos anos cada série foi estudada */
const ANO_ATUAL_EM = 2;
const ANOS_ANTES_DO_EM: Record<Serie, number> = { EM: 0, "9º": 1, "8º": 2, "7º": 3, "6º": 4 };
export const anosAtras = (sr: Serie) => (sr === "EM" ? 0 : ANOS_ANTES_DO_EM[sr] + ANO_ATUAL_EM - 1);
export const haQuanto = (sr: Serie) => {
  const n = anosAtras(sr);
  return n === 0 ? "conteúdo atual" : `há ${n} ${n === 1 ? "ano" : "anos"}`;
};
export const isAntigo = (skillId: string) => SKILL[skillId].serie !== "EM";

export function heatOf(students: Student[]) {
  const raiz: Record<string, number> = {};
  const passa: Record<string, number> = {};
  for (const st of students) {
    if (st.raiz) raiz[st.raiz] = (raiz[st.raiz] ?? 0) + 1;
    const toque = new Set<string>();
    st.respostas.forEach((r) => r.path?.forEach((p) => toque.add(p)));
    toque.forEach((p) => (passa[p] = (passa[p] ?? 0) + 1));
  }
  return { raiz, passa };
}

/** caminho dominante do aluno: a falha mais profunda que termina na raiz */
export function mainPath(st: Student): string[] {
  const paths = st.respostas.filter((r) => r.path && r.skill === st.raiz).map((r) => r.path!);
  return paths.sort((a, b) => b.length - a.length)[0] ?? [];
}

export function allPathEdges(st: Student) {
  const set = new Set<string>();
  st.respostas.forEach((r) => {
    const p = r.path ?? [];
    for (let i = 0; i < p.length - 1; i++) set.add(`${p[i]}>${p[i + 1]}`);
  });
  return set;
}

export const HEAT_COLORS = ["#efebe2", "#f6dfb4", "#f3b98b", "#ec8466", "#d9412f"];

export function heatColor(ratio: number) {
  if (ratio <= 0) return HEAT_COLORS[0];
  const idx = Math.min(4, Math.max(1, Math.ceil(ratio * 4)));
  return HEAT_COLORS[idx];
}
