"use client";

/* ==================================================================
   Estado da demo: a prova do aluno ao vivo recebe correção real via POST
   /api/provas; o restante da turma continua simulado no front.
   ================================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LIVE_STUDENT_ID, PROVA, STUDENTS, TURMA_ROSTER } from "./data";
import { STUDENT, type Student } from "./data";
import { aoGuardarFotos, enviarProva, garantirVinculo, retirarFotosPendentes, urlResultado, type AvaliacaoDemo, type CorrecaoProva } from "./api";
import { paraAluno } from "./adaptar";

export type ExamStatus = "aguardando" | "recebida" | "lendo" | "corrigindo" | "pronta";

export type MensagemCaptura =
  | { tipo: "enviando"; aluno: string; envioId: string }
  | { tipo: "pronta"; aluno: string; envioId: string; correcao: CorrecaoProva }
  | { tipo: "erro"; aluno: string; envioId: string; erro: string };

type DemoState = {
  status: Record<string, ExamStatus>;
  /** ids prontos, na ordem em que ficaram prontos */
  prontos: string[];
  /** id que acabou de ficar pronto (para pulsos no mapa) */
  ultimo: string | null;
  /** id recém-chegado pelo celular (para a animação de "voo") */
  chegou: string | null;
  turmaIniciada: boolean;
  reais: Record<string, Student>;
  fotos: Record<string, string>;
  /** correção que o backend devolveu para cada aluno (caixas das linhas na foto) */
  correcoes: Record<string, CorrecaoProva>;
  erroEnvio: string | null;
  /** Foto salva na plataforma, mas sem correção (ex.: backend sem chave da IA). */
  avisoEnvio: string | null;
  podeReenviar: boolean;
  idParaReenviar: string | null;
  enviarFoto: (foto: Blob, id?: string) => Promise<void>;
  /** envia várias fotos, uma de cada vez */
  enviarFotos: (fotos: Blob[]) => Promise<void>;
  /** quantas fotos ainda esperam na fila de envio */
  naFila: number;
  tentarDeNovo: (id?: string) => void;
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
  const parecidos = STUDENTS.filter((s) => {
    const m = normalizar(s.nome);
    return m.startsWith(n + " ") || n.startsWith(m + " ");
  });
  return parecidos.length === 1 ? parecidos[0].id : null;
}

