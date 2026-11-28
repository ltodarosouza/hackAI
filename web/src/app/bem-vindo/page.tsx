"use client";

/* Primeiro acesso: o professor cria as turmas, só com o nome.
   Os alunos entram depois, conforme as provas são fotografadas. */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Camera, Plus, X } from "lucide-react";
import { turmaId, useConta } from "@/lib/conta";
import { Logo } from "@/components/sidebar";
import { Button, cx, softSpring, spring } from "@/components/ui";

const SUGESTOES = ["1º A", "1º B", "2º A", "2º B", "3º A", "3º B"];

export default function BemVindo() {
  const router = useRouter();
  const { conta, pronto, definirTurmas, sair } = useConta();
  const [turmas, setTurmas] = useState<string[]>([]);
  const [texto, setTexto] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!pronto) return;
    if (!conta) router.replace("/login");
    else setTurmas(conta.turmas.map((t) => t.nome));
  }, [pronto, conta, router]);

  const tem = (nome: string) => turmas.some((t) => turmaId(t) === turmaId(nome));

  const add = (nome: string) => {
    const n = nome.trim().replace(/\s+/g, " ");
    if (!n || tem(n)) return;
    setTurmas((l) => [...l, n]);
  };
  const remover = (nome: string) => setTurmas((l) => l.filter((t) => t !== nome));

  const concluir = () => {
    definirTurmas(turmas);
    router.replace("/");
  };

  if (!pronto || !conta) return null;
  const primeiroNome = conta.nome.split(" ")[0];

  return (
    <div className="flex min-h-dvh flex-col px-6 py-8 md:px-12">
      <div className="flex items-center justify-between">
        <Logo />
        <button onClick={sair} className="rounded-full px-3 py-2 text-sm text-ink-soft hover:bg-paper-deep hover:text-ink">
          Sair
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={softSpring}
        className="m-auto w-full max-w-[560px] py-10"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Primeiro acesso</p>
        <h1 className="mt-1 font-display text-[34px] font-medium leading-tight tracking-tight">
          {primeiroNome ? `Olá, ${primeiroNome}.` : "Olá."} <span className="text-ink-soft">Quais são suas turmas?</span>
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Só o nome de cada turma. Você não precisa cadastrar alunos.
        </p>

        {/* campo + turmas adicionadas */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add(texto);
            setTexto("");
            input.current?.focus();
          }}
          className="mt-7 flex gap-2"
        >
          <input
            ref={input}
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Ex.: 2º B"
            aria-label="Nome da turma"
            className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 text-[15px] outline-none transition-colors placeholder:text-ink-faint hover:border-line-strong focus:border-brand focus:ring-4 focus:ring-brand-soft"
          />
          <Button type="submit" variant="soft" disabled={!texto.trim()} className="h-12 shrink-0 disabled:opacity-50">
            <Plus size={16} /> Adicionar
          </Button>
        </form>

        <div className="mt-4 flex flex-wrap gap-2">
          <p className="w-full text-xs text-ink-faint">Sugestões</p>
          {SUGESTOES.filter((s) => !tem(s)).map((s) => (
            <motion.button
              key={s}
              layout
              onClick={() => add(s)}
              whileTap={{ scale: 0.96 }}
              className="flex h-11 items-center gap-1.5 rounded-full border border-dashed border-line-strong px-4 text-sm text-ink-soft hover:border-ink-faint hover:text-ink"
            >
              <Plus size={14} /> {s}
            </motion.button>
          ))}
        </div>

        <div className={cx("mt-7 rounded-[22px] border border-line bg-surface p-4 transition-opacity", !turmas.length && "opacity-60")}>
          <p className="mb-3 px-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Suas turmas · <span className="tabular-nums">{turmas.length}</span>
          </p>
          {turmas.length === 0 ? (
            <p className="px-1 pb-1 text-sm text-ink-faint">Nenhuma turma ainda. Adicione acima ou toque numa sugestão.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <AnimatePresence initial={false}>
                {turmas.map((t) => (
                  <motion.span
                    key={t}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={spring}
                    className="flex h-11 items-center gap-1 rounded-full bg-ink pl-4 pr-1 font-display text-lg font-medium text-white"
                  >
                    {t}
                    <button
                      onClick={() => remover(t)}
                      aria-label={`Remover ${t}`}
                      className="grid h-9 w-9 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
                    >
                      <X size={15} />
                    </button>
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        <div className="mt-5 flex gap-3 rounded-2xl bg-paper-deep/70 p-4 text-sm leading-relaxed text-ink-soft">
          <Camera size={18} className="mt-0.5 shrink-0 text-ink" />
          <p>
            <b className="font-semibold text-ink">Os alunos entram sozinhos.</b> Quando você fotografar as provas, cada uma é atribuída a
            um aluno e a turma vai se formando.
          </p>
        </div>

        <Button variant="primary" disabled={!turmas.length} onClick={concluir} className="mt-8 w-full justify-center py-3.5 disabled:opacity-50">
          {turmas.length ? `Criar ${turmas.length} ${turmas.length === 1 ? "turma" : "turmas"}` : "Adicione ao menos uma turma"}
          {turmas.length > 0 && <ArrowRight size={16} />}
        </Button>
      </motion.div>
    </div>
  );
}
