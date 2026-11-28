"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useDemo } from "@/lib/demo-store";
import { PROVA } from "@/lib/data";
import { Avatar, StatusRing, spring, statusMeta } from "./ui";

/** faixa inferior: provas na fila em qualquer aba */
export function ProcessingRail({ hidden }: { hidden?: boolean } = {}) {
  const { status, envios, corrigindoId, loteAtivo } = useDemo();
  const busy = Boolean(corrigindoId) || envios.some((e) => {
    const s = status[e.id];
    return s === "lendo" || s === "corrigindo";
  });
  const concluidos = envios.filter((e) => status[e.id] === "pronta").length;
  const visible = !hidden && (busy || (loteAtivo && concluidos < envios.length));
  const atual = corrigindoId ? envios.find((e) => e.id === corrigindoId) : undefined;
  const atualStatus = atual ? status[atual.id] : undefined;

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
                      <p className="font-semibold">{atual.aluno.nome}</p>
                      <p className="text-xs text-ink-faint">{statusMeta(atualStatus ?? "recebida").label}…</p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">{loteAtivo ? "Correção em andamento" : "Aguardando correção"}</p>
                      <p className="text-xs text-ink-faint">
                        {concluidos}/{envios.length} provas corrigidas
                      </p>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="hidden items-center -space-x-1.5 md:flex">
              {envios.map((envio) => (
                <Link key={envio.id} href={`/avaliacao/${PROVA.id}/correcao?aluno=${encodeURIComponent(envio.aluno.id)}`}>
                  <motion.span
                    className="block"
                    animate={{ y: status[envio.id] === "lendo" || status[envio.id] === "corrigindo" ? -6 : 0 }}
                    transition={spring}
                  >
                    <StatusRing status={status[envio.id] ?? "recebida"} size={34}>
                      <span style={{ opacity: status[envio.id] === "pronta" ? 1 : 0.55 }}>
                        <Avatar st={envio.aluno} size={26} />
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
