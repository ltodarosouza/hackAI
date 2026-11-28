"use client";

/* ==================================================================
   Estado da demo: a prova do aluno ao vivo recebe correção real via POST
   /api/provas; o restante da turma continua simulado no front.
   ================================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LIVE_STUDENT_ID, PROVA, STUDENTS, TURMA_ROSTER } from "./data";
import { STUDENT, type RosterEntry, type Student } from "./data";
import { aoGuardarFotos, buscarProva, enviarProva, garantirVinculo, retirarFotosPendentes, urlResultado, type AvaliacaoDemo, type CorrecaoProva } from "./api";
import { paraAluno } from "./adaptar";
import { duracaoCorrecao } from "@/components/correcao-foto-animada";

export type ExamStatus = "aguardando" | "recebida" | "lendo" | "corrigindo" | "pronta";

export type MensagemCaptura =
  | { tipo: "enviando"; aluno: string; envioId: string }
  | { tipo: "pronta"; aluno: string; envioId: string; correcao: CorrecaoProva }
  | { tipo: "erro"; aluno: string; envioId: string; erro: string };

export type EnvioReal = { id: string; aluno: Student; foto: string; correcao: CorrecaoProva };

/** Foto escolhida que ainda não voltou do backend (a correção pela IA leva ~40 s). */
export type PreviaEnvio = { id: string; foto: string; estado: "na-fila" | "enviando" | "erro"; erro?: string };

