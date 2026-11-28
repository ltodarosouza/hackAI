import type { ConteudoAula } from "./plano";

export type DegrauId = "fracoes" | "sinais" | "distrib" | "equacoes" | "funcoes";

export type Caixa = [number, number, number, number];

export type CorrecaoProva = {
  id: string;
  aluno: string;
  imagem: { arquivo: string; largura: number; altura: number };
  leitura: {
    aluno: string | null;
    questoes: {
      n: number;
      enunciado: string;
      linhas: { i: number; texto: string; caixa: Caixa; confianca: number }[];
    }[];
    modelo: string;
  };
  conferencias: {
    n: number;
    status: "certa" | "erro" | "indeterminado";
    erroLinha: number | null;
    motivo: string;
  }[];
  diagnosticos: {
    n: number;
    resultado: "certa" | "errada";
    erroLinha: number | null;
    trecho: string | null;
    escreveu: string | null;
    certo: string | null;
    tipo: string | null;
    bilhete: string | null;
    explicacao: string;
    degrau: DegrauId | null;
    confianca: number;
  }[];
  degrau: DegrauId | null;
  resumo: string;
  roteiro: unknown[];
  /** A foto chegou, mas a correção não rodou (motivo). */
  pendente?: string;
};

/** Reduz fotos grandes antes do envio para caber no limite de requisição. */
export async function reduzirFoto(foto: Blob): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(foto);
    try {
      const escala = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * escala));
      canvas.height = Math.max(1, Math.round(bitmap.height * escala));
      const contexto = canvas.getContext("2d");
      if (!contexto) return foto;
      contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const reduzida = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
      return reduzida ?? foto;
    } finally {
      bitmap.close();
    }
  } catch {
    return foto;
  }
}

/* ------------------------------------------------------------------
   Vínculo com o cadastro do backend: a demo tem uma avaliação fixa
   (PROVA), que precisa existir no backend para as provas entrarem no
   mapa. Criamos a turma (idempotente) e a avaliação uma vez e guardamos
   o id da avaliação no navegador.
   ------------------------------------------------------------------ */
export type Vinculo = { turmaId: string; avaliacaoId: string };
export type AvaliacaoDemo = { chave: string; turma: string; titulo: string };

const chaveVinculo = (chave: string) => `raiz-avaliacao-backend:${chave}`;
let vinculoEmAndamento: Promise<Vinculo | null> | null = null;

