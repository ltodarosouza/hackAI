"use client";

/* ==================================================================
   Estado da demo: a prova do aluno ao vivo recebe correção real via POST
   /api/provas; o restante da turma continua simulado no front.
   ================================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LIVE_STUDENT_ID, PROVA, STUDENTS, TURMA_ROSTER } from "./data";
import { STUDENT, type RosterEntry, type Student } from "./data";
import { aoGuardarFotos, enviarProva, garantirVinculo, retirarFotosPendentes, urlResultado, type AvaliacaoDemo, type CorrecaoProva } from "./api";
import { paraAluno } from "./adaptar";
import { duracaoCorrecao } from "@/components/correcao-foto-animada";

export type ExamStatus = "aguardando" | "recebida" | "lendo" | "corrigindo" | "pronta";

export type MensagemCaptura =
  | { tipo: "enviando"; aluno: string; envioId: string }
  | { tipo: "pronta"; aluno: string; envioId: string; correcao: CorrecaoProva }
  | { tipo: "erro"; aluno: string; envioId: string; erro: string };

export type EnvioReal = { id: string; aluno: Student; foto: string; correcao: CorrecaoProva };

type DemoState = {
  status: Record<string, ExamStatus>;
  envios: EnvioReal[];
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
  fotos: Record<string, string>;
  erroEnvio: string | null;
  podeReenviar: boolean;
  enviarFoto: (foto: Blob, id?: string) => Promise<void>;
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

const initialStatus = () =>
  Object.fromEntries(
    STUDENTS.map((s) => [s.id, s.id === LIVE_STUDENT_ID ? "aguardando" : "recebida"]),
  ) as Record<string, ExamStatus>;

/** Alunos simulados que já aparecem corrigidos (dados de exemplo de lib/data.ts). */
const SIMULADOS = ["ana-beatriz", "bruno-henrique", "carla-souza", "felipe-rocha"];

/** Desenho simples de prova, usado como foto dos alunos simulados. */
const fotoSimulada = (nome: string) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800"><rect width="600" height="800" fill="#fffdf7"/><text x="48" y="90" font-family="Georgia,serif" font-size="34" fill="#222">Prova de Matemática</text><text x="48" y="150" font-family="Georgia,serif" font-size="26" fill="#444">Aluno: ${nome}</text><line x1="48" y1="180" x2="552" y2="180" stroke="#999"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

