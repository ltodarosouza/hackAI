"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Printer, Target, X } from "lucide-react";
import { GROUPS, SKILL, STUDENTS, groupOf, serieLabel, type Group } from "@/lib/data";
import { Avatar, Bncc, Button, SectionTitle, cx, softSpring, spring } from "@/components/ui";

const TONE: Record<Group["tom"], { bg: string; text: string; dot: string }> = {
  pen: { bg: "bg-pen-soft", text: "text-pen", dot: "bg-pen" },
  amber: { bg: "bg-amber-soft", text: "text-amber", dot: "bg-amber" },
  brand: { bg: "bg-brand-soft", text: "text-brand", dot: "bg-brand" },
  sage: { bg: "bg-sage-soft", text: "text-sage", dot: "bg-sage" },
};

export default function Grupos() {
  const [aberto, setAberto] = useState<Group | null>(null);

  return (
    <div className="mx-auto max-w-[1240px] px-10 py-8 pb-28">
      <SectionTitle eyebrow="Recomposição" title="Quatro grupos, quatro causas">
        <p className="max-w-[360px] text-right text-sm text-ink-soft">
          Alunos que travaram na mesma raiz recebem a mesma atividade. As questões-checagem medem se a lacuna fechou.
        </p>
      </SectionTitle>

      <div className="mt-8 grid grid-cols-2 gap-5">
        {GROUPS.map((g, gi) => {
          const alunos = STUDENTS.filter((s) => groupOf(s).id === g.id);
          const t = TONE[g.tom];
          const k = g.raiz ? SKILL[g.raiz] : null;
          return (
            <motion.div
              key={g.id}
              layoutId={`grupo-${g.id}`}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...softSpring, delay: gi * 0.1 }}
              className="card flex flex-col overflow-hidden"
            >
              <div className={cx("relative p-6", t.bg)}>
                <div className="flex items-start justify-between">
                  <div>
                    <p className={cx("text-xs font-semibold uppercase tracking-[0.14em]", t.text)}>
                      {k ? (k.serie === "EM" ? "Conteúdo atual" : `Raiz · ${serieLabel(k.serie)}`) : "Aprofundamento"}
                    </p>
                    <h3 className="mt-1 font-display text-[28px] font-medium leading-tight">{g.titulo}</h3>
                    <p className="mt-0.5 text-sm text-ink-soft">{g.subtitulo}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-5xl font-medium tabular-nums">{alunos.length}</p>
                    <p className="text-xs text-ink-soft">alunos</p>
                  </div>
                </div>

                {/* avatares "caem" no grupo */}
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {alunos.map((a, i) => (
                    <motion.span
                      key={a.id}
                      initial={{ opacity: 0, y: -40, scale: 0.4, rotate: -20 }}
                      animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.35 + gi * 0.1 + i * 0.05 }}
                      className="flex items-center gap-1.5 rounded-full bg-white/80 py-1 pl-1 pr-2.5 text-xs font-medium shadow-[0_1px_2px_rgb(27_35_64/.08)]"
                    >
                      <Avatar st={a} size={22} />
                      {a.nome.split(" ")[0]}
                    </motion.span>
                  ))}
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-4 p-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">Atividade</p>
                  <p className="mt-1 font-semibold">{g.atividade.titulo}</p>
                  <p className="mt-0.5 text-sm text-ink-soft">{g.atividade.objetivo}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {g.checagem.map((c) => (
                    <span key={c} className="flex items-center gap-1.5 rounded-full bg-paper-deep px-2.5 py-1 font-mono text-[11px] text-ink-soft">
                      <Target size={11} /> {c}
                    </span>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between pt-2">
                  {k ? <Bncc code={k.bncc} /> : <span />}
                  <Button variant="soft" onClick={() => setAberto(g)}>
                    Ver atividade
                  </Button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {aberto && <Atividade g={aberto} onClose={() => setAberto(null)} />}
      </AnimatePresence>
    </div>
  );
}

function Atividade({ g, onClose }: { g: Group; onClose: () => void }) {
  const t = TONE[g.tom];
  const alunos = STUDENTS.filter((s) => groupOf(s).id === g.id);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-ink/25 p-10 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        layoutId={`grupo-${g.id}`}
        transition={spring}
        onClick={(e) => e.stopPropagation()}
        className="ruled relative max-h-[86vh] w-full max-w-[720px] overflow-y-auto rounded-[24px] p-10 shadow-paper"
      >
        <button onClick={onClose} className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full bg-white hover:bg-paper-deep">
          <X size={17} />
        </button>
        <span className={cx("inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold", t.bg, t.text)}>
          <span className={cx("h-1.5 w-1.5 rounded-full", t.dot)} /> {g.titulo}
        </span>
        <h2 className="mt-3 font-display text-[34px] font-medium leading-tight tracking-tight">{g.atividade.titulo}</h2>
        <p className="mt-1 text-ink-soft">{g.atividade.objetivo}</p>
        <p className="mt-2 text-sm text-ink-faint">Para: {alunos.map((a) => a.nome.split(" ")[0]).join(", ")}</p>

        <ol className="mt-8 flex flex-col gap-4">
          {g.atividade.passos.map((p, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 + i * 0.08 }}
              className="flex gap-4"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink font-display text-sm text-white">{i + 1}</span>
              <p className="pt-1 leading-relaxed">{p}</p>
            </motion.li>
          ))}
        </ol>

        <div className="mt-8 rounded-2xl border border-line bg-white/80 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 size={16} className="text-sage" /> Questões-checagem (medem o impacto)
          </p>
          <ul className="mt-3 flex flex-col gap-2 font-mono text-sm text-ink-soft">
            {g.checagem.map((c) => (
              <li key={c}>□ {c}</li>
            ))}
          </ul>
        </div>

        <div className="mt-8 flex justify-end">
          <Button onClick={() => window.print()}>
            <Printer size={16} /> Imprimir atividade
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}
