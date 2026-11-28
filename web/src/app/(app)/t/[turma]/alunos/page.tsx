"use client";

import { motion } from "motion/react";
import { TURMA_ROSTER } from "@/lib/data";
import { Avatar, softSpring } from "@/components/ui";
import { temProvaDemo } from "@/lib/rotas";
import { CONTAINER, CabecalhoTurma, TurmaNaoEncontrada, useTurmaDaUrl } from "../cabecalho";

/* Alunos da turma. Não há lista de chamada: a turma é formada pelos
   alunos que já apareceram em alguma prova fotografada. */

export default function AlunosDaTurma() {
  const { id, turma, pronto } = useTurmaDaUrl();
  if (!pronto) return null;
  if (!turma) return <TurmaNaoEncontrada />;

  const comAlunos = temProvaDemo(id);

  return (
    <div className={CONTAINER}>
      <CabecalhoTurma turma={turma} aba="alunos" />

      {comAlunos ? (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.05 } }}
        >
          <p className="mb-3 text-sm text-ink-soft">
            {TURMA_ROSTER.length === 1 ? "1 aluno" : `${TURMA_ROSTER.length} alunos`}
          </p>
          <div className="card divide-y divide-line overflow-hidden">
            {TURMA_ROSTER.map((a) => (
              <div key={a.id} className="flex min-h-11 items-center gap-3 px-5 py-3">
                <Avatar st={a} size={36} />
                <p className="text-sm font-medium">{a.nome}</p>
              </div>
            ))}
          </div>
        </motion.div>
      ) : (
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.05 } }}
          className="px-6 py-14 text-center text-sm text-ink-soft"
        >
          Os alunos da {turma.nome} aparecem aqui conforme as provas forem fotografadas.
        </motion.p>
      )}
    </div>
  );
}