function alunoBase(id: string): Student | undefined {
  const existente = STUDENT[id];
  if (existente) return existente;
  const roster = TURMA_ROSTER.find((aluno) => aluno.id === id);
  return roster ? { ...roster, nota: 0, respostas: [], raiz: null, tipo: "domina" } : undefined;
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

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Record<string, ExamStatus>>(initialStatus);
  const [prontos, setProntos] = useState<string[]>([]);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [chegou, setChegou] = useState<string | null>(null);
  const [turmaIniciada, setTurmaIniciada] = useState(false);
  const [reais, setReais] = useState<Record<string, Student>>({});
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [correcoes, setCorrecoes] = useState<Record<string, CorrecaoProva>>({});
  /** provas do backend que já estão na tela (enviadas daqui ou já importadas) */
  const provasVistas = useRef(new Set<string>());
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [avisoEnvio, setAvisoEnvio] = useState<string | null>(null);
  const [podeReenviar, setPodeReenviar] = useState(false);
  const [idParaReenviar, setIdParaReenviar] = useState<string | null>(null);
  const [naFila, setNaFila] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const turmaIniciadaRef = useRef(false);
  const emEnvio = useRef(new Set<string>());
  const ultimoEnvio = useRef<Record<string, string>>({});
  const ultimaFoto = useRef<Record<string, Blob>>({});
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
    statusRef.current = { ...statusRef.current, [id]: "lendo" };
    setStatus((s) => ({ ...s, [id]: "lendo" }));
    setChegou(id);
    setErroEnvio(null);
    setAvisoEnvio(null);
    setPodeReenviar(false);
    setIdParaReenviar(null);
  }, []);

  const registrar = useCallback((slot: string, c: CorrecaoProva, envioId: string) => {
    if (ultimoEnvio.current[slot] !== envioId) return;
    provasVistas.current.add(c.id);
    if (c.pendente) {
      // A foto entrou na plataforma, mas não foi corrigida: fica como recebida.
      const volta = reaisRef.current[slot] ? "pronta" : "recebida";
      statusRef.current = { ...statusRef.current, [slot]: volta };
      setStatus((s) => ({ ...s, [slot]: volta }));
      setFotos((f) => ({ ...f, [slot]: urlResultado(c.imagem.arquivo) }));
      setCorrecoes((m) => ({ ...m, [slot]: c }));
      setChegou(slot);
      setErroEnvio(null);
      setAvisoEnvio(`Foto salva na plataforma, aguardando correção. ${c.pendente}`);
      setPodeReenviar(false);
      setIdParaReenviar(null);
      return;
    }
    // A leitura do cabeçalho pode mover a prova para o aluno identificado, como no fluxo da fila.
    const id = alunoPeloNome(c.leitura.aluno) ?? slot;
    if (id !== slot) {
      const volta = antesDoEnvio.current[slot] ?? "aguardando";
      statusRef.current = { ...statusRef.current, [slot]: volta };
      setStatus((s) => ({ ...s, [slot]: volta }));
      delete ultimoEnvio.current[slot];
      ultimoEnvio.current[id] = envioId;
      setChegou(id);
    }
    const base = alunoBase(id);
    if (!base) return;
    const aluno = paraAluno(c, base);
    const novasReais = { ...reaisRef.current, [id]: aluno };
    reaisRef.current = novasReais;
    setReais(novasReais);
    setFotos((f) => ({ ...f, [id]: urlResultado(c.imagem.arquivo) }));
    setCorrecoes((m) => ({ ...m, [id]: c }));
    statusRef.current = { ...statusRef.current, [id]: "pronta" };
    setStatus((s) => ({ ...s, [id]: "pronta" }));
    setProntos((p) => (p.includes(id) ? p : [...p, id]));
    setUltimo(id);
    setErroEnvio(null);
    setAvisoEnvio(null);
    setPodeReenviar(false);
    setIdParaReenviar(null);
  }, []);

  const falhar = useCallback((id: string, msg: string, envioId: string, permitirReenvio = false) => {
    if (ultimoEnvio.current[id] !== envioId) return;
    const proximo = reaisRef.current[id] ? "pronta" : antesDoEnvio.current[id] ?? "aguardando";
    statusRef.current = { ...statusRef.current, [id]: proximo };
    setStatus((s) => ({ ...s, [id]: proximo }));
    setErroEnvio(msg);
    setPodeReenviar(permitirReenvio);
    setIdParaReenviar(permitirReenvio ? id : null);
  }, []);

  const enviarFoto = useCallback(async (foto: Blob, id?: string) => {
    const slot = id ?? LIVE_STUDENT_ID;
    if (!alunoBase(slot) || emEnvio.current.has(slot)) return;
    ultimaFoto.current[slot] = foto;
    emEnvio.current.add(slot);
    const envioId = novoEnvioId();
    marcarEnviando(slot, envioId);
    try {
      const vinculo = await garantirVinculo(AVALIACAO_DEMO);
      registrar(slot, await enviarProva(foto, { vinculo }), envioId);
    } catch (e) {
      falhar(slot, e instanceof Error ? e.message : String(e), envioId, true);
    } finally {
      emEnvio.current.delete(slot);
    }
  }, [marcarEnviando, registrar, falhar]);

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

  // fotos escolhidas no modal de nova avaliação: as de antes de abrir esta tela e as que chegarem depois
  useEffect(() => {
    const consumir = () => {
      const pendentes = retirarFotosPendentes();
      if (pendentes.length) void enviarFotos(pendentes);
    };
    consumir();
    return aoGuardarFotos(consumir);
  }, [enviarFotos]);

  // provas que chegam por outro aparelho (celular pelo QR): o backend é a fonte, então consultamos a avaliação
  useEffect(() => {
    let parar = false;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const importar = (c: CorrecaoProva) => {
      const slot = alunoPeloNome(c.leitura.aluno) ?? alunoPeloNome(c.aluno) ?? LIVE_STUDENT_ID;
      if (!alunoBase(slot)) return;
      const envioId = novoEnvioId();
      const atual = statusRef.current[slot];
      if (atual !== "lendo") antesDoEnvio.current[slot] = reaisRef.current[slot] ? "pronta" : atual ?? "aguardando";
      ultimoEnvio.current[slot] = envioId;
      registrar(slot, c, envioId);
    };
    const consultar = async () => {
      try {
        const vinculo = await garantirVinculo(AVALIACAO_DEMO);
        if (!vinculo || parar) return;
        const res = await fetch(`/api/avaliacoes/${encodeURIComponent(vinculo.avaliacaoId)}`, { cache: "no-store" });
        if (!res.ok) return;
        const av = (await res.json()) as { provas?: { id: string; criadaEm: string | null }[] };
        // inclui as que já estavam no backend: recarregar a página não perde as fotos
        const novas = (av.provas ?? []).filter((p) => !provasVistas.current.has(p.id));
        novas.sort((a, b) => (a.criadaEm ?? "").localeCompare(b.criadaEm ?? ""));
        for (const p of novas) {
          const r = await fetch(`/api/provas/${encodeURIComponent(p.id)}`, { cache: "no-store" });
          if (!r.ok || parar) continue;
          provasVistas.current.add(p.id);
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

  const tentarDeNovo = useCallback((id?: string) => {
    const alvo = id ?? LIVE_STUDENT_ID;
    const foto = ultimaFoto.current[alvo];
    if (podeReenviar && idParaReenviar === alvo && foto) void enviarFoto(foto, id);
  }, [enviarFoto, podeReenviar, idParaReenviar]);

  const receber = useCallback(
    (id: string = LIVE_STUDENT_ID) => {
      if (statusRef.current[id] !== "aguardando") return;
      statusRef.current = { ...statusRef.current, [id]: "recebida" };
      setStatus((s) => ({ ...s, [id]: "recebida" }));
      setChegou(id);
      later(400, () => processar(id, 0));
    },
    [processar],
  );

  const corrigirTurma = useCallback(() => {
    if (turmaIniciadaRef.current) return;
    turmaIniciadaRef.current = true;
    setTurmaIniciada(true);
    let i = 0;
    STUDENTS.forEach((st) => {
      if (statusRef.current[st.id] === "recebida") processar(st.id, 600 + i++ * 950, true);
    });
  }, [processar]);

  const reset = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    turmaIniciadaRef.current = false;
    statusRef.current = initialStatus();
    setStatus(statusRef.current);
    setProntos([]);
    setUltimo(null);
    setChegou(null);
    setTurmaIniciada(false);
    reaisRef.current = {};
    setReais({});
    setFotos({});
    setCorrecoes({});
    setErroEnvio(null);
    setAvisoEnvio(null);
    setPodeReenviar(false);
    setIdParaReenviar(null);
    ultimoEnvio.current = {};
    ultimaFoto.current = {};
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
      const id = m.aluno ?? LIVE_STUDENT_ID;
      if (m.tipo === "enviando") {
        if (alunoBase(id)) marcarEnviando(id, typeof m.envioId === "string" ? m.envioId : novoEnvioId());
      } else if (m.tipo === "pronta") {
        if (alunoBase(id) && typeof m.envioId === "string" && m.correcao) registrar(id, m.correcao, m.envioId);
      } else if (m.tipo === "erro") {
        if (alunoBase(id) && typeof m.envioId === "string" && typeof m.erro === "string") falhar(id, m.erro, m.envioId);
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
    () => ({ status, prontos, ultimo, chegou, turmaIniciada, reais, fotos, correcoes, erroEnvio, avisoEnvio, podeReenviar, idParaReenviar, enviarFoto, enviarFotos, naFila, tentarDeNovo, receber, corrigirTurma, reset }),
    [status, prontos, ultimo, chegou, turmaIniciada, reais, fotos, correcoes, erroEnvio, avisoEnvio, podeReenviar, idParaReenviar, enviarFoto, enviarFotos, naFila, tentarDeNovo, receber, corrigirTurma, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDemo precisa estar dentro de <DemoProvider>");
  return v;
}
