"use client";

/* ==================================================================
   Conta do professor (demo, só no navegador).
   Dados fixos (mock): existe UMA turma só, com 5 alunos fixos
   (ver TURMA_ROSTER em data.ts). Não há criação de turma.
   ================================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { PROVA, TURMA_ROSTER } from "./data";

export type Turma = { id: string; nome: string };
export type Conta = { email: string; nome: string; turmas: Turma[] };

type ContaState = {
  conta: Conta | null;
  /** false até ler o armazenamento local (evita piscar a tela de login) */
  pronto: boolean;
  entrar: (email: string) => void;
  sair: () => void;
};

const KEY = "raiz-conta";
const Ctx = createContext<ContaState | null>(null);

export const turmaId = (nome: string) =>
  nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

/** a única turma da demo */
export const TURMA_FIXA: Turma = { id: turmaId(PROVA.turma), nome: PROVA.turma };

/** "ana.lucia@escola.br" → "Ana Lucia" */
const nomeDoEmail = (email: string) =>
  email
    .split("@")[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join(" ");

/** quantos alunos a turma já conhece (só a turma da demo tem provas) */
export const alunosDaTurma = (t: Turma) => (t.nome === PROVA.turma ? TURMA_ROSTER.length : 0);

export function ContaProvider({ children }: { children: React.ReactNode }) {
  const [conta, setConta] = useState<Conta | null>(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setConta({ ...JSON.parse(raw), turmas: [TURMA_FIXA] });
    } catch {}
    setPronto(true);
  }, []);

  const salvar = useCallback((c: Conta | null) => {
    setConta(c);
    try {
      if (c) localStorage.setItem(KEY, JSON.stringify(c));
      else localStorage.removeItem(KEY);
    } catch {}
  }, []);

  const entrar = useCallback(
    (email: string) => {
      salvar({ email, nome: nomeDoEmail(email), turmas: [TURMA_FIXA] });
    },
    [salvar],
  );

  const sair = useCallback(() => salvar(null), [salvar]);

  const value = useMemo(
    () => ({ conta, pronto, entrar, sair }),
    [conta, pronto, entrar, sair],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConta() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useConta precisa estar dentro de <ContaProvider>");
  return v;
}
