"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Camera, GitBranch, Sparkles, Users } from "lucide-react";
import { PROVA } from "@/lib/data";
import { alunosDaTurma, useConta } from "@/lib/conta";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";
import { NovaTurmaButton } from "@/components/nova-turma";
import { MiniMap } from "@/components/mini-map";
import { softSpring } from "@/components/ui";

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { ...softSpring, delay: i * 0.08 } }),
};

export default function Inicio() {
  const { conta } = useConta();
  const turmas = conta?.turmas ?? [];
  const primeiroNome = conta?.nome.split(" ")[0];
  return (
    <div className="mx-auto max-w-[1180px] px-10 py-10">
      <motion.div initial="hidden" animate="show" custom={0} variants={fadeUp} className="mb-10 flex items-end justify-between">
        <div>
          <p className="mb-2 text-sm text-ink-faint">Sexta-feira, 28 de novembro</p>
          <h1 className="font-display text-[44px] font-medium leading-[1.05] tracking-tight">
            {primeiroNome ? `Bom dia, ${primeiroNome}.` : "Bom dia."}
            <br />
            <span className="text-ink-soft">Vamos descobrir </span>
            <span className="relative inline-block text-ink">
              por quê
              <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 200 12" preserveAspectRatio="none">
                <motion.path
                  d="M2 8 C 50 2, 120 12, 198 5"
                  stroke="#d9412f"
                  strokeWidth="3.5"
                  fill="none"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ delay: 0.6, duration: 0.7, ease: "easeOut" }}
                />
              </svg>
            </span>
            <span className="text-ink-soft">.</span>
          </h1>
        </div>
        <NovaAvaliacaoButton variant="soft" />
      </motion.div>

      {/* avaliação em andamento */}
      <motion.div initial="hidden" animate="show" custom={1} variants={fadeUp}>
        <Link href={`/avaliacao/${PROVA.id}/captura`} className="group block">
          <motion.div
            whileHover={{ y: -3 }}
            transition={softSpring}
            className="card relative grid grid-cols-[1.1fr_1fr] overflow-hidden hover:shadow-lift"
          >
            <div className="flex flex-col justify-between gap-8 p-9">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-pen-soft px-3 py-1 text-xs font-semibold text-pen">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-pen opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-pen" />
                  </span>
                  Em andamento
                </span>
                <h2 className="mt-4 font-display text-3xl font-medium tracking-tight">{PROVA.titulo}</h2>
                <p className="mt-1 text-ink-soft">
                  Turma {PROVA.turma} · {PROVA.escola} · aplicada em {PROVA.data}
                </p>
              </div>

              <div className="flex items-center gap-8">
                <Stat label="provas recebidas" value="15/16" />
                <Stat label="questões" value="5" />
                <Stat label="habilidades no mapa" value="14" />
              </div>

              <span className="inline-flex items-center gap-2 text-sm font-semibold text-brand">
                Abrir avaliação
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </span>
            </div>
            <div className="dotgrid relative border-l border-line bg-paper-deep/60">
              <MiniMap className="absolute inset-0 h-full w-full p-6" />
              <p className="absolute bottom-4 right-5 text-xs text-ink-faint">prévia do mapa da última prova</p>
            </div>
          </motion.div>
        </Link>
      </motion.div>

      {/* como funciona */}
      <motion.div initial="hidden" animate="show" custom={2} variants={fadeUp} className="mt-8 grid grid-cols-3 gap-4">
        {[
          { icon: Camera, t: "Fotografe as provas", d: "Pelo celular, direto da sala. A IA lê o raciocínio passo a passo." },
          { icon: GitBranch, t: "Veja a raiz do erro", d: "Cada erro é rastreado até a habilidade que falta, de anos anteriores." },
          { icon: Sparkles, t: "Recomponha por grupo", d: "Alunos com a mesma raiz recebem a mesma atividade direcionada." },
        ].map((c, i) => (
          <div key={i} className="card flex gap-4 p-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
              <c.icon size={19} />
            </span>
            <div>
              <p className="font-semibold">{c.t}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{c.d}</p>
            </div>
          </div>
        ))}
      </motion.div>

      {/* turmas */}
      <motion.div initial="hidden" animate="show" custom={3} variants={fadeUp} className="mt-12">
        <h3 className="mb-4 font-display text-xl font-medium">Suas turmas</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {turmas.map((t) => {
            const n = alunosDaTurma(t);
            const ativa = t.nome === PROVA.turma;
            return (
              <motion.div key={t.id} whileHover={{ y: -3 }} transition={softSpring} className="card p-6 hover:shadow-lift">
                <div className="flex items-start justify-between">
                  <span className="font-display text-4xl font-medium">{t.nome}</span>
                  <span className="flex items-center gap-1.5 rounded-full bg-paper-deep px-2.5 py-1 text-xs text-ink-soft">
                    <Users size={13} /> {n || "—"}
                  </span>
                </div>
                <p className="mt-6 text-xs uppercase tracking-[0.12em] text-ink-faint">Última avaliação</p>
                <p className="mt-1 text-sm font-medium">{ativa ? PROVA.titulo : "Nenhuma ainda"}</p>
                <p className="mt-0.5 text-xs text-ink-faint">
                  {n ? `${n} alunos vindos das provas` : "Os alunos aparecem quando você fotografar as provas"}
                </p>
              </motion.div>
            );
          })}
          <div className="grid min-h-[170px] place-items-center rounded-[22px] border-2 border-dashed border-line-strong">
            <NovaTurmaButton variant="ghost" />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-display text-3xl font-medium tabular-nums">{value}</p>
      <p className="text-xs text-ink-faint">{label}</p>
    </div>
  );
}
