"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Download, Loader2 } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { LIVE_STUDENT_ID, PROVA, SKILL, STUDENT, STUDENTS } from "@/lib/data";
import { ExamPaper } from "@/components/exam-paper";
import { StackTrace } from "@/components/stack-trace";
import { Avatar, Button, StatusRing, cx, spring, statusMeta } from "@/components/ui";

export default function Page() {
  return (
    <Suspense>
      <Correcao />
    </Suspense>
  );
}

function Correcao() {
  const params = useSearchParams();
  const router = useRouter();
  const { status } = useDemo();
  const [hoverQ, setHoverQ] = useState<number | null>(null);

  const fallback = status[LIVE_STUDENT_ID] !== "aguardando" ? LIVE_STUDENT_ID : STUDENTS[0].id;
  const st = STUDENT[params.get("aluno") ?? ""] ?? STUDENT[fallback];
  const s = status[st.id];
  const pronta = s === "pronta";

  const select = (id: string) => router.replace(`/avaliacao/${PROVA.id}/correcao?aluno=${id}`, { scroll: false });

  return (
    <div className="grid grid-cols-[1fr_390px] gap-6 px-8 py-6 pb-28">
      {/* faixa de alunos */}
      <div className="scroll-thin col-span-2 -mx-2 flex gap-1 overflow-x-auto px-2 pb-1">
        {STUDENTS.map((a) => {
          const active = a.id === st.id;
          const ready = status[a.id] === "pronta";
          return (
            <button
              key={a.id}
              onClick={() => select(a.id)}
              title={a.nome}
              className={cx("relative flex shrink-0 flex-col items-center gap-1 rounded-2xl px-2.5 pb-2 pt-2.5", !active && "hover:bg-surface/70")}
            >
              {active && <motion.span layoutId="aluno-pill" className="absolute inset-0 rounded-2xl bg-surface shadow-card" transition={spring} />}
              <span className="relative">
                <StatusRing status={status[a.id]} size={40}>
                  <Avatar st={a} size={31} />
                </StatusRing>
                {ready && (
                  <span
                    className={cx(
                      "absolute -bottom-1 -right-2 rounded-full bg-surface px-1 font-display text-[11px] font-semibold tabular-nums shadow-card",
                      a.nota < 6 ? "text-pen" : "text-sage",
                    )}
                  >
                    {a.nota.toFixed(1).replace(".", ",")}
                  </span>
                )}
              </span>
              <span className={cx("relative max-w-[64px] truncate text-[11px]", active ? "font-semibold text-ink" : "text-ink-soft")}>
                {a.nome.split(" ")[0]}
              </span>
            </button>
          );
        })}
      </div>

      {/* prova */}
      <section className="relative min-w-0">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Prova corrigida</p>
            <h2 className="font-display text-2xl font-medium tracking-tight">{st.nome}</h2>
            <p className="text-sm text-ink-faint">
              {pronta ? (st.raiz ? `Raiz: ${SKILL[st.raiz].nome}` : "Domina os pré-requisitos") : statusMeta(s).label}
            </p>
          </div>
          <Button variant="ghost" disabled={!pronta} className="disabled:opacity-40">
            <Download size={16} /> PDF corrigido
          </Button>
        </div>

        <div className="relative rounded-[28px] bg-paper-deep/70 px-6 py-10">
          <AnimatePresence mode="wait">
            <motion.div key={st.id + (pronta ? "-ok" : "")} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15 }}>
              <ExamPaper st={st} annotated={pronta} highlightQ={hoverQ} onHoverQ={setHoverQ} />
            </motion.div>
          </AnimatePresence>

          {!pronta && <ScanOverlay label={s === "aguardando" ? "Aguardando a foto desta prova" : statusMeta(s).label} busy={s === "lendo" || s === "corrigindo"} />}
        </div>
      </section>

      {/* stack trace */}
      <aside className="sticky top-[150px] h-fit pt-[52px]">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Por que errou</p>
        <AnimatePresence mode="wait">
          {pronta ? (
            <motion.div key={st.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={spring}>
              <StackTrace st={st} highlightQ={hoverQ} onHoverQ={setHoverQ} />
            </motion.div>
          ) : (
            <motion.div key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="card flex flex-col gap-3 p-5">
              {[70, 90, 55, 80].map((w, i) => (
                <motion.div
                  key={i}
                  className="h-3 rounded-full bg-paper-deep"
                  style={{ width: `${w}%` }}
                  animate={{ opacity: [0.5, 1, 0.5] }}
                  transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.15 }}
                />
              ))}
              <p className="mt-2 text-sm text-ink-faint">O diagnóstico aparece quando a prova for corrigida.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </aside>
    </div>
  );
}

function ScanOverlay({ label, busy }: { label: string; busy: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px]">
      {busy && (
        <motion.div
          className="absolute inset-x-0 h-28 bg-gradient-to-b from-transparent via-brand/15 to-transparent"
          animate={{ top: ["-10%", "100%"] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      <div className="absolute left-1/2 top-6 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white shadow-lift">
        {busy && <Loader2 size={14} className="animate-spin" />}
        {label}
      </div>
    </div>
  );
}
