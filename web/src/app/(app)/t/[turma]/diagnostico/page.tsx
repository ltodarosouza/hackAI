"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { DemoProvider } from "@/lib/demo-store";
import { PROVA } from "@/lib/data";
import { softSpring } from "@/components/ui";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";
import { rotaProvaDemo, temProvaDemo } from "@/lib/rotas";
import { TelaMapa } from "../provas/[id]/mapa/page";
import { CONTAINER, CabecalhoTurma, TurmaNaoEncontrada, useTurmaDaUrl } from "../cabecalho";

/* Diagnóstico da turma: onde a turma travou, no mapa de habilidades (o grafo).
   Vem da última prova corrigida desta turma. Na demo, a única prova com dados
   é a da turma, então renderizamos o mapa dela logo abaixo do cabeçalho. O mapa
   usa o estado da demo, por isso fica dentro do DemoProvider. */

export default function DiagnosticoDaTurma() {
  const { id, turma, pronto } = useTurmaDaUrl();
  if (!pronto) return null;
  if (!turma) return <TurmaNaoEncontrada />;

  if (!temProvaDemo(id)) {
    return (
      <div className={CONTAINER}>
        <CabecalhoTurma turma={turma} aba="diagnostico" />
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.07 } }}
          className="flex flex-col items-center px-6 py-14 text-center"
        >
          <h2 className="font-display text-xl font-medium tracking-tight">Nenhum diagnóstico ainda</h2>
          <p className="mt-1 max-w-[360px] text-sm text-ink-soft">
            O diagnóstico aparece depois da primeira prova corrigida desta turma.
          </p>
          <NovaAvaliacaoButton variant="primary" turmaId={id} label="Nova prova" className="mt-5 min-h-11 px-5" />
        </motion.div>
      </div>
    );
  }

  return (
    <>
      <div className={CONTAINER}>
        <CabecalhoTurma turma={turma} aba="diagnostico" />
        {/* de onde vem este diagnóstico: a prova que o gerou */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.05 } }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper-deep px-4 py-3 text-sm text-ink-soft"
        >
          <span>
            Baseado na {PROVA.titulo}, de {PROVA.data}
          </span>
          <Link href={rotaProvaDemo("mapa")} className="flex min-h-11 items-center font-semibold text-ink hover:underline">
            Abrir a prova →
          </Link>
        </motion.div>
      </div>

      <DemoProvider>
        <TelaMapa modoInicial="diagnostico" />
      </DemoProvider>
    </>
  );
}
