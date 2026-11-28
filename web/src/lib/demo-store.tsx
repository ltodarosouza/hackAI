"use client";

/* ==================================================================
   Estado da demo: a prova do aluno ao vivo recebe correção real via POST
   /api/provas; o restante da turma continua simulado no front.
   ================================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LIVE_STUDENT_ID, PROVA, STUDENTS, TURMA_ROSTER } from "./data";
import { STUDENT, type RosterEntry, type Student } from "./data";
import { alunoDaProvaExemplo } from "./correcao-mocada";
import { aoGuardarFotos, buscarProva, enviarProva, estadoDa, garantirVinculo, paginasDa, recorrigirProva, retirarFotosPendentes, urlResultado, type AvaliacaoDemo, type CorrecaoProva } from "./api";
import { paraAluno } from "./adaptar";

export type ExamStatus = "aguardando" | "recebida" | "lendo" | "corrigindo" | "pronta";

export type MensagemCaptura =
  | { tipo: "enviando"; aluno: string; envioId: string }
  | { tipo: "pronta"; aluno: string; envioId: string; correcao: CorrecaoProva }
  | { tipo: "erro"; aluno: string; envioId: string; erro: string };

/** `foto` = primeira página; `fotos` = todas as páginas da prova. */
export type EnvioReal = { id: string; aluno: Student; foto: string; fotos: string[]; correcao: CorrecaoProva };

/** Foto escolhida que ainda não chegou ao backend (o envio leva poucos segundos). */
export type PreviaEnvio = { id: string; foto: string; paginas: number; alunoId?: string; envioId?: string; estado: "na-fila" | "enviando" | "erro"; erro?: string };

/** Fase da prova na tela, a partir do que o agente já fez. */
export function faseDaCorrecao(c: CorrecaoProva): ExamStatus {
  const estado = estadoDa(c);
  if (estado === "pronta") return "pronta";
  if (estado === "corrigindo") return c.leitura.questoes.length ? "corrigindo" : "lendo";
  return "recebida";
}

type DemoState = {
  status: Record<string, ExamStatus>;
  sincronizado: boolean;
  envios: EnvioReal[];
  /** fotos já escolhidas que ainda estão na fila ou sendo corrigidas */
  previas: PreviaEnvio[];
  /** envio que o agente está corrigindo agora */
  corrigindoId: string | null;
  /** mais de uma prova em correção (o agente faz uma de cada vez) */
  loteAtivo: boolean;
  idParaReenviar: string | null;
  /** pede ao agente para corrigir de novo uma prova que parou */
  corrigirProva: (id: string) => Promise<void>;
  /** ids prontos, na ordem em que ficaram prontos */
  prontos: string[];
  /** id que acabou de ficar pronto (para pulsos no mapa) */
  ultimo: string | null;
  /** id recém-chegado pelo celular (para a animação de "voo") */
  chegou: string | null;
  turmaIniciada: boolean;
  reais: Record<string, Student>;
  /** provas simuladas de demonstração (já corrigidas, sem foto enviada) */
  demos: Student[];
  fotos: Record<string, string>;
  erroEnvio: string | null;
  podeReenviar: boolean;
  /** envia uma prova; várias fotos = páginas da mesma prova */
  enviarFoto: (foto: Blob | Blob[], id?: string, previaId?: string) => Promise<void>;
  /** envia várias fotos, cada uma como a prova de um aluno */
  enviarFotos: (fotos: Blob[]) => Promise<void>;
  /** quantas fotos ainda esperam na fila de envio */
  naFila: number;
  tentarDeNovo: (id?: string | React.MouseEvent<HTMLButtonElement>) => void;
  receber: (id?: string) => void;
  corrigirTurma: () => void;
  reset: () => void;
};

const Ctx = createContext<DemoState | null>(null);

export const CAPTURE_CHANNEL = "raiz-captura";

/** A avaliação da demo, como ela é cadastrada no backend. */
export const AVALIACAO_DEMO: AvaliacaoDemo = { chave: PROVA.id, turma: PROVA.turma, titulo: PROVA.titulo };

const normalizar = (nome: string) =>
  nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Acha o aluno da turma pelo nome lido no cabeçalho da prova (só se for inequívoco). */
