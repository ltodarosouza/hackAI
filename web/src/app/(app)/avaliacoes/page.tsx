"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { ANTERIORES, PROGRESSO, PROVA } from "@/lib/data";
import { useConta } from "@/lib/conta";
import { cx, softSpring } from "@/components/ui";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Lista />
    </Suspense>
  );
}

/** recomeça o estado quando a sidebar troca de turma na URL */
function Lista() {
  const turmaId = useSearchParams().get("turma");
  return <Avaliacoes key={turmaId ?? "todas"} turmaId={turmaId} />;
}

function Avaliacoes({ turmaId }: { turmaId: string | null }) {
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
        <h1 className="font-display text-3xl font-medium tracking-tight">Avaliações</h1>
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
        className="card divide-y divide-line overflow-hidden"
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
        {!mostrarAtual && anteriores.length === 0 && (
          <p className="p-5 text-sm text-ink-faint">Nenhuma avaliação para esta turma.</p>
        )}
      </motion.div>
    </div>
  );
}
