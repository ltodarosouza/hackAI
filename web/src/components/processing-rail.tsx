"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useDemo } from "@/lib/demo-store";
import { PROVA, STUDENTS } from "@/lib/data";
import { Avatar, StatusRing, spring, statusMeta } from "./ui";

/** faixa inferior: provas na fila em qualquer aba */
export function ProcessingRail({ hidden }: { hidden?: boolean }) {
  const { status, turmaIniciada, prontos } = useDemo();
  const busy = Object.values(status).some((s) => s === "lendo" || s === "corrigindo");
  const naFila = turmaIniciada && Object.values(status).some((s) => s === "recebida");
  // só enquanto há prova sendo processada: parada esperando foto, ela cobriria o conteúdo à toa
  const visible = !hidden && (busy || naFila);
  const atual = STUDENTS.find((s) => status[s.id] === "lendo" || status[s.id] === "corrigindo");

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 90, opacity: 0 }}
          transition={spring}
          className="no-print pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 lg:pl-[248px]"
        >
          <div className="pointer-events-auto flex items-center gap-5 rounded-full border border-line bg-surface/90 py-2 pl-5 pr-3 shadow-lift backdrop-blur-md">
            <div className="w-[190px] shrink-0 text-sm leading-tight">
              <AnimatePresence mode="wait">
                <motion.div
                  key={atual?.id ?? "fim"}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                >
                  {atual ? (
                    <>
                      <p className="font-semibold">{atual.nome}</p>
                      <p className="text-xs text-ink-faint">{statusMeta(status[atual.id]).label}…</p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">
                        {prontos.length === STUDENTS.length ? "Turma corrigida" : "Aguardando"}
                      </p>
                      <p className="text-xs text-ink-faint">
                        {prontos.length}/{STUDENTS.length} provas diagnosticadas
                      </p>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="hidden items-center -space-x-1.5 md:flex">
              {STUDENTS.map((s) => (
                <Link key={s.id} href={`/avaliacao/${PROVA.id}/correcao?aluno=${s.id}`}>
                  <motion.span
                    className="block"
                    animate={{ y: status[s.id] === "lendo" || status[s.id] === "corrigindo" ? -6 : 0 }}
                    transition={spring}
                  >
                    <StatusRing status={status[s.id]} size={34}>
                      <span style={{ opacity: status[s.id] === "pronta" ? 1 : 0.55 }}>
                        <Avatar st={s} size={26} />
                      </span>
                    </StatusRing>
                  </motion.span>
                </Link>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