async function postJson(url: string, corpo: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

async function criarVinculo(av: AvaliacaoDemo): Promise<Vinculo | null> {
  try {
    const salvo = localStorage.getItem(chaveVinculo(av.chave));
    if (salvo) {
      const v = JSON.parse(salvo) as Vinculo;
      const res = await fetch(`/api/avaliacoes/${encodeURIComponent(v.avaliacaoId)}`);
      if (res.ok) return v;
      localStorage.removeItem(chaveVinculo(av.chave)); // backend foi zerado: cria de novo
    }
  } catch {}
  try {
    const turma = await postJson("/api/turmas", { nome: av.turma });
    const avaliacao = await postJson(`/api/turmas/${encodeURIComponent(turma.id)}/avaliacoes`, { titulo: av.titulo });
    const v = { turmaId: turma.id as string, avaliacaoId: avaliacao.id as string };
    try {
      localStorage.setItem(chaveVinculo(av.chave), JSON.stringify(v));
    } catch {}
    return v;
  } catch {
    // Sem cadastro a correção ainda funciona; a prova só não entra no mapa da avaliação.
    return null;
  }
}

/** Garante que a avaliação da demo existe no backend. Nunca lança. */
export function garantirVinculo(av: AvaliacaoDemo): Promise<Vinculo | null> {
  vinculoEmAndamento ??= criarVinculo(av).finally(() => {
    vinculoEmAndamento = null;
  });
  return vinculoEmAndamento;
}

/* ------------------------------------------------------------------
   Fotos escolhidas fora da tela de captura (ex.: no modal de nova
   avaliação). Ficam em memória até a tela de captura buscá-las; a
   navegação do Next é no cliente, então o módulo sobrevive. Se a tela
   de captura já está aberta, ela é avisada na hora.
   ------------------------------------------------------------------ */
let fotosPendentes: File[] = [];
const avisos = new Set<() => void>();
export const guardarFotosPendentes = (fotos: File[]) => {
  fotosPendentes = [...fotosPendentes, ...fotos];
  avisos.forEach((avisar) => avisar());
};
export const aoGuardarFotos = (avisar: () => void) => {
  avisos.add(avisar);
  return () => {
    avisos.delete(avisar);
  };
};
export const retirarFotosPendentes = () => {
  const f = fotosPendentes;
  fotosPendentes = [];
  return f;
};

export async function enviarProva(foto: Blob, opcoes: { aluno?: string; vinculo?: Vinculo | null } = {}): Promise<CorrecaoProva> {
  const { aluno, vinculo } = opcoes;
  foto = await reduzirFoto(foto);
  const form = new FormData();
  if (typeof File !== "undefined" && foto instanceof File) {
    form.append("foto", foto);
  } else {
    form.append("foto", foto, "prova.jpg");
  }
  if (aluno?.trim()) form.append("aluno", aluno);
  if (vinculo) {
    form.append("turmaId", vinculo.turmaId);
    form.append("avaliacaoId", vinculo.avaliacaoId);
  }

  let res: Response;
  try {
    res = await fetch("/api/provas", { method: "POST", body: form });
  } catch {
    throw new Error("Não consegui falar com o servidor do Degrau. Ele está rodando?");
  }

  let json: Record<string, unknown> = {};
  try {
    json = await res.json();
  } catch {
    // Respostas sem JSON usam a mensagem padrão abaixo.
  }
  if (!res.ok) {
    if (typeof json.erro === "string" && json.erro) throw new Error(json.erro);
    // O backend sempre responde { erro }; sem isso, quem respondeu foi o proxy do Next (backend fora do ar).
    if (res.status >= 500) throw new Error("Não consegui falar com o servidor do Degrau. Ele está rodando?");
    throw new Error(`A correção falhou (erro ${res.status}).`);
  }
  return json as CorrecaoProva;
}

export const urlResultado = (arquivo: string) => "/resultados/" + encodeURIComponent(arquivo);

/* ----------------------------- Plano de aulas ----------------------------- */
/* Mesmo contrato de degrau/src/schemas.ts (PedidoPlano / RespostaPlano).
   Vai só contagem e trecho escrito na prova: nenhum nome de aluno. */

export type PedidoPlano = {
  turma: string;
  prova: string;
  totalAlunos: number;
  corrigidos: number;
  minutosPorAula?: number;
  aulas: {
    aula: string;
    ordem: number;
    nome: string;
    bncc: string;
    serie: string;
    questoes: { n: number; enunciado: string }[];
    retomadas: {
      skill: string;
      nome: string;
      bncc: string;
      serie: string;
      alunos: number;
      primeiraVez: boolean;
      erros: string[];
      concepcao: string | null;
    }[];
    desbloqueia: string[];
    dificuldadeAtual: { alunos: number; erros: string[] } | null;
  }[];
  /** o que o diagnóstico da turma já descobriu (sem nomes) */
  diagnostico?: { resumo: string; padroes: { skill: string; oQueErram: string; deOndeVem: string }[] } | null;
};

export type RespostaPlano = {
  aulas: Record<string, ConteudoAula>;
  fonte: "agente";
  modelo: string;
};

async function postAgente<R>(url: string, pedido: unknown, oQue: string, signal?: AbortSignal): Promise<R> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pedido),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("Não consegui falar com o servidor do Degrau. Ele está rodando?");
  }

  let json: Record<string, unknown> = {};
  try {
    json = await res.json();
  } catch {
    // Respostas sem JSON usam a mensagem padrão abaixo.
  }
  if (!res.ok) {
    throw new Error((typeof json.erro === "string" && json.erro) || `${oQue} falhou (erro ${res.status}).`);
  }
  return json as R;
}

export const pedirPlano = (pedido: PedidoPlano, signal?: AbortSignal) =>
  postAgente<RespostaPlano>("/api/plano", pedido, "O plano de aulas", signal);

/* --------------------------- Diagnóstico da turma --------------------------- */
/* Mesmo contrato de degrau/src/schemas.ts (PedidoDiagnostico / RespostaDiagnostico). */

export type PedidoDiagnostico = {
  turma: string;
  prova: string;
  totalAlunos: number;
  corrigidos: number;
  perfis: { lacuna: number; lapso: number; domina: number };
  questoes: { n: number; enunciado: string; conteudo: string; acertos: number; erros: number; brancos: number }[];
  lacunas: {
    skill: string;
    nome: string;
    bncc: string;
    serie: string;
    atual: boolean;
    alunos: number;
    tocaram: number;
    questoes: number[];
    caminho: string[];
    erros: string[];
    concepcoes: string[];
  }[];
};

export type PadraoTurma = {
  skill: string;
  nome: string;
  bncc: string;
  serie: string;
  atual: boolean;
  alunos: number;
  tocaram: number;
  questoes: number[];
  titulo: string;
  oQueErram: string;
  deOndeVem: string;
  impacto: string;
  evidencias: string[];
};

export type DiagnosticoTurma = {
  manchete: string;
  resumo: string;
  prioridade: string;
  padroes: PadraoTurma[];
};

export type RespostaDiagnostico = { diagnostico: DiagnosticoTurma; fonte: "agente"; modelo: string };

export const pedirDiagnostico = (pedido: PedidoDiagnostico, signal?: AbortSignal) =>
  postAgente<RespostaDiagnostico>("/api/diagnostico", pedido, "O diagnóstico da turma", signal);
