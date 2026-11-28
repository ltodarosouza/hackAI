"use client";

/* ==================================================================
   Conta do professor (demo, só no navegador).
   Com backend: POST /login → sessão; GET/POST /turmas.
   As turmas guardam só o NOME. Os alunos de cada turma surgem
   conforme as provas são fotografadas e atribuídas a um aluno.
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
  definirTurmas: (nomes: string[]) => void;
  adicionarTurma: (nome: string) => Turma | null;
};

const KEY = "raiz-conta";
const Ctx = createContext<ContaState | null>(null);

export const turmaId = (nome: string) =>
  nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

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
      if (raw) setConta(JSON.parse(raw));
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
      // mesma conta de antes? mantém as turmas
      const anterior = conta?.email === email ? conta : null;
      salvar({ email, nome: nomeDoEmail(email), turmas: anterior?.turmas ?? [] });
    },
    [conta, salvar],
  );

  const sair = useCallback(() => salvar(null), [salvar]);

  const definirTurmas = useCallback(
    (nomes: string[]) => {
      if (!conta) return;
      salvar({ ...conta, turmas: nomes.map((nome) => ({ id: turmaId(nome), nome })) });
    },
    [conta, salvar],
  );

  const adicionarTurma = useCallback(
    (nome: string) => {
      if (!conta) return null;
      const t = { id: turmaId(nome), nome: nome.trim() };
      if (!t.id || conta.turmas.some((x) => x.id === t.id)) return null;
      salvar({ ...conta, turmas: [...conta.turmas, t] });
      return t;
    },
    [conta, salvar],
  );

  const value = useMemo(
    () => ({ conta, pronto, entrar, sair, definirTurmas, adicionarTurma }),
    [conta, pronto, entrar, sair, definirTurmas, adicionarTurma],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useConta() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useConta precisa estar dentro de <ContaProvider>");
  return v;
}
