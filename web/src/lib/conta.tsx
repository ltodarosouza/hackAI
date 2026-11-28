"use client";

/* ==================================================================
   Conta do professor.
   Login pelo Supabase Auth; nome e turmas ficam na API (/api/conta,
   gravados no Supabase). O localStorage é só uma cópia local.
   Sem Supabase configurado no front, cai no modo demo (só navegador).
   As turmas guardam só o NOME. Os alunos de cada turma surgem
   conforme as provas são fotografadas e atribuídas a um aluno.
   ================================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { PROVA, TURMA_ROSTER } from "./data";
import { cabecalhoAuth, supabase } from "./supabase";

export type Turma = { id: string; nome: string };
export type Conta = { email: string; nome: string; turmas: Turma[] };

type ContaState = {
  conta: Conta | null;
  /** false até ler o armazenamento local (evita piscar a tela de login) */
  pronto: boolean;
  /** Entra (ou cria a conta, com `criar`). Devolve a mensagem de erro, ou null se deu certo. */
  entrar: (email: string, senha: string, criar?: boolean) => Promise<string | null>;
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

/** conta guardada neste navegador (cópia local), se for do mesmo e-mail */
function contaLocal(email?: string): Conta | null {
  try {
    const raw = localStorage.getItem(KEY);
    const c = raw ? (JSON.parse(raw) as Conta) : null;
    return c && (!email || c.email === email) ? c : null;
  } catch {
    return null;
  }
}

async function enviarConta(c: Conta) {
  try {
    await fetch("/api/conta", { method: "PUT", headers: { "Content-Type": "application/json", ...(await cabecalhoAuth()) }, body: JSON.stringify(c) });
  } catch (e) {
    console.error("Não consegui salvar a conta", e);
  }
}

/** Conta do usuário logado: a da API; na primeira vez, nasce do e-mail (aproveitando as turmas deste navegador). */
async function carregarConta(email: string): Promise<Conta> {
  try {
    const res = await fetch("/api/conta", { cache: "no-store", headers: await cabecalhoAuth() });
    if (res.ok) return (await res.json()) as Conta;
    if (res.status === 404) {
      const nova: Conta = { email, nome: nomeDoEmail(email), turmas: contaLocal(email)?.turmas ?? [] };
      await enviarConta(nova);
      return nova;
    }
  } catch {}
  // API fora do ar: segue com a cópia local para não travar o login
  return contaLocal(email) ?? { email, nome: nomeDoEmail(email), turmas: [] };
}

const traduzirErro = (msg: string) =>
  /invalid login credentials/i.test(msg)
    ? "E-mail ou senha incorretos."
    : /already registered|already exists/i.test(msg)
      ? "Este e-mail já tem conta. Use Entrar."
      : /email not confirmed/i.test(msg)
        ? "Confirme o e-mail pelo link que enviamos antes de entrar."
        : /password/i.test(msg)
          ? "Senha fraca: use pelo menos 6 caracteres."
          : msg;

export function ContaProvider({ children }: { children: React.ReactNode }) {
  const [conta, setConta] = useState<Conta | null>(null);
  const [pronto, setPronto] = useState(false);

  const guardarLocal = (c: Conta | null) => {
    try {
      if (c) localStorage.setItem(KEY, JSON.stringify(c));
      else localStorage.removeItem(KEY);
    } catch {}
  };

  useEffect(() => {
    if (!supabase) {
      setConta(contaLocal());
      setPronto(true);
      return;
    }
    let vivo = true;
    supabase.auth.getSession().then(async ({ data }) => {
      const email = data.session?.user.email;
      const c = email ? await carregarConta(email) : null;
      if (!vivo) return;
      setConta(c);
      guardarLocal(c);
      setPronto(true);
    });
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_OUT") {
        setConta(null);
        guardarLocal(null);
      }
    });
    return () => {
      vivo = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const salvar = useCallback((c: Conta | null) => {
    setConta(c);
    guardarLocal(c);
    if (c && supabase) void enviarConta(c);
  }, []);

  const entrar = useCallback(
    async (email: string, senha: string, criar = false) => {
      if (!supabase) {
        // demo: qualquer e-mail/senha válidos entram; mesma conta de antes mantém as turmas
        const anterior = conta?.email === email ? conta : null;
        salvar({ email, nome: nomeDoEmail(email), turmas: anterior?.turmas ?? [] });
        return null;
      }
      const r = criar
        ? await supabase.auth.signUp({ email, password: senha })
        : await supabase.auth.signInWithPassword({ email, password: senha });
      if (r.error) return traduzirErro(r.error.message);
      if (!r.data.session) return "Enviamos um link de confirmação para o seu e-mail. Confirme e depois entre.";
      const c = await carregarConta(email);
      setConta(c);
      guardarLocal(c);
      return null;
    },
    [conta, salvar],
  );

  const sair = useCallback(() => {
    if (supabase) void supabase.auth.signOut();
    setConta(null);
    guardarLocal(null);
  }, []);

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
