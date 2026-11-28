"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { useConta } from "@/lib/conta";
import { Logo } from "@/components/sidebar";
import { Button, cx, softSpring } from "@/components/ui";

const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const router = useRouter();
  const { conta, pronto, entrar } = useConta();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [tocado, setTocado] = useState({ email: false, senha: false });
  const [enviando, setEnviando] = useState(false);

  // já entrou? segue em frente
  useEffect(() => {
    if (pronto && conta && !enviando) router.replace(conta.turmas.length ? "/" : "/bem-vindo");
  }, [pronto, conta, enviando, router]);

  const erroEmail = tocado.email && !EMAIL_OK.test(email) ? "Digite um e-mail válido" : null;
  const erroSenha = tocado.senha && senha.length < 6 ? "A senha tem pelo menos 6 caracteres" : null;
  const valido = EMAIL_OK.test(email) && senha.length >= 6;

  const [erro, setErro] = useState<string | null>(null);
  const [criar, setCriar] = useState(false);

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTocado({ email: true, senha: true });
    if (!valido) return;
    const emailLimpo = email.trim().toLowerCase();
    setErro(null);
    setEnviando(true);
    const falha = await entrar(emailLimpo, senha, criar);
    setEnviando(false);
    // deu certo: o efeito acima leva para "/" ou para "/bem-vindo", conforme a conta já tenha turmas
    if (falha) setErro(falha);
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* lado da marca: a metáfora do caderno */}
      <aside className="dotgrid relative hidden overflow-hidden border-r border-line bg-paper-deep/60 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Logo />
        <FolhaCorrigida />
        <p className="max-w-[420px] font-display text-[28px] font-medium leading-tight tracking-tight text-ink">
          Não só o que o aluno errou.
          <span className="text-ink-soft"> Por que ele errou, até a habilidade que falta.</span>
        </p>
      </aside>

      {/* formulário */}
      <main className="flex flex-col px-6 py-8 md:px-12">
        <div className="lg:hidden">
          <Logo />
        </div>

        <motion.form
          onSubmit={enviar}
          noValidate
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={softSpring}
          className="m-auto w-full max-w-[380px] py-10"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">{criar ? "Criar conta" : "Entrar"}</p>
          <h1 className="mt-1 font-display text-[34px] font-medium leading-tight tracking-tight">{criar ? "Comece por aqui." : "Bom te ver por aqui."}</h1>
          <p className="mt-2 text-sm text-ink-soft">
            {criar ? "Use o e-mail da escola e escolha uma senha." : "Use o e-mail da escola para acessar suas turmas e avaliações."}
          </p>

          <Campo label="E-mail" erro={erroEmail}>
            <input
              type="email"
              autoComplete="email"
              inputMode="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => email.trim() && setTocado((t) => ({ ...t, email: true }))}
              placeholder="voce@escola.edu.br"
              aria-invalid={!!erroEmail}
              className={inputCls(!!erroEmail)}
            />
          </Campo>

          <Campo
            label="Senha"
            erro={erroSenha}
            extra={
              criar ? undefined : (
                <button type="button" className="text-xs font-semibold text-brand hover:underline">
                  Esqueci a senha
                </button>
              )
            }
          >
            <div className="relative">
              <input
                type={ver ? "text" : "password"}
                autoComplete={criar ? "new-password" : "current-password"}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                onBlur={() => senha && setTocado((t) => ({ ...t, senha: true }))}
                placeholder="••••••••"
                aria-invalid={!!erroSenha}
                className={cx(inputCls(!!erroSenha), "pr-12")}
              />
              <button
                type="button"
                onClick={() => setVer((v) => !v)}
                aria-label={ver ? "Esconder senha" : "Mostrar senha"}
                className="absolute right-0 top-0 grid h-full w-12 place-items-center text-ink-faint hover:text-ink"
              >
                {ver ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </Campo>

          {erro && (
            <p role="alert" className="mt-6 text-sm text-pen">
              {erro}
            </p>
          )}

          <Button type="submit" variant="primary" disabled={enviando} className="mt-8 w-full justify-center py-3.5 disabled:opacity-70">
            {enviando ? <Loader2 size={17} className="animate-spin" /> : null}
            {enviando ? (criar ? "Criando…" : "Entrando…") : criar ? "Criar conta" : "Entrar"}
            {!enviando && <ArrowRight size={16} />}
          </Button>

          <p className="mt-6 text-center text-sm text-ink-soft">
            {criar ? "Já tem conta? " : "Primeira vez? "}
            <button
              type="button"
              onClick={() => {
                setCriar((c) => !c);
                setErro(null);
              }}
              disabled={enviando}
              className="font-semibold text-brand hover:underline"
            >
              {criar ? "Entrar" : "Criar conta"}
            </button>
          </p>
        </motion.form>

        <p className="text-center text-xs text-ink-faint">As provas e os dados dos alunos ficam visíveis só para você.</p>
      </main>
    </div>
  );
}

const inputCls = (erro: boolean) =>
  cx(
    "h-12 w-full rounded-xl border bg-surface px-4 text-[15px] text-ink outline-none transition-colors placeholder:text-ink-faint",
    "focus:border-brand focus:ring-4 focus:ring-brand-soft",
    erro ? "border-pen" : "border-line hover:border-line-strong",
  );

function Campo({
  label,
  erro,
  extra,
  children,
}: {
  label: string;
  erro: string | null;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="mt-6 block">
      <span className="mb-1.5 flex items-center justify-between text-sm font-medium">
        {label}
        {extra}
      </span>
      {children}
      {erro && (
        <motion.span initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-1.5 block text-xs font-medium text-pen">
          {erro}
        </motion.span>
      )}
    </label>
  );
}

/** uma linha de prova corrigida: o erro circulado e a raiz anotada na margem */
function FolhaCorrigida() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, rotate: -3 }}
      animate={{ opacity: 1, y: 0, rotate: -2 }}
      transition={{ type: "spring", stiffness: 160, damping: 22, delay: 0.1 }}
      className="ruled relative mx-auto w-full max-w-[460px] rounded-[6px] px-8 py-7"
      style={{ boxShadow: "var(--shadow-paper)" }}
    >
      <p className="text-[13px] font-medium text-ink">
        <b>2)</b> Simplifique: −2(x − 3) + 4x
      </p>
      <div className="mt-2 flex items-start justify-between gap-4">
        <div>
          <div className="relative w-fit">
            <p className="font-hand text-[26px] leading-[34px] text-[#2f3554]">−2x − 6 + 4x</p>
            <svg className="pointer-events-none absolute -inset-x-3 -inset-y-1 h-[calc(100%+8px)] w-[calc(100%+24px)] overflow-visible" viewBox="0 0 100 40" preserveAspectRatio="none">
              <motion.path
                d="M 10 22 C 6 8, 70 2, 92 12 C 102 18, 96 34, 60 37 C 30 39, 2 34, 4 22 C 5 14, 22 8, 34 7"
                fill="none"
                stroke="var(--color-pen)"
                strokeWidth={2.4}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 0.8, duration: 0.65, ease: [0.65, 0, 0.35, 1] }}
              />
            </svg>
          </div>
          <p className="font-hand text-[26px] leading-[34px] text-[#2f3554]">= 2x − 6</p>
        </div>
        <motion.p
          initial={{ opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 1.4, ...softSpring }}
          className="w-[150px] font-hand text-[21px] leading-[1.05] text-pen"
        >
          ↳ multiplicação de inteiros
          <span className="block text-[17px] opacity-80">7º ano · raiz</span>
        </motion.p>
      </div>
    </motion.div>
  );
}
