"use client";

/* ==================================================================
   Estado da demo (simulado no front).
   Quando o backend existir, troque as funções `simulate*` por
   eventos SSE: prova_recebida → prova_lida → diagnostico_pronto.
   ================================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LIVE_STUDENT_ID, STUDENTS } from "./data";

export type ExamStatus = "aguardando" | "recebida" | "lendo" | "corrigindo" | "pronta";

type DemoState = {
  status: Record<string, ExamStatus>;
  /** ids prontos, na ordem em que ficaram prontos */
  prontos: string[];
  /** id que acabou de ficar pronto (para pulsos no mapa) */
  ultimo: string | null;
  /** id recém-chegado pelo celular (para a animação de "voo") */
  chegou: string | null;
  turmaIniciada: boolean;
  receber: (id?: string) => void;
  corrigirTurma: () => void;
  reset: () => void;
};

const Ctx = createContext<DemoState | null>(null);

export const CAPTURE_CHANNEL = "raiz-captura";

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
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const turmaIniciadaRef = useRef(false);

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
  }, []);

  // celular (mesmo navegador, outra aba) → desktop
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CAPTURE_CHANNEL);
    ch.onmessage = () => receber();
    return () => ch.close();
  }, [receber]);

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
    () => ({ status, prontos, ultimo, chegou, turmaIniciada, receber, corrigirTurma, reset }),
    [status, prontos, ultimo, chegou, turmaIniciada, receber, corrigirTurma, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDemo precisa estar dentro de <DemoProvider>");
  return v;
}