type DemoState = {
  status: Record<string, ExamStatus>;
  envios: EnvioReal[];
  /** fotos já escolhidas que ainda estão na fila ou sendo corrigidas */
  previas: PreviaEnvio[];
  corrigindoId: string | null;
  inicioEm: number | undefined;
  loteAtivo: boolean;
  idParaReenviar: string | null;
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
  enviarFoto: (foto: Blob, id?: string, previaId?: string) => Promise<void>;
  /** envia várias fotos, uma de cada vez */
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

/* Provas enviadas nesta aba: os ids ficam no sessionStorage para sobreviver ao recarregamento da página. */
const CHAVE_PROVAS_ENVIADAS = "raiz:provas-enviadas";
/** intervalo entre as consultas de uma prova cuja correção ainda roda no servidor */
const INTERVALO_CONSULTA_PROVA_MS = 4000;

function provasEnviadasNaAba(): Set<string> {
  try {
    const salvo: unknown = JSON.parse(sessionStorage.getItem(CHAVE_PROVAS_ENVIADAS) ?? "[]");
    return new Set(Array.isArray(salvo) ? salvo.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function lembrarProvaEnviada(id: string) {
  try {
    const ids = provasEnviadasNaAba();
    ids.add(id);
    sessionStorage.setItem(CHAVE_PROVAS_ENVIADAS, JSON.stringify([...ids]));
  } catch {}
}

/** Provas simuladas: 4 alunos já aparecem corrigidos (dados de exemplo). Os demais esperam foto. */
const DEMOS: Student[] = STUDENTS.filter((s) => s.id !== LIVE_STUDENT_ID).slice(0, 4);
const DEMO_IDS = new Set(DEMOS.map((s) => s.id));

const initialStatus = () =>
  Object.fromEntries(
    STUDENTS.map((s) => [s.id, DEMO_IDS.has(s.id) ? "pronta" : "aguardando"]),
  ) as Record<string, ExamStatus>;
const initialReais = () => Object.fromEntries(DEMOS.map((s) => [s.id, s])) as Record<string, Student>;
const initialProntos = () => DEMOS.map((s) => s.id);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Record<string, ExamStatus>>(initialStatus);
  const [envios, setEnvios] = useState<EnvioReal[]>([]);
  const enviosRef = useRef<EnvioReal[]>([]);
  const [corrigindoId, setCorrigindoId] = useState<string | null>(null);
  const [inicioEm, setInicioEm] = useState<number>();
  const [loteAtivo, setLoteAtivo] = useState(false);
  const loteRef = useRef(false);
  const corrigindoRef = useRef(false);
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
  const novaPrevia = useCallback((foto: Blob, estado: PreviaEnvio["estado"]) => {
    const previa: PreviaEnvio = { id: novoEnvioId(), foto: URL.createObjectURL(foto), estado };
    // uma foto nova substitui as que falharam antes
    mudarPrevias((p) => [...p.filter((x) => x.estado !== "erro"), previa]);
    return previa.id;
  }, [mudarPrevias]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const turmaIniciadaRef = useRef(false);
  const emEnvio = useRef(new Set<string>());
  const ultimoEnvio = useRef<Record<string, string>>({});
  const ultimaFoto = useRef<Record<string, Blob>>({});
  const selecaoExplicitaPorSlot = useRef<Record<string, string | undefined>>({});
  const retryRef = useRef<{ slot: string; alunoExplicito?: string } | null>(null);
  /** status de cada aluno antes do envio em curso, para desfazer se a prova for de outro aluno */
  const antesDoEnvio = useRef<Record<string, ExamStatus>>({});
  /** provas do backend que já estão na fila (enviadas daqui ou importadas) */
  const provasVistas = useRef(new Set<string>());
  /** envios cuja correção ainda roda no servidor: envio.id → próxima consulta */
  const acompanhando = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const montado = useRef(false);
  useEffect(() => {
    montado.current = true;
    const emCurso = acompanhando.current;
    return () => {
      montado.current = false;
      emCurso.forEach((t) => clearTimeout(t));
      emCurso.clear();
    };
  }, []);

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

  /** Só para o envio `envioIdAlvo`: troca a prova provisória pela correção completa e fecha o status. */
  const concluirEnvio = useCallback((envioIdAlvo: string, c: CorrecaoProva) => {
    const atual = enviosRef.current.find((e) => e.id === envioIdAlvo);
    if (!atual) return;
    const roster = TURMA_ROSTER.find((a) => a.id === atual.aluno.id);
    const correcaoAluno = roster ? { ...c, leitura: { ...c.leitura, aluno: roster.nome } } : c;
    const aluno = paraAluno(correcaoAluno, atual.aluno);
    const envio: EnvioReal = { ...atual, aluno, foto: urlResultado(c.imagem.arquivo), correcao: c };
    enviosRef.current = enviosRef.current.map((e) => (e.id === envioIdAlvo ? envio : e));
    setEnvios(enviosRef.current);
    const definir = (st: ExamStatus) => {
      const proximo = { ...statusRef.current, [envio.id]: st, [aluno.id]: st };
      statusRef.current = proximo;
      setStatus(proximo);
    };
    // pendente: a foto fica na Correção com o motivo, como no caminho da resposta imediata
    if (c.pendente) {
      definir("recebida");
      return;
    }
    const novasReais = { ...reaisRef.current, [aluno.id]: aluno };
    reaisRef.current = novasReais;
    setReais(novasReais);
    setFotos((f) => ({ ...f, [aluno.id]: envio.foto }));
    definir("pronta");
    setProntos((p) => (p.includes(aluno.id) ? p : [...p, aluno.id]));
    setUltimo(aluno.id);
  }, []);

  /** Consulta GET /api/provas/:id até a correção terminar (ela roda no servidor, em segundo plano). */
  const acompanhar = useCallback((envioIdAlvo: string) => {
    if (acompanhando.current.has(envioIdAlvo)) return;
    const agendar = () => {
      acompanhando.current.set(envioIdAlvo, setTimeout(consultar, INTERVALO_CONSULTA_PROVA_MS));
    };
    const consultar = async () => {
      if (!acompanhando.current.has(envioIdAlvo) || !montado.current) return;
      const envio = enviosRef.current.find((e) => e.id === envioIdAlvo);
      if (!envio) {
        acompanhando.current.delete(envioIdAlvo);
        return;
      }
      let atual: CorrecaoProva | null = null;
      try {
        atual = await buscarProva(envio.correcao.id);
      } catch {
        // backend fora do ar: tenta de novo na próxima volta
      }
      // o acompanhamento pode ter sido cancelado (reinício da demo ou desmonte) durante a consulta
      if (!acompanhando.current.has(envioIdAlvo) || !montado.current) return;
      if (atual && !atual.processando) {
        acompanhando.current.delete(envioIdAlvo);
        concluirEnvio(envioIdAlvo, atual);
        return;
      }
      agendar();
    };
    agendar();
  }, [concluirEnvio]);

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
    const identificado = alunoPeloNome(c.leitura.aluno);
    // Livre = sem prova real ainda e não reservado por um envio em andamento de outro slot.
    const livre = (id: string) =>
      !enviosRef.current.some((e) => e.aluno.id === id) && !(id !== slot && emEnvio.current.has(id));
    // Ordem: seleção explícita; aluno lido no cabeçalho (se livre); próximo aluno da turma sem prova.
    // Simulados só recebem foto por seleção explícita: nome lido e ordem os ignoram.
    const escolhido = alunoExplicito
      ?? (identificado && livre(identificado) && !DEMO_IDS.has(identificado) ? identificado : undefined)
      ?? TURMA_ROSTER.find((a) => livre(a.id) && !DEMO_IDS.has(a.id))?.id;
    // Só sobra o id do envio quando não há aluno livre (ou o explícito já tem foto: duplicada).
    const duplicadoExplicito = !!alunoExplicito && enviosRef.current.some((e) => e.aluno.id === alunoExplicito);
    const id = escolhido && !duplicadoExplicito ? escolhido : envioId;
    const alunoBaseId = escolhido ?? identificado;
    const roster: RosterEntry | undefined = alunoBaseId ? TURMA_ROSTER.find((a) => a.id === alunoBaseId) : undefined;
    const baseRoster = STUDENT[alunoBaseId ?? slot] ?? STUDENT[slot] ?? STUDENT[LIVE_STUDENT_ID];
    const nome = roster?.nome ?? c.leitura.aluno?.trim() ?? `Aluno sem identificação (${envioId.slice(0, 6)})`;
    const base = { ...baseRoster, id, nome, iniciais: roster?.iniciais ?? baseRoster.iniciais, cor: roster?.cor ?? baseRoster.cor };
    // A correção leva o nome do aluno da turma (como na seleção explícita).
    const correcaoAluno = roster ? { ...c, leitura: { ...c.leitura, aluno: roster.nome } } : c;
    const aluno = paraAluno(correcaoAluno, base);
    const envio: EnvioReal = { id: envioId, aluno, foto: urlResultado(c.imagem.arquivo), correcao: c };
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
    // 202: a prova entra como "corrigindo" e a correção completa chega pela consulta
    const processando = !!c.processando;
    const estado: ExamStatus = processando ? "corrigindo" : "recebida";
    statusRef.current = { ...statusRef.current, [id]: estado, [envioId]: estado };
    setStatus((s) => ({ ...s, [id]: estado, [envioId]: estado }));
    setErroEnvio(null);
    setPodeReenviar(false);
    if (obrigatorio) lembrarProvaEnviada(c.id);
    if (processando) acompanhar(envioId);
  }, [acompanhar]);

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

  const enviarFoto = useCallback(async (foto: Blob, alunoExplicito?: string, previaId?: string) => {
    const slot = alunoExplicito ?? LIVE_STUDENT_ID;
    // o mesmo aluno já tem envio em curso: espera o anterior terminar (a foto não é descartada)
    while (emEnvio.current.has(slot)) await new Promise((r) => setTimeout(r, 300));
    const previa = previaId ?? novaPrevia(foto, "enviando");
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
      const vinculo = await garantirVinculo(AVALIACAO_DEMO);
      const nome = alunoExplicito
        ? STUDENT[alunoExplicito]?.nome ?? TURMA_ROSTER.find((a) => a.id === alunoExplicito)?.nome
        : undefined;
      // 200 ou 202 (correção pendente): a prova entra na Correção com a foto
      registrar(slot, await enviarProva(foto, { vinculo, aluno: nome }), envioId, alunoExplicito, true);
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
    let espera: ReturnType<typeof setTimeout> | undefined;
    const importar = (c: CorrecaoProva) => {
      // com envio em andamento, a prova pode ser a que estamos mandando: fica para a próxima consulta
      // Com envio em andamento, a prova pode ser a que estamos mandando (o id ainda não chegou): fica para a próxima
      // consulta. Provas que esta aba já enviou têm id conhecido e não são o envio em curso: entram mesmo assim.
      if (provasVistas.current.has(c.id) || (emEnvio.current.size > 0 && !provasEnviadasNaAba().has(c.id))) return;
      const slot = c.id;
      ultimoEnvio.current[slot] = slot;
      // o celular manda o nome do aluno escolhido no QR; vale só se esse aluno ainda está livre e não é
      // simulado. Senão (provas antigas da avaliação, nome repetido) a regra geral escolhe o próximo sem prova.
      const pedido = alunoPeloNome(c.aluno);
      const livre = pedido && !DEMO_IDS.has(pedido) && !enviosRef.current.some((e) => e.aluno.id === pedido);
      registrar(slot, c, slot, livre ? pedido : undefined);
    };
    const consultar = async () => {
      try {
        const vinculo = await garantirVinculo(AVALIACAO_DEMO);
        if (!vinculo || parar) return;
        const res = await fetch(`/api/avaliacoes/${encodeURIComponent(vinculo.avaliacaoId)}`, { cache: "no-store" });
        if (!res.ok) return;
        const av = (await res.json()) as { provas?: { id: string; criadaEm: string | null }[] };
        // Só provas desta sessão: a avaliação da demo é compartilhada e acumula fotos de testes antigos,
        // que ocupariam os alunos livres antes da foto nova (margem de 2 min para relógio do servidor).
        // provas que esta aba enviou entram mesmo com criadaEm anterior à abertura (recarregamento da página)
        const enviadas = provasEnviadasNaAba();
        const novas = (av.provas ?? []).filter(
          (p) => !provasVistas.current.has(p.id) && (enviadas.has(p.id) || (!!p.criadaEm && Date.parse(p.criadaEm) >= abertaEm - 120_000)),
        );
        novas.sort((a, b) => (a.criadaEm ?? "").localeCompare(b.criadaEm ?? ""));
        for (const p of novas) {
          const r = await fetch(`/api/provas/${encodeURIComponent(p.id)}`, { cache: "no-store" });
          if (!r.ok || parar) continue;
          importar((await r.json()) as CorrecaoProva);
        }
      } catch {
        // backend fora do ar: tenta na próxima
      } finally {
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

  const corrigirProva = useCallback(async (id: string) => {
    if (corrigindoRef.current) return;
    const envio = enviosRef.current.find((e) => e.id === id);
    if (!envio || envio.correcao.pendente || envio.correcao.processando || statusRef.current[envio.aluno.id] === "pronta") return;
    corrigindoRef.current = true;
    setCorrigindoId(id);
    setInicioEm(Date.now());
    statusRef.current = { ...statusRef.current, [envio.aluno.id]: "lendo" };
      statusRef.current[envio.id] = "lendo";
    setStatus((s) => ({ ...s, [envio.aluno.id]: "lendo" }));
      setStatus((s) => ({ ...s, [envio.id]: "lendo" }));
    try {
      const duracao = duracaoCorrecao(envio.correcao);
      later(Math.floor(duracao / 2), () => {
        if (corrigindoRef.current) {
          statusRef.current = { ...statusRef.current, [envio.aluno.id]: "corrigindo" };
          statusRef.current[envio.id] = "corrigindo";
          setStatus((s) => ({ ...s, [envio.aluno.id]: "corrigindo" }));
          setStatus((s) => ({ ...s, [envio.id]: "corrigindo" }));
        }
      });
      await new Promise<void>((resolve) => later(duracao, resolve));
      const novasReais = { ...reaisRef.current, [envio.aluno.id]: envio.aluno };
      reaisRef.current = novasReais;
      setReais(novasReais);
      setFotos((f) => ({ ...f, [envio.aluno.id]: envio.foto }));
      statusRef.current = { ...statusRef.current, [envio.aluno.id]: "pronta" };
      statusRef.current[envio.id] = "pronta";
      setStatus((s) => ({ ...s, [envio.aluno.id]: "pronta" }));
      setStatus((s) => ({ ...s, [envio.id]: "pronta" }));
      setProntos((p) => p.includes(envio.aluno.id) ? p : [...p, envio.aluno.id]);
      setUltimo(envio.aluno.id);
    } finally {
      corrigindoRef.current = false;
      setCorrigindoId(null);
    }
  }, []);

  const corrigirTurma = useCallback(() => {
    if (corrigindoRef.current || loteRef.current || !enviosRef.current.some((e) => !e.correcao.pendente && !e.correcao.processando && statusRef.current[e.aluno.id] !== "pronta")) return;
    loteRef.current = true;
    turmaIniciadaRef.current = true;
    setTurmaIniciada(true);
    setLoteAtivo(true);
    void (async () => {
      try {
        for (const envio of enviosRef.current) {
          if (!envio.correcao.pendente && !envio.correcao.processando && statusRef.current[envio.aluno.id] !== "pronta") await corrigirProva(envio.id);
        }
      } finally { loteRef.current = false; setLoteAtivo(false); }
    })();
  }, [corrigirProva]);

  const reset = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    acompanhando.current.forEach((t) => clearTimeout(t));
    acompanhando.current.clear();
    try {
      sessionStorage.removeItem(CHAVE_PROVAS_ENVIADAS);
    } catch {}
    turmaIniciadaRef.current = false;
    statusRef.current = initialStatus();
    setStatus(statusRef.current);
    setProntos(initialProntos());
    enviosRef.current = [];
    setEnvios([]);
    corrigindoRef.current = false;
    setCorrigindoId(null);
    setInicioEm(undefined);
    setLoteAtivo(false);
    loteRef.current = false;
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
          selecaoExplicitaPorSlot.current[id] = undefined;
          marcarEnviando(id, typeof m.envioId === "string" ? m.envioId : novoEnvioId());
        }
      } else if (m.tipo === "pronta") {
        if (STUDENT[id] && typeof m.envioId === "string" && m.correcao) registrar(id, m.correcao, m.envioId);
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
    () => ({ status, envios, previas, corrigindoId, inicioEm, loteAtivo, idParaReenviar, corrigirProva, prontos, ultimo, chegou, turmaIniciada, reais, demos: DEMOS, fotos, erroEnvio, podeReenviar, enviarFoto, enviarFotos, naFila, tentarDeNovo, receber, corrigirTurma, reset }),
    [status, envios, previas, corrigindoId, inicioEm, loteAtivo, idParaReenviar, corrigirProva, prontos, ultimo, chegou, turmaIniciada, reais, fotos, erroEnvio, podeReenviar, enviarFoto, enviarFotos, naFila, tentarDeNovo, receber, corrigirTurma, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDemo precisa estar dentro de <DemoProvider>");
  return v;
}
