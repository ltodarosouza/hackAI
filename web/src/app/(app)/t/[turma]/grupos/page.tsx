"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { PROVA } from "@/lib/data";
import { softSpring } from "@/components/ui";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";
import { rotaProvaDemo, temProvaDemo } from "@/lib/rotas";
import GruposDaProva from "../provas/[id]/grupos/page";
import { CONTAINER, CabecalhoTurma, TurmaNaoEncontrada, useTurmaDaUrl } from "../cabecalho";

/* Grupos da turma. Os grupos vêm da última prova corrigida desta turma.
   Na demo, a única prova com dados é a da turma, então renderizamos os
   grupos dela logo abaixo do cabeçalho. */

export default function GruposDaTurma() {
  const { id, turma, pronto } = useTurmaDaUrl();
  if (!pronto) return null;
  if (!turma) return <TurmaNaoEncontrada />;

  if (!temProvaDemo(id)) {
    return (
      <div className={CONTAINER}>
        <CabecalhoTurma turma={turma} aba="grupos" />
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.07 } }}
          className="flex flex-col items-center px-6 py-14 text-center"
        >
          <h2 className="font-display text-xl font-medium tracking-tight">Nenhum grupo ainda</h2>
          <p className="mt-1 max-w-[360px] text-sm text-ink-soft">
            Os grupos aparecem depois da primeira prova corrigida desta turma.
          </p>
          <NovaAvaliacaoButton variant="primary" turmaId={id} label="Nova prova" className="mt-5 min-h-11 px-5" />
        </motion.div>
      </div>
    );
  }

  return (
    <>
      <div className={CONTAINER}>
        <CabecalhoTurma turma={turma} aba="grupos" />
        {/* de onde vêm estes grupos: a prova que os gerou */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.05 } }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper-deep px-4 py-3 text-sm text-ink-soft"
        >
          <span>
            Baseado na {PROVA.titulo}, de {PROVA.data}
          </span>
          <Link
            href={rotaProvaDemo("grupos")}
            className="flex min-h-11 items-center font-semibold text-ink hover:underline"
          >
            Abrir a prova →
          </Link>
        </motion.div>
      </div>

      <GruposDaProva />
    </>
  );
}
