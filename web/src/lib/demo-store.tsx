"use client";

/* ==================================================================
   Estado da demo: a prova do aluno ao vivo recebe correção real via POST
   /api/provas; o restante da turma continua simulado no front.
   ================================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LIVE_STUDENT_ID, STUDENTS } from "./data";
import { STUDENT, type Student } from "./data";
import { enviarProva, urlResultado, type CorrecaoProva } from "./api";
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
  erroEnvio: string | null;
  podeReenviar: boolean;
  enviarFoto: (foto: Blob, id?: string) => Promise<void>;
  tentarDeNovo: () => void;
  receber: (id?: string) => void;
  corrigirTurma: () => void;
  reset: () => void;
};

const Ctx = createContext<DemoState | null>(null);

export const CAPTURE_CHANNEL = "raiz-captura";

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
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [podeReenviar, setPodeReenviar] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const turmaIniciadaRef = useRef(false);
  const emEnvio = useRef(new Set<string>());
  const ultimoEnvio = useRef<Record<string, string>>({});
  const ultimaFoto = useRef<Record<string, Blob>>({});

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
    statusRef.current = { ...statusRef.current, [id]: "lendo" };
    setStatus((s) => ({ ...s, [id]: "lendo" }));
    setChegou(id);
    setErroEnvio(null);
    setPodeReenviar(false);
  }, []);

  const registrar = useCallback((id: string, c: CorrecaoProva, envioId: string) => {
    if (ultimoEnvio.current[id] !== envioId) return;
    const aluno = paraAluno(c, STUDENT[id]);
    const novasReais = { ...reaisRef.current, [id]: aluno };
    reaisRef.current = novasReais;
    setReais(novasReais);
    setFotos((f) => ({ ...f, [id]: urlResultado(c.imagem.arquivo) }));
    statusRef.current = { ...statusRef.current, [id]: "pronta" };
    setStatus((s) => ({ ...s, [id]: "pronta" }));
    setProntos((p) => (p.includes(id) ? p : [...p, id]));
    setUltimo(id);
    setErroEnvio(null);
    setPodeReenviar(false);
  }, []);

  const falhar = useCallback((id: string, msg: string, envioId: string, permitirReenvio = false) => {
    if (ultimoEnvio.current[id] !== envioId) return;
    const proximo = reaisRef.current[id] ? "pronta" : "aguardando";
    statusRef.current = { ...statusRef.current, [id]: proximo };
    setStatus((s) => ({ ...s, [id]: proximo }));
    setErroEnvio(msg);
    setPodeReenviar(permitirReenvio && id === LIVE_STUDENT_ID);
  }, []);

  const enviarFoto = useCallback(async (foto: Blob, id: string = LIVE_STUDENT_ID) => {
    if (!STUDENT[id] || emEnvio.current.has(id)) return;
    ultimaFoto.current[id] = foto;
    emEnvio.current.add(id);
    const envioId = novoEnvioId();
    marcarEnviando(id, envioId);
    try {
      registrar(id, await enviarProva(foto), envioId);
    } catch (e) {
      falhar(id, e instanceof Error ? e.message : String(e), envioId, true);
    } finally {
      emEnvio.current.delete(id);
    }
  }, [marcarEnviando, registrar, falhar]);

  const tentarDeNovo = useCallback(() => {
    const foto = ultimaFoto.current[LIVE_STUDENT_ID];
    if (podeReenviar && foto) void enviarFoto(foto, LIVE_STUDENT_ID);
  }, [enviarFoto, podeReenviar]);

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
    setErroEnvio(null);
    setPodeReenviar(false);
    ultimoEnvio.current = {};
    ultimaFoto.current = {};
  }, []);

  // celular (mesmo navegador, outra aba) → desktop
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CAPTURE_CHANNEL);
    ch.onmessage = (ev: MessageEvent) => {
      const m = ev.data as Partial<MensagemCaptura> & { aluno?: string };
      const id = m.aluno ?? LIVE_STUDENT_ID;
      if (m.tipo === "enviando") {
        if (STUDENT[id]) marcarEnviando(id, typeof m.envioId === "string" ? m.envioId : novoEnvioId());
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
    () => ({ status, prontos, ultimo, chegou, turmaIniciada, reais, fotos, erroEnvio, podeReenviar, enviarFoto, tentarDeNovo, receber, corrigirTurma, reset }),
    [status, prontos, ultimo, chegou, turmaIniciada, reais, fotos, erroEnvio, podeReenviar, enviarFoto, tentarDeNovo, receber, corrigirTurma, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDemo precisa estar dentro de <DemoProvider>");
  return v;
}
