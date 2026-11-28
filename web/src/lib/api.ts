import type { ConteudoAula } from "./plano";
import { alunoDaProvaExemplo, correcaoMocada, ehMocada, novaCorrecaoMocada } from "./correcao-mocada";

export type DegrauId = "fracoes" | "sinais" | "distrib" | "equacoes" | "funcoes";

export type Caixa = [number, number, number, number];

export type ImagemProva = { arquivo: string; largura: number; altura: number };

export type CorrecaoProva = {
  id: string;
  /** vínculo fixado no backend, quando a prova pertence a um aluno cadastrado */
  alunoId?: string;
  aluno: string;
  /** primeira página (o mesmo que paginas[0]) */
  imagem: ImagemProva;
  /** todas as fotos da prova, na ordem; ausente = só `imagem` */
  paginas?: ImagemProva[];
  leitura: {
    aluno: string | null;
    questoes: {
      n: number;
      /** página da prova (0 = primeira foto); ausente = 0 */
      pagina?: number;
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
    pagina?: number;
    resultado: "certa" | "errada";
    erroLinha: number | null;
    trecho: string | null;
    /** caixa exata do trecho errado (demo mocada); ausente = estimada pelo texto */
    caixaTrecho?: Caixa;
    /** observações extras na folha, além do bilhete (demo mocada) */
    anotacoes?: Anotacao[];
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
  /** ausente = pronta (provas antigas) */
  estado?: "corrigindo" | "pronta" | "erro";
  /** o que o agente está fazendo agora, ex.: "Conferindo a questão 2" */
  andamento?: string;
  /** texto da nota circulada no topo (ex.: "4,0"); ausente = acertos/total */
  notaTexto?: string;
  /** recado do agente no pé da folha, escrito depois da nota */
  comentarioFinal?: { texto: string; em: [number, number] };
};

/** Texto à mão na folha: `em` = canto superior esquerdo (0 a 1). */
export type Anotacao = {
  texto: string;
  em: [number, number];
  /** sublinhado ondulado embaixo desta caixa antes de escrever */
  sublinha?: Caixa;
};

export const estadoDa = (c: CorrecaoProva) => c.estado ?? (c.pendente ? "erro" : "pronta");
export const paginasDa = (c: CorrecaoProva) => (c.paginas?.length ? c.paginas : [c.imagem]);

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
/** Vínculo já confirmado nesta página: não é conferido de novo a cada chamada. */
const vinculosConfirmados = new Map<string, Vinculo>();

async function postJson(url: string, corpo: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

function guardarVinculo(av: AvaliacaoDemo, v: Vinculo) {
  vinculosConfirmados.set(av.chave, v);
  try {
    localStorage.setItem(chaveVinculo(av.chave), JSON.stringify(v));
  } catch {}
  return v;
}

async function criarVinculo(av: AvaliacaoDemo): Promise<Vinculo | null> {
  try {
    const salvo = localStorage.getItem(chaveVinculo(av.chave));
    if (salvo) {
      const v = JSON.parse(salvo) as Vinculo;
      const res = await fetch(`/api/avaliacoes/${encodeURIComponent(v.avaliacaoId)}`, { cache: "no-store" });
      // Só um 404 quer dizer que a avaliação sumiu (backend zerado). Erro de rede, 5xx ou
      // atraso do armazenamento não podem trocar de avaliação: as fotos do celular iriam para outra.
      if (res.status !== 404) return guardarVinculo(av, v);
      localStorage.removeItem(chaveVinculo(av.chave));
    }
  } catch {}
  try {
    const turma = await postJson("/api/turmas", { nome: av.turma });
    const turmaId = turma.id as string;
    // Reaproveita a avaliação da demo que já existe na turma: celular e computador caem na mesma.
    try {
      const res = await fetch(`/api/turmas/${encodeURIComponent(turmaId)}/avaliacoes`, { cache: "no-store" });
      if (res.ok) {
        const existentes = ((await res.json()) as { id: string; titulo: string; criadaEm?: string }[])
          .filter((a) => a.titulo === av.titulo)
          .sort((x, y) => (y.criadaEm ?? "").localeCompare(x.criadaEm ?? ""));
        if (existentes[0]) return guardarVinculo(av, { turmaId, avaliacaoId: existentes[0].id });
      }
    } catch {}
    const avaliacao = await postJson(`/api/turmas/${encodeURIComponent(turmaId)}/avaliacoes`, { titulo: av.titulo });
    return guardarVinculo(av, { turmaId, avaliacaoId: avaliacao.id as string });
  } catch {
    // Sem cadastro a correção ainda funciona; a prova só não entra no mapa da avaliação.
    return null;
  }
}

/** Garante que a avaliação da demo existe no backend. Nunca lança. */
export function garantirVinculo(av: AvaliacaoDemo): Promise<Vinculo | null> {
  const confirmado = vinculosConfirmados.get(av.chave);
  if (confirmado) return Promise.resolve(confirmado);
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

/** Lê o JSON da resposta e transforma erro em mensagem para o professor. */
async function respostaDaProva(res: Response, falhou: string): Promise<CorrecaoProva> {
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
    throw new Error(`${falhou} (erro ${res.status}).`);
  }
  return json as CorrecaoProva;
}

const semServidor = () => new Error("Não consegui falar com o servidor do Degrau. Ele está rodando?");

/**
 * Envia a prova (uma foto por página). O backend responde logo, com a prova em
 * `estado: "corrigindo"`; o agente segue corrigindo e cada avanço aparece em `buscarProva`.
 */
export async function enviarProva(fotos: Blob | Blob[], opcoes: { aluno?: string; vinculo?: Vinculo | null } = {}): Promise<CorrecaoProva> {
  const exemplo = alunoDaProvaExemplo(fotos);
  if (exemplo) {
    // prova de exemplo: a foto nem sai do aparelho e o agente não é chamado; o "envio" só leva um instante
    await new Promise((r) => setTimeout(r, 900));
    return novaCorrecaoMocada(exemplo);
  }
  const { aluno, vinculo } = opcoes;
  const paginas = await Promise.all((Array.isArray(fotos) ? fotos : [fotos]).map(reduzirFoto));
  const form = new FormData();
  paginas.forEach((foto, k) => {
    if (typeof File !== "undefined" && foto instanceof File) form.append("foto", foto);
    else form.append("foto", foto, `pagina-${k + 1}.jpg`);
  });
  if (aluno?.trim()) form.append("aluno", aluno);
  if (vinculo) {
    form.append("turmaId", vinculo.turmaId);
    form.append("avaliacaoId", vinculo.avaliacaoId);
  }

  let res: Response;
  try {
    res = await fetch("/api/provas", { method: "POST", body: form });
  } catch {
    throw semServidor();
  }
  return respostaDaProva(res, "O envio falhou");
}

/** Estado atual da prova (o agente vai preenchendo enquanto corrige). */
export async function buscarProva(id: string): Promise<CorrecaoProva> {
  if (ehMocada(id)) return correcaoMocada(id);
  let res: Response;
  try {
    res = await fetch(`/api/provas/${encodeURIComponent(id)}`, { cache: "no-store" });
  } catch {
    throw semServidor();
  }
  return respostaDaProva(res, "Não consegui abrir a prova");
}

/** Pede ao agente para corrigir de novo uma prova que parou. */
export async function recorrigirProva(id: string): Promise<CorrecaoProva> {
  if (ehMocada(id)) return correcaoMocada(id); // a demo mocada nunca para
  let res: Response;
  try {
    res = await fetch(`/api/provas/${encodeURIComponent(id)}/corrigir`, { method: "POST" });
  } catch {
    throw semServidor();
  }
  return respostaDaProva(res, "Não consegui reiniciar a correção");
}

export const urlResultado = (arquivo: string) => arquivo.startsWith("/") ? arquivo : "/resultados/" + encodeURIComponent(arquivo);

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