/** Estado inicial: os simulados já corrigidos, os demais sem prova (livres para as fotos reais). */
function semeadas() {
  const envios: EnvioReal[] = [];
  const reais: Record<string, Student> = {};
  const fotos: Record<string, string> = {};
  const status = initialStatus();
  for (const id of SIMULADOS) {
    const aluno = STUDENT[id];
    if (!aluno) continue;
    const foto = fotoSimulada(aluno.nome);
    const correcao: CorrecaoProva = {
      id: `demo-${id}`,
      aluno: aluno.nome,
      imagem: { arquivo: "", largura: 600, altura: 800 },
      leitura: { aluno: aluno.nome, questoes: [], modelo: "demo" },
      conferencias: [],
      diagnosticos: [],
      degrau: null,
      resumo: "",
      roteiro: [],
    };
    envios.push({ id: `demo-${id}`, aluno, foto, correcao });
    reais[id] = aluno;
    fotos[id] = foto;
    status[id] = "pronta";
  }
  return { envios, reais, fotos, status };
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [seed] = useState(semeadas);
  const [status, setStatus] = useState<Record<string, ExamStatus>>(seed.status);
  const [envios, setEnvios] = useState<EnvioReal[]>(seed.envios);
  const enviosRef = useRef<EnvioReal[]>(seed.envios);
  /** alunos com foto em envio agora (para a foto seguinte não cair no mesmo) */
  const reservadosRef = useRef(new Set<string>());
  /** aluno de destino de cada envio vindo do celular */
  const destinoDoEnvio = useRef<Record<string, string>>({});
  const [corrigindoId, setCorrigindoId] = useState<string | null>(null);
  const [inicioEm, setInicioEm] = useState<number>();
  const [loteAtivo, setLoteAtivo] = useState(false);
  const loteRef = useRef(false);
  const corrigindoRef = useRef(false);
  const [prontos, setProntos] = useState<string[]>([]);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [chegou, setChegou] = useState<string | null>(null);
  const [turmaIniciada, setTurmaIniciada] = useState(false);
  const [reais, setReais] = useState<Record<string, Student>>(seed.reais);
  const [fotos, setFotos] = useState<Record<string, string>>(seed.fotos);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [podeReenviar, setPodeReenviar] = useState(false);
  const [idParaReenviar, setIdParaReenviar] = useState<string | null>(null);
  const [naFila, setNaFila] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const turmaIniciadaRef = useRef(false);
  const emEnvio = useRef(new Set<string>());
  const ultimoEnvio = useRef<Record<string, string>>({});
  const ultimaFoto = useRef<Record<string, Blob>>({});
  const selecaoExplicitaPorSlot = useRef<Record<string, string | undefined>>({});
  const retryRef = useRef<{ slot: string; alunoExplicito?: string } | null>(null);
  /** status de cada aluno antes do envio em curso, para desfazer se a prova for de outro aluno */
  const antesDoEnvio = useRef<Record<string, ExamStatus>>({});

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

  /** Toda foto cai num aluno da turma: o do destino (selecionado, ou o próximo sem foto). */
  const registrar = useCallback((destino: string, c: CorrecaoProva, envioId: string) => {
    if (ultimoEnvio.current[destino] !== envioId) return;
    const id = destino;
    const roster: RosterEntry | undefined = TURMA_ROSTER.find((a) => a.id === id);
    const baseRoster = STUDENT[id] ?? STUDENT[LIVE_STUDENT_ID];
    // O nome é o da turma, mesmo que o cabeçalho lido na foto não bata com ele.
    const nome = roster?.nome ?? baseRoster.nome;
    const base = { ...baseRoster, id, nome, iniciais: roster?.iniciais ?? baseRoster.iniciais, cor: roster?.cor ?? baseRoster.cor };
    const aluno = paraAluno({ ...c, leitura: { ...c.leitura, aluno: nome } }, base);
    const envio: EnvioReal = { id: envioId, aluno, foto: urlResultado(c.imagem.arquivo), correcao: c };
    // Uma prova por aluno: a foto nova substitui a anterior e precisa ser corrigida de novo.
    enviosRef.current = [...enviosRef.current.filter((e) => e.id !== envioId && e.aluno.id !== id), envio];
    setEnvios(enviosRef.current);
    if (reaisRef.current[id]) {
      const resto = { ...reaisRef.current };
      delete resto[id];
      reaisRef.current = resto;
      setReais(resto);
    }
    statusRef.current = { ...statusRef.current, [id]: "recebida", [envioId]: "recebida" };
    setStatus((s) => ({ ...s, [id]: "recebida", [envioId]: "recebida" }));
    setChegou(id);
    setErroEnvio(null);
    setPodeReenviar(false);
  }, []);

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

  /** Próximo aluno da turma sem prova (nem já enviada, nem em envio). */
  const proximoSemFoto = useCallback((): string | null => {
    const ocupados = new Set<string>([...enviosRef.current.map((e) => e.aluno.id), ...reservadosRef.current]);
    return TURMA_ROSTER.find((a) => !ocupados.has(a.id))?.id ?? null;
  }, []);

  const enviarFoto = useCallback(async (foto: Blob, alunoExplicito?: string) => {
    // Destino fixo: o aluno selecionado; senão o próximo sem foto da fila (o nome da prova não decide).
    const slot = alunoExplicito ?? proximoSemFoto() ?? novoEnvioId();
    if (emEnvio.current.has(slot)) return;
    selecaoExplicitaPorSlot.current[slot] = alunoExplicito;
    ultimaFoto.current[slot] = foto;
    emEnvio.current.add(slot);
    reservadosRef.current.add(slot);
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
      registrar(slot, await enviarProva(foto, { vinculo, aluno: nome }), envioId);
    } catch (e) {
      falhar(slot, e instanceof Error ? e.message : String(e), envioId, true);
    } finally {
      emEnvio.current.delete(slot);
      reservadosRef.current.delete(slot);
    }
  }, [marcarEnviando, registrar, falhar, proximoSemFoto]);

  const fila = useRef<Blob[]>([]);
  const filaRodando = useRef(false);
  const enviarFotos = useCallback(async (fotos: Blob[]) => {
    fila.current.push(...fotos);
    setNaFila(fila.current.length);
    if (filaRodando.current) return;
    filaRodando.current = true;
    try {
      while (fila.current.length) {
        const foto = fila.current.shift()!;
        setNaFila(fila.current.length);
        await enviarFoto(foto);
      }
    } finally {
      filaRodando.current = false;
      setNaFila(0);
    }
  }, [enviarFoto]);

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
    if (!envio || envio.correcao.pendente || statusRef.current[envio.aluno.id] === "pronta") return;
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
    if (corrigindoRef.current || loteRef.current || !enviosRef.current.some((e) => !e.correcao.pendente && statusRef.current[e.aluno.id] !== "pronta")) return;
    loteRef.current = true;
    turmaIniciadaRef.current = true;
    setTurmaIniciada(true);
    setLoteAtivo(true);
    void (async () => {
      try {
        for (const envio of enviosRef.current) {
          if (!envio.correcao.pendente && statusRef.current[envio.aluno.id] !== "pronta") await corrigirProva(envio.id);
        }
      } finally { loteRef.current = false; setLoteAtivo(false); }
    })();
  }, [corrigirProva]);

  const reset = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    turmaIniciadaRef.current = false;
    const inicio = semeadas();
    statusRef.current = inicio.status;
    setStatus(inicio.status);
    setProntos([]);
    enviosRef.current = inicio.envios;
    setEnvios(inicio.envios);
    reservadosRef.current.clear();
    corrigindoRef.current = false;
    setCorrigindoId(null);
    setInicioEm(undefined);
    setLoteAtivo(false);
    loteRef.current = false;
    setUltimo(null);
    setChegou(null);
    setTurmaIniciada(false);
    reaisRef.current = inicio.reais;
    setReais(inicio.reais);
    setFotos(inicio.fotos);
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
  }, []);

  // celular (mesmo navegador, outra aba) → desktop
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CAPTURE_CHANNEL);
    ch.onmessage = (ev: MessageEvent) => {
      const m = ev.data as Partial<MensagemCaptura> & { aluno?: string };
      if (m.tipo === "enviando") {
        // O celular manda sempre o aluno ao vivo: se ele já tem prova, a foto vai para o próximo sem foto.
        const pedido = m.aluno && m.aluno !== LIVE_STUDENT_ID ? m.aluno : undefined;
        const ocupadoLive = enviosRef.current.some((e) => e.aluno.id === LIVE_STUDENT_ID);
        const destino = pedido ?? (ocupadoLive ? proximoSemFoto() : null) ?? LIVE_STUDENT_ID;
        if (typeof m.envioId !== "string") return;
        if (!STUDENT[destino] && !TURMA_ROSTER.some((a) => a.id === destino)) return;
        destinoDoEnvio.current[m.envioId] = destino;
        selecaoExplicitaPorSlot.current[destino] = undefined;
        marcarEnviando(destino, m.envioId);
      } else if (m.tipo === "pronta") {
        const destino = (typeof m.envioId === "string" && destinoDoEnvio.current[m.envioId]) || m.aluno || LIVE_STUDENT_ID;
        if (typeof m.envioId === "string" && m.correcao) registrar(destino, m.correcao, m.envioId);
      } else if (m.tipo === "erro") {
        const destino = (typeof m.envioId === "string" && destinoDoEnvio.current[m.envioId]) || m.aluno || LIVE_STUDENT_ID;
        if (typeof m.envioId === "string" && typeof m.erro === "string") falhar(destino, m.erro, m.envioId);
      } else if (!m.tipo) {
        receber();
      }
    };
    return () => ch.close();
  }, [receber, marcarEnviando, registrar, falhar, proximoSemFoto]);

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
    () => ({ status, envios, corrigindoId, inicioEm, loteAtivo, idParaReenviar, corrigirProva, prontos, ultimo, chegou, turmaIniciada, reais, fotos, erroEnvio, podeReenviar, enviarFoto, enviarFotos, naFila, tentarDeNovo, receber, corrigirTurma, reset }),
    [status, envios, corrigindoId, inicioEm, loteAtivo, idParaReenviar, corrigirProva, prontos, ultimo, chegou, turmaIniciada, reais, fotos, erroEnvio, podeReenviar, enviarFoto, enviarFotos, naFila, tentarDeNovo, receber, corrigirTurma, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDemo precisa estar dentro de <DemoProvider>");
  return v;
}