export function alunoPeloNome(lido: string | null | undefined): string | null {
  const n = lido ? normalizar(lido) : "";
  if (!n) return null;
  const exato = STUDENTS.find((s) => normalizar(s.nome) === n);
  if (exato) return exato.id;
  const roster = TURMA_ROSTER.find((a) => normalizar(a.nome) === n);
  if (roster) return roster.id;
  const parecidos = STUDENTS.filter((s) => {
    const m = normalizar(s.nome);
    return m.startsWith(n + " ") || n.startsWith(m + " ");
  });
  return parecidos.length === 1 ? parecidos[0].id : null;
}

export function novoEnvioId() {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

/** Provas simuladas: nenhuma. Todos os alunos da turma esperam foto (ou uma prova de exemplo). */
const DEMOS: Student[] = [];
const DEMO_IDS = new Set(DEMOS.map((s) => s.id));

const initialStatus = () =>
  Object.fromEntries(
    STUDENTS.map((s) => [s.id, DEMO_IDS.has(s.id) ? "pronta" : "aguardando"]),
  ) as Record<string, ExamStatus>;
const initialReais = () => Object.fromEntries(DEMOS.map((s) => [s.id, s])) as Record<string, Student>;
const initialProntos = () => DEMOS.map((s) => s.id);

/** ids das provas enviadas nesta aba: sobrevivem ao recarregar a página (a correção continua no servidor) */
const CHAVE_ENVIADAS = "raiz:provas-enviadas";
type VinculoEnvio = { provaId: string; alunoId: string; criadaEm: string };
const chaveEnvios = `raiz:envios:${AVALIACAO_DEMO.chave}`;
function lerVinculos(): VinculoEnvio[] {
  try {
    const dados = JSON.parse(localStorage.getItem(chaveEnvios) ?? "[]") as VinculoEnvio[];
    return Array.isArray(dados) ? dados.filter((v) => v && typeof v.provaId === "string" && typeof v.alunoId === "string") : [];
  } catch { return []; }
}
function guardarVinculo(vinculo: VinculoEnvio) {
  try {
    const atuais = lerVinculos().filter((v) => v.provaId !== vinculo.provaId);
    localStorage.setItem(chaveEnvios, JSON.stringify([...atuais, vinculo].slice(-200)));
  } catch {}
}
function alunoDoIdBackend(id: string | null | undefined): string | undefined {
  if (!id) return;
  const localId = id.includes("--") ? id.slice(id.indexOf("--") + 2) : id;
  return TURMA_ROSTER.find((a) => a.id === localId)?.id;
}
function provasDestaAba(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(CHAVE_ENVIADAS) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}
function lembrarProva(id: string) {
  try {
    const ids = provasDestaAba();
    ids.add(id);
    sessionStorage.setItem(CHAVE_ENVIADAS, JSON.stringify([...ids].slice(-200)));
  } catch {}
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [sincronizado, setSincronizado] = useState(false);
  const [status, setStatus] = useState<Record<string, ExamStatus>>(initialStatus);
  const [envios, setEnvios] = useState<EnvioReal[]>([]);
  const enviosRef = useRef<EnvioReal[]>([]);
  const [prontos, setProntos] = useState<string[]>(initialProntos);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [chegou, setChegou] = useState<string | null>(null);
  const [turmaIniciada, setTurmaIniciada] = useState(false);
  const [reais, setReais] = useState<Record<string, Student>>(initialReais);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [podeReenviar, setPodeReenviar] = useState(false);
  const [idParaReenviar, setIdParaReenviar] = useState<string | null>(null);
  const [naFila, setNaFila] = useState(0);
  const [previas, setPrevias] = useState<PreviaEnvio[]>([]);
  const previasRef = useRef<PreviaEnvio[]>([]);
  const mudarPrevias = useCallback((f: (p: PreviaEnvio[]) => PreviaEnvio[]) => {
    const antes = previasRef.current;
    const depois = f(antes);
    antes.filter((p) => !depois.some((d) => d.id === p.id)).forEach((p) => URL.revokeObjectURL(p.foto));
    previasRef.current = depois;
    setPrevias(depois);
  }, []);
  const novaPrevia = useCallback((fotos: Blob | Blob[], estado: PreviaEnvio["estado"], alunoId?: string) => {
    const lista = Array.isArray(fotos) ? fotos : [fotos];
    const previa: PreviaEnvio = { id: novoEnvioId(), foto: URL.createObjectURL(lista[0]), paginas: lista.length, alunoId, estado };
    // uma foto nova substitui as que falharam antes
    mudarPrevias((p) => [...p.filter((x) => x.estado !== "erro"), previa]);
    return previa.id;
  }, [mudarPrevias]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const turmaIniciadaRef = useRef(false);
  const emEnvio = useRef(new Set<string>());
  const ultimoEnvio = useRef<Record<string, string>>({});
  const ultimaFoto = useRef<Record<string, Blob | Blob[]>>({});
  const selecaoExplicitaPorSlot = useRef<Record<string, string | undefined>>({});
  const retryRef = useRef<{ slot: string; alunoExplicito?: string } | null>(null);
  /** status de cada aluno antes do envio em curso, para desfazer se a prova for de outro aluno */
  const antesDoEnvio = useRef<Record<string, ExamStatus>>({});
  /** provas do backend que já estão na fila (enviadas daqui ou importadas) */
  const provasVistas = useRef(new Set<string>());

  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));

  const processar = useCallback((id: string, delay: number, rapido = false) => {
    const t = rapido ? 0.55 : 1;
    later(delay, () => setStatus((s) => ({ ...s, [id]: "lendo" })));
    later(delay + 700 * t, () => setStatus((s) => ({ ...s, [id]: "corrigindo" })));
    later(delay + 1500 * t, () => {
      setStatus((s) => ({ ...s, [id]: "pronta" }));
      setProntos((p) => (p.includes(id) ? p : [...p, id]));
      setUltimo(id);
    });
  }, []);

  const statusRef = useRef(status);
  statusRef.current = status;
  const reaisRef = useRef(reais);
  reaisRef.current = reais;

  const marcarEnviando = useCallback((id: string, envioId: string) => {
    ultimoEnvio.current[id] = envioId;
    const atual = statusRef.current[id];
    if (atual !== "lendo") antesDoEnvio.current[id] = reaisRef.current[id] ? "pronta" : atual ?? "aguardando";
    statusRef.current = { ...statusRef.current, [id]: "recebida" };
    setStatus((s) => ({ ...s, [id]: "recebida" }));
    setChegou(id);
    setErroEnvio(null);
    setPodeReenviar(false);
  }, []);

  /** Status na fila a partir do que o agente já fez; quando fica pronta, a prova entra no mapa. */
  const aplicarEstado = useCallback((envio: EnvioReal) => {
    const fase = faseDaCorrecao(envio.correcao);
    const id = envio.aluno.id;
    const jaPronta = statusRef.current[id] === "pronta" && reaisRef.current[id] === envio.aluno;
    statusRef.current = { ...statusRef.current, [id]: fase, [envio.id]: fase };
    setStatus((s) => ({ ...s, [id]: fase, [envio.id]: fase }));
    if (fase !== "pronta" || jaPronta) return;
    reaisRef.current = { ...reaisRef.current, [id]: envio.aluno };
    setReais(reaisRef.current);
    setFotos((f) => ({ ...f, [id]: envio.foto }));
    setProntos((p) => (p.includes(id) ? p : [...p, id]));
    setUltimo(id);
  }, []);

  /** Nova versão de uma prova que já está na fila (o agente avançou). */
  const atualizar = useCallback((c: CorrecaoProva) => {
    const envio = enviosRef.current.find((e) => e.correcao.id === c.id);
    if (!envio) return;
    // o nome do aluno da fila não muda no meio da correção
    const aluno = paraAluno({ ...c, leitura: { ...c.leitura, aluno: envio.aluno.nome } }, envio.aluno);
    const fotosProva = paginasDa(c).map((p) => urlResultado(p.arquivo));
    const novo: EnvioReal = { ...envio, aluno, correcao: c, foto: fotosProva[0], fotos: fotosProva };
    enviosRef.current = enviosRef.current.map((e) => (e.id === envio.id ? novo : e));
    setEnvios(enviosRef.current);
    aplicarEstado(novo);
  }, [aplicarEstado]);

  /** `obrigatorio`: resposta do próprio envio da Captura (200 ou 202); nunca é descartada em silêncio */
  const registrar = useCallback((slot: string, c: CorrecaoProva, envioId: string, alunoExplicito?: string, obrigatorio = false) => {
    if (!obrigatorio && ultimoEnvio.current[slot] !== envioId) return;
    // a consulta periódica pode ter trazido esta prova antes da resposta do envio
    if (envioId !== c.id && enviosRef.current.some((e) => e.correcao.id === c.id)) {
      const volta = antesDoEnvio.current[slot] ?? "aguardando";
      statusRef.current = { ...statusRef.current, [slot]: volta };
      setStatus((s) => ({ ...s, [slot]: volta }));
      delete ultimoEnvio.current[slot];
      return;
    }
    provasVistas.current.add(c.id);
    lembrarProva(c.id);
    const alunoFixado = alunoExplicito ?? alunoDoIdBackend(c.alunoId);
    if (alunoFixado) guardarVinculo({ provaId: c.id, alunoId: alunoFixado, criadaEm: new Date().toISOString() });
    const identificado = alunoPeloNome(c.leitura.aluno);
    // Livre = sem prova real ainda e não reservado por um envio em andamento de outro slot.
    const livre = (id: string) =>
      !enviosRef.current.some((e) => e.aluno.id === id) && !(id !== slot && emEnvio.current.has(id));
    // Ordem: seleção explícita; aluno lido no cabeçalho (se livre); próximo aluno da turma sem prova.
    // Simulados só recebem foto por seleção explícita: nome lido e ordem os ignoram.
    const escolhido = alunoFixado
      ?? (identificado && livre(identificado) && !DEMO_IDS.has(identificado) ? identificado : undefined)
      ?? TURMA_ROSTER.find((a) => livre(a.id) && !DEMO_IDS.has(a.id))?.id;
    // O aluno explícito segue sendo a identidade, inclusive se houver envios repetidos.
    const id = escolhido ?? envioId;
    const alunoBaseId = escolhido ?? identificado;
    const roster: RosterEntry | undefined = alunoBaseId ? TURMA_ROSTER.find((a) => a.id === alunoBaseId) : undefined;
    const baseRoster = STUDENT[alunoBaseId ?? slot] ?? STUDENT[slot] ?? STUDENT[LIVE_STUDENT_ID];
    const nome = roster?.nome ?? c.leitura.aluno?.trim() ?? `Aluno sem identificação (${envioId.slice(0, 6)})`;
    const base = { ...baseRoster, id, nome, iniciais: roster?.iniciais ?? baseRoster.iniciais, cor: roster?.cor ?? baseRoster.cor };
    // A correção leva o nome do aluno da turma (como na seleção explícita).
    const correcaoAluno = roster ? { ...c, leitura: { ...c.leitura, aluno: roster.nome } } : c;
    const aluno = paraAluno(correcaoAluno, base);
    const fotosProva = paginasDa(c).map((p) => urlResultado(p.arquivo));
    const envio: EnvioReal = { id: envioId, aluno, foto: fotosProva[0], fotos: fotosProva, correcao: c };
    enviosRef.current = [...enviosRef.current.filter((e) => e.id !== envioId), envio];
    setEnvios(enviosRef.current);
    // A fila usa o id do aluno quando inequívoco; ids de envio preservam fotos sem nome/duplicadas.
    if (id !== slot) {
      const volta = antesDoEnvio.current[slot] ?? "aguardando";
      statusRef.current = { ...statusRef.current, [slot]: volta };
      setStatus((s) => ({ ...s, [slot]: volta }));
      delete ultimoEnvio.current[slot];
      ultimoEnvio.current[id] = envioId;
      setChegou(id);
    }
    aplicarEstado(envio);
    setErroEnvio(null);
    setPodeReenviar(false);
  }, [aplicarEstado]);

  const falhar = useCallback((id: string, msg: string, envioId: string, permitirReenvio = false) => {
    if (ultimoEnvio.current[id] !== envioId) return;
    const proximo = reaisRef.current[id] ? "pronta" : antesDoEnvio.current[id] ?? "aguardando";
    statusRef.current = { ...statusRef.current, [id]: proximo };
    setStatus((s) => ({ ...s, [id]: proximo }));
    setErroEnvio(msg);
    setPodeReenviar(permitirReenvio);
    const alunoExplicito = selecaoExplicitaPorSlot.current[id];
    retryRef.current = { slot: id, alunoExplicito };
    setIdParaReenviar(alunoExplicito ?? id);
  }, []);

  const enviarFoto = useCallback(async (foto: Blob | Blob[], alunoExplicito?: string, previaId?: string) => {
    const slot = alunoExplicito ?? LIVE_STUDENT_ID;
    // o mesmo aluno já tem envio em curso: espera o anterior terminar (a foto não é descartada)
    while (emEnvio.current.has(slot)) await new Promise((r) => setTimeout(r, 300));
    const previa = previaId ?? novaPrevia(foto, "enviando", alunoExplicito);
    mudarPrevias((p) => p.map((x) => (x.id === previa ? { ...x, estado: "enviando" } : x)));
    selecaoExplicitaPorSlot.current[slot] = alunoExplicito;
    ultimaFoto.current[slot] = foto;
    emEnvio.current.add(slot);
    setErroEnvio(null);
    setPodeReenviar(false);
    setIdParaReenviar(null);
    retryRef.current = null;
    const envioId = novoEnvioId();
    marcarEnviando(slot, envioId);
    try {
      const vinculo = alunoDaProvaExemplo(foto) ? null : await garantirVinculo(AVALIACAO_DEMO); // exemplo não usa o backend
      const nome = alunoExplicito
        ? STUDENT[alunoExplicito]?.nome ?? TURMA_ROSTER.find((a) => a.id === alunoExplicito)?.nome
        : undefined;
      // 200 ou 202 (correção pendente): a prova entra na Correção com a foto
      const correcao = await enviarProva(foto, { vinculo, aluno: nome });
      mudarPrevias((p) => p.map((x) => (x.id === previa ? { ...x, envioId: correcao.id } : x)));
      registrar(slot, correcao, envioId, alunoExplicito, true);
      mudarPrevias((p) => p.filter((x) => x.id !== previa));
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      mudarPrevias((p) => p.map((x) => (x.id === previa ? { ...x, estado: "erro", erro } : x)));
      falhar(slot, erro, envioId, true);
    } finally {
      emEnvio.current.delete(slot);
    }
  }, [marcarEnviando, registrar, falhar, mudarPrevias, novaPrevia]);

  const fila = useRef<{ foto: Blob; previa: string }[]>([]);
  const filaRodando = useRef(false);
  const enviarFotos = useCallback(async (fotos: Blob[]) => {
    fila.current.push(...fotos.map((foto) => ({ foto, previa: novaPrevia(foto, "na-fila") })));
    setNaFila(fila.current.length);
    if (filaRodando.current) return;
    filaRodando.current = true;
    try {
      while (fila.current.length) {
        const { foto, previa } = fila.current.shift()!;
        setNaFila(fila.current.length);
        await enviarFoto(foto, undefined, previa);
      }
    } finally {
      filaRodando.current = false;
      setNaFila(0);
    }
  }, [enviarFoto, novaPrevia]);

  // Recebe fotos do modal mesmo quando ele é aberto depois desta tela.
  useEffect(() => {
    const drenar = () => {
      const pendentes = retirarFotosPendentes();
      if (pendentes.length) void enviarFotos(pendentes);
    };
    const parar = aoGuardarFotos(drenar);
    drenar();
    return parar;
  }, [enviarFotos]);

  // Provas enviadas por outro aparelho (celular pelo QR) não passam por aqui: o backend é a fonte,
  // então a avaliação é consultada a cada 3 s.
  useEffect(() => {
    let parar = false;
    const abertaEm = Date.now();
    const vinculosSalvos = lerVinculos();
    const porProva = new Map(vinculosSalvos.map((v) => [v.provaId, v]));
    let espera: ReturnType<typeof setTimeout> | undefined;
    const importar = (c: CorrecaoProva, alunoSalvo?: string) => {
      // com envio em andamento, a prova pode ser a que estamos mandando: fica para a próxima consulta
      if (provasVistas.current.has(c.id) || (emEnvio.current.size > 0 && !provasDestaAba().has(c.id))) return;
      const slot = c.id;
      ultimoEnvio.current[slot] = slot;
      // o celular manda o nome do aluno escolhido no QR; vale só se esse aluno ainda está livre e não é
      // simulado. Senão (provas antigas da avaliação, nome repetido) a regra geral escolhe o próximo sem prova.
      const pedido = alunoSalvo ?? alunoDoIdBackend(c.alunoId) ?? alunoPeloNome(c.aluno ?? undefined) ?? undefined;
      registrar(slot, c, slot, pedido);
    };
    const consultar = async () => {
      try {
        // Recupera primeiro os envios deste navegador, mesmo que sejam antigos.
        for (const salvo of vinculosSalvos) {
          if (parar || provasVistas.current.has(salvo.provaId)) continue;
          try {
            const r = await fetch(`/api/provas/${encodeURIComponent(salvo.provaId)}`, { cache: "no-store" });
            if (r.ok && !parar) importar((await r.json()) as CorrecaoProva, salvo.alunoId);
          } catch { /* a consulta da avaliação ainda pode recuperar a prova */ }
        }
        const vinculo = await garantirVinculo(AVALIACAO_DEMO);
        if (!vinculo || parar) return;
        const res = await fetch(`/api/avaliacoes/${encodeURIComponent(vinculo.avaliacaoId)}`, { cache: "no-store" });
        if (!res.ok) return;
        const av = (await res.json()) as { provas?: { id: string; criadaEm: string | null }[] };
        // Só provas desta sessão: a avaliação da demo é compartilhada e acumula fotos de testes antigos,
        // que ocupariam os alunos livres antes da foto nova (margem de 2 min para relógio do servidor).
        // As enviadas desta aba (antes de recarregar a página) também voltam, mesmo que mais antigas.
        const destaAba = provasDestaAba();
        const novas = (av.provas ?? []).filter(
          (p) => !provasVistas.current.has(p.id) && (porProva.has(p.id) || destaAba.has(p.id) || (!!p.criadaEm && Date.parse(p.criadaEm) >= abertaEm - 120_000)),
        );
        novas.sort((a, b) => (a.criadaEm ?? "").localeCompare(b.criadaEm ?? ""));
        for (const p of novas) {
          const r = await fetch(`/api/provas/${encodeURIComponent(p.id)}`, { cache: "no-store" });
          if (!r.ok || parar) continue;
          importar((await r.json()) as CorrecaoProva, porProva.get(p.id)?.alunoId);
        }
      } catch {
        // backend fora do ar: tenta na próxima
      } finally {
        if (!parar) setSincronizado(true);
        if (!parar) espera = setTimeout(consultar, 3000);
      }
    };
    void consultar();
    return () => {
      parar = true;
      clearTimeout(espera);
    };
  }, [registrar]);

  const tentarDeNovo = useCallback((valor?: string | React.MouseEvent<HTMLButtonElement>) => {
    const pedido = typeof valor === "string" ? valor : undefined;
    const falha = retryRef.current;
    const slot = falha && (!pedido || pedido === idParaReenviar || pedido === falha.slot)
      ? falha.slot
      : pedido ?? LIVE_STUDENT_ID;
    const foto = ultimaFoto.current[slot];
    if (foto && (podeReenviar || (falha != null && falha.slot === slot))) {
      void enviarFoto(foto, falha?.slot === slot ? falha.alunoExplicito : selecaoExplicitaPorSlot.current[slot]);
    }
  }, [enviarFoto, podeReenviar, idParaReenviar]);

  const receber = useCallback(
    (id: string = LIVE_STUDENT_ID) => {
      if (statusRef.current[id] !== "aguardando") return;
      statusRef.current = { ...statusRef.current, [id]: "recebida" };
      setStatus((s) => ({ ...s, [id]: "recebida" }));
      setChegou(id);
      // Simulações legadas continuam no fluxo de demonstração.
      later(400, () => processar(id, 0));
    },
    [processar],
  );

  // Enquanto o agente corrige, a prova é consultada a cada ~1 s: cada avanço vira um traço na tela.
  useEffect(() => {
    let parar = false;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const acompanhar = async () => {
      const emCorrecao = enviosRef.current.filter((e) => estadoDa(e.correcao) === "corrigindo");
      await Promise.all(emCorrecao.map(async (e) => {
        try {
          const c = await buscarProva(e.correcao.id);
          if (!parar) atualizar(c);
        } catch {
          // backend fora do ar: tenta na próxima
        }
      }));
      if (!parar) espera = setTimeout(acompanhar, emCorrecao.length ? 1000 : 1500);
    };
    void acompanhar();
    return () => {
      parar = true;
      clearTimeout(espera);
    };
  }, [atualizar]);

  const corrigirProva = useCallback(async (id: string) => {
    const envio = enviosRef.current.find((e) => e.id === id || e.aluno.id === id);
    if (!envio || estadoDa(envio.correcao) === "corrigindo") return;
    try {
      atualizar(await recorrigirProva(envio.correcao.id));
      setErroEnvio(null);
    } catch (e) {
      setErroEnvio(e instanceof Error ? e.message : String(e));
    }
  }, [atualizar]);

  /** Corrige de novo todas as provas que pararam. O backend faz uma de cada vez. */
  const corrigirTurma = useCallback(() => {
    turmaIniciadaRef.current = true;
    setTurmaIniciada(true);
    for (const envio of enviosRef.current) {
      if (estadoDa(envio.correcao) === "erro") void corrigirProva(envio.id);
    }
  }, [corrigirProva]);

  const emCorrecao = envios.filter((e) => estadoDa(e.correcao) === "corrigindo");
  const corrigindoId = (emCorrecao.find((e) => e.correcao.andamento !== "Na fila do agente") ?? emCorrecao[0])?.id ?? null;
  const loteAtivo = emCorrecao.length > 1;

  const reset = useCallback(() => {
    try {
      sessionStorage.removeItem(CHAVE_ENVIADAS);
    } catch {}
    timers.current.forEach(clearTimeout);
    timers.current = [];
    turmaIniciadaRef.current = false;
    statusRef.current = initialStatus();
    setStatus(statusRef.current);
    setProntos(initialProntos());
    enviosRef.current = [];
    setEnvios([]);
    setUltimo(null);
    setChegou(null);
    setTurmaIniciada(false);
    reaisRef.current = initialReais();
    setReais(reaisRef.current);
    setFotos({});
    setErroEnvio(null);
    setPodeReenviar(false);
    setIdParaReenviar(null);
    ultimoEnvio.current = {};
    ultimaFoto.current = {};
    selecaoExplicitaPorSlot.current = {};
    retryRef.current = null;
    antesDoEnvio.current = {};
    fila.current = [];
    setNaFila(0);
    mudarPrevias(() => []);
  }, [mudarPrevias]);

  // celular (mesmo navegador, outra aba) → desktop
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CAPTURE_CHANNEL);
    ch.onmessage = (ev: MessageEvent) => {
      const m = ev.data as Partial<MensagemCaptura> & { aluno?: string };
      const id = m.aluno ?? LIVE_STUDENT_ID;
      if (m.tipo === "enviando") {
        if (STUDENT[id] || TURMA_ROSTER.some((a) => a.id === id)) {
          selecaoExplicitaPorSlot.current[id] = TURMA_ROSTER.some((aluno) => aluno.id === id) ? id : undefined;
          marcarEnviando(id, typeof m.envioId === "string" ? m.envioId : novoEnvioId());
        }
      } else if (m.tipo === "pronta") {
        if (STUDENT[id] && typeof m.envioId === "string" && m.correcao) {
          const explicito = TURMA_ROSTER.some((aluno) => aluno.id === id) ? id : undefined;
          registrar(id, m.correcao, m.envioId, explicito);
        }
      } else if (m.tipo === "erro") {
        if (STUDENT[id] && typeof m.envioId === "string" && typeof m.erro === "string") falhar(id, m.erro, m.envioId);
      } else if (!m.tipo) {
        receber();
      }
    };
    return () => ch.close();
  }, [receber, marcarEnviando, registrar, falhar]);

  // atalhos de palco: N = simula chegada da foto, Shift+R = reinicia a demo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") return;
      if (e.key.toLowerCase() === "n" && !e.metaKey && !e.ctrlKey) receber();
      if (e.key === "R" && e.shiftKey) reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [receber, reset]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const value = useMemo(
    () => ({ status, sincronizado, envios, previas, corrigindoId, loteAtivo, idParaReenviar, corrigirProva, prontos, ultimo, chegou, turmaIniciada, reais, demos: DEMOS, fotos, erroEnvio, podeReenviar, enviarFoto, enviarFotos, naFila, tentarDeNovo, receber, corrigirTurma, reset }),
    [status, sincronizado, envios, previas, corrigindoId, loteAtivo, idParaReenviar, corrigirProva, prontos, ultimo, chegou, turmaIniciada, reais, fotos, erroEnvio, podeReenviar, enviarFoto, enviarFotos, naFila, tentarDeNovo, receber, corrigirTurma, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDemo precisa estar dentro de <DemoProvider>");
  return v;
}
