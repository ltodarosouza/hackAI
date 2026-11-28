"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { ANTERIORES, PROGRESSO, PROVA } from "@/lib/data";
import { useConta } from "@/lib/conta";
import { cx, softSpring } from "@/components/ui";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Lista />
    </Suspense>
  );
}

/** recomeça o estado quando a sidebar troca de turma na URL */
function Lista() {
  const params = useSearchParams();
  const router = useRouter();
  const turmaId = params.get("turma");
  const criar = params.get("nova") === "1";
  // o modal já abriu: tira o "?nova=1" para recarregar a página não abrir de novo
  useEffect(() => {
    if (criar) router.replace("/avaliacoes", { scroll: false });
  }, [criar, router]);
  return <Avaliacoes key={turmaId ?? "todas"} turmaId={turmaId} criar={criar} />;
}

function Avaliacoes({ turmaId, criar }: { turmaId: string | null; criar: boolean }) {
  const turmas = useConta().conta?.turmas ?? [];
  const [turma, setTurma] = useState(turmas.find((t) => t.id === turmaId)?.nome ?? "todas");
  const anteriores = ANTERIORES.filter((a) => turma === "todas" || a.turma === turma);
  const mostrarAtual = turma === "todas" || turma === PROVA.turma;
  const base = `/avaliacao/${PROVA.id}`;

  return (
    <div className="mx-auto max-w-[920px] px-10 py-10">
      <motion.header
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0, transition: softSpring }}
        className="mb-8 flex flex-wrap items-end justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="font-display text-3xl font-medium tracking-tight">Avaliações</h1>
          <NovaAvaliacaoButton variant="primary" className="min-h-11 px-5" abrirAoCarregar={criar} />
        </div>
        <div className="flex gap-1">
          {[{ id: "todas", nome: "Todas" }, ...turmas].map((t) => {
            const val = t.id === "todas" ? "todas" : t.nome;
            return (
              <button
                key={t.id}
                onClick={() => setTurma(val)}
                className={cx(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  turma === val ? "bg-ink text-white" : "text-ink-soft hover:bg-paper-deep",
                )}
              >
                {t.nome}
              </button>
            );
          })}
        </div>
      </motion.header>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.07 } }}
        className={cx("card divide-y divide-line overflow-hidden", !mostrarAtual && anteriores.length === 0 && "hidden")}
      >
        {mostrarAtual && (
          <Link href={`${base}/correcao`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-paper-deep/50">
            <span className="w-12 font-display text-lg font-medium">{PROVA.turma}</span>
            <div className="flex-1">
              <p className="text-sm font-medium">{PROVA.titulo}</p>
              <p className="text-xs text-ink-faint">{PROVA.data}</p>
            </div>
            <span className="rounded-xl bg-amber-soft px-2.5 py-0.5 text-xs font-medium text-amber">
              Em andamento · {PROGRESSO.revisadas} de {PROGRESSO.alunos}
            </span>
            <span className="flex items-center gap-0.5 text-sm font-medium text-ink-soft">
              Continuar
            </span>
          </Link>
        )}
        {anteriores.map((a) => (
          <div key={a.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-paper-deep/50">
            <span className="w-12 font-display text-lg font-medium">{a.turma}</span>
            <div className="flex-1">
              <p className="text-sm font-medium">{a.titulo}</p>
              <p className="text-xs text-ink-faint">{a.data}</p>
            </div>
            <span className="rounded-xl bg-sage-soft px-2.5 py-0.5 text-xs font-medium text-sage">Concluída</span>
            <span className="flex items-center gap-0.5 text-sm font-medium text-ink-soft">
              Ver mapa
            </span>
          </div>
        ))}
      </motion.div>
      {!mostrarAtual && anteriores.length === 0 && <TurmaSemAvaliacao turma={turma} />}
    </div>
  );
}

/** turma sem nenhuma prova ainda: uma folha em branco na mesa e o primeiro passo */
function TurmaSemAvaliacao({ turma }: { turma: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.07 } }}
      className="flex flex-col items-center px-6 py-14 text-center"
    >
      {/* folha pautada em branco que cai na mesa, com outra por baixo */}
      <div className="relative h-[120px] w-[92px]">
        <motion.span
          initial={{ opacity: 0, rotate: -10 }}
          animate={{ opacity: 1, rotate: -6 }}
          transition={{ ...softSpring, delay: 0.25 }}
          className="ruled absolute inset-0 rounded-[4px]"
          style={{ boxShadow: "0 1px 2px rgb(10 10 10 / .12)" }}
        />
        <motion.span
          initial={{ opacity: 0, y: -30, rotate: 12 }}
          animate={{ opacity: 1, y: 0, rotate: 2 }}
          transition={{ type: "spring", stiffness: 240, damping: 17, delay: 0.15 }}
          className="ruled absolute inset-0 grid place-items-center rounded-[4px] font-hand text-[22px] leading-none text-pencil"
          style={{ boxShadow: "0 1px 2px rgb(10 10 10 / .12), 0 6px 12px -8px rgb(10 10 10 / .35)" }}
        >
          {turma}
        </motion.span>
      </div>
      <h2 className="mt-6 font-display text-xl font-medium tracking-tight">Nenhuma prova da turma {turma} ainda</h2>
      <p className="mt-1 max-w-[340px] text-sm text-ink-soft">Crie a primeira avaliação e fotografe as provas dos alunos.</p>
      <NovaAvaliacaoButton variant="primary" className="mt-5" />
    </motion.div>
  );
}
