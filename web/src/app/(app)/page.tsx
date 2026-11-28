"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Camera, ChevronRight, Plus } from "lucide-react";
import { ANTERIORES, PROGRESSO, PROVA, TURMAS } from "@/lib/data";
import { SegmentedBar, cx, softSpring } from "@/components/ui";

const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { ...softSpring, delay: i * 0.07 } }),
};

export default function Inicio() {
  const [turma, setTurma] = useState("todas");
  const anteriores = ANTERIORES.filter((a) => turma === "todas" || a.turma === turma);
  const base = `/avaliacao/${PROVA.id}`;

  return (
    <div className="mx-auto max-w-[920px] px-10 py-10">
      <motion.header initial="hidden" animate="show" custom={0} variants={fadeUp} className="mb-8">
        <p className="text-sm text-ink-faint">Sexta-feira, 28 de novembro</p>
        <h1 className="font-display text-3xl font-medium tracking-tight">
          Bom dia, Ana Lúcia. <span className="text-ink-soft">Vamos descobrir </span>
          <span className="relative inline-block">
            por quê
            <svg className="absolute -bottom-1.5 left-0 w-full" viewBox="0 0 200 12" preserveAspectRatio="none">
              <motion.path
                d="M2 8 C 50 2, 120 12, 198 5"
                stroke="#d9412f"
                strokeWidth="3.5"
                fill="none"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 0.5, duration: 0.7, ease: "easeOut" }}
              />
            </svg>
          </span>
          <span className="text-ink-soft">.</span>
        </h1>
      </motion.header>

      {/* ação principal */}
      <motion.div initial="hidden" animate="show" custom={1} variants={fadeUp}>
        <Link href={`${base}/captura`} className="group block">
          <motion.div
            whileHover={{ y: -2 }}
            transition={softSpring}
            className="flex items-center gap-5 rounded-3xl bg-ink p-7 text-white shadow-lift"
          >
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/12">
              <Plus size={28} />
            </span>
            <div className="flex-1">
              <p className="font-display text-2xl font-medium">Nova correção</p>
              <p className="text-sm text-white/65">Escolha a turma e fotografe as provas pelo celular.</p>
            </div>
            <Camera size={22} className="text-white/50" />
            <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" />
          </motion.div>
        </Link>
      </motion.div>

      {/* continuar de onde parou: só turma, prova, data, fotos tiradas e revisadas */}
      <motion.section initial="hidden" animate="show" custom={2} variants={fadeUp} className="mt-10">
        <h2 className="mb-3 font-display text-xl font-medium">Continuar de onde parou</h2>
        <div className="card p-6">
          <div className="flex items-center justify-between gap-6">
            <div className="min-w-0">
              <p className="font-display text-3xl font-medium tracking-tight">Turma {PROVA.turma}</p>
              <p className="mt-0.5 text-base text-ink-soft">
                {PROVA.titulo} · <span className="text-ink-faint">{PROVA.data}</span>
              </p>
            </div>
            <Link
              href={`${base}/correcao`}
              className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-brand-soft px-6 text-base font-semibold text-brand hover:bg-[#dde2f5]"
            >
              Continuar revisão <ArrowRight size={18} />
            </Link>
          </div>

          <div className="mt-6">
            <SegmentedBar
              total={PROGRESSO.alunos}
              label={`${PROGRESSO.revisadas} corrigidas, ${PROGRESSO.capturadas} fotos batidas, de ${PROGRESSO.alunos} alunos`}
              segments={[
                { value: PROGRESSO.revisadas, color: "#4f9474" },
                { value: PROGRESSO.capturadas - PROGRESSO.revisadas, color: "#d99a2b" },
              ]}
            />
            <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-base">
              {[
                { cor: "#ddd5c4", nome: "Total de alunos", n: PROGRESSO.alunos },
                { cor: "#d99a2b", nome: "Fotos batidas", n: PROGRESSO.capturadas },
                { cor: "#4f9474", nome: "Corrigidas", n: PROGRESSO.revisadas },
              ].map((l) => (
                <li key={l.nome} className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-full" style={{ background: l.cor }} />
                  <span className="whitespace-nowrap text-ink-soft">{l.nome}</span>
                  <span className="font-semibold tabular-nums">{l.n}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </motion.section>

      {/* anteriores */}
      <motion.section initial="hidden" animate="show" custom={3} variants={fadeUp} className="mt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-medium">Avaliações anteriores</h2>
          <div className="flex gap-1">
            {[{ id: "todas", nome: "Todas" }, ...TURMAS].map((t) => {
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
        </div>
        <div className="card divide-y divide-line overflow-hidden">
          {anteriores.length === 0 && <p className="p-5 text-sm text-ink-faint">Nenhuma avaliação para esta turma.</p>}
          {anteriores.map((a) => (
            <div key={a.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-paper-deep/50">
              <span className="w-12 font-display text-lg font-medium">{a.turma}</span>
              <div className="flex-1">
                <p className="text-sm font-medium">{a.titulo}</p>
                <p className="text-xs text-ink-faint">{a.data}</p>
              </div>
              <span className="rounded-full bg-sage-soft px-2.5 py-0.5 text-xs font-medium text-sage">Concluída</span>
              <span className="flex items-center gap-0.5 text-sm font-medium text-ink-soft">
                Ver mapa <ChevronRight size={15} />
              </span>
            </div>
          ))}
        </div>
      </motion.section>
    </div>
  );
}
