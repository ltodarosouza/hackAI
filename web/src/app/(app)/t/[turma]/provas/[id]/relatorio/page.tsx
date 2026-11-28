"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GROUPS, PROVA, SKILL, STUDENTS, groupOf, haQuanto, heatColor, serieLabel } from "@/lib/data";
import { Button, SectionTitle, SkillChip, cx, softSpring, spring } from "@/components/ui";
import { CRESCER, Conta, Ficha, POSTIT, PenCircle, assentou } from "@/components/mesa";
import { rotaProvaDemo } from "@/lib/rotas";

// cores dos grupos vindas dos tokens atuais (a paleta mudou no design.md)
const TONE_HEX = { pen: "var(--color-pen)", amber: "var(--color-amber)", brand: "var(--color-brand)", sage: "var(--color-sage)" } as const;
const enter = (i: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { ...softSpring, delay: i * 0.06 } });

export default function Relatorio() {
  const total = STUDENTS.length;
  const media = STUDENTS.reduce((a, s) => a + s.nota, 0) / total;
  const antigos = STUDENTS.filter((s) => s.raiz && SKILL[s.raiz].serie !== "EM").length;

  const contRaiz: Record<string, number> = {};
  STUDENTS.forEach((s) => s.raiz && (contRaiz[s.raiz] = (contRaiz[s.raiz] ?? 0) + 1));
  const [topId, topN] = Object.entries(contRaiz).sort((a, b) => b[1] - a[1])[0];

  return (
    // a mesa do professor: pontilhado na página inteira (design.md §11)
    <div className="dotgrid min-h-[calc(100vh-69px)]">
    <div className="mx-auto max-w-[1080px] px-10 py-8 pb-28">
      <SectionTitle eyebrow={PROVA.titulo} title="Relatório">
        <div className="no-print flex items-center gap-2">
          <Button variant="soft" onClick={() => window.print()}>
            Exportar PDF
          </Button>
        </div>
      </SectionTitle>

      {/* três fichas presas com fita, caindo na mesa; a caneta circula a causa principal */}
      <div className="mt-10 grid gap-x-5 gap-y-8 md:grid-cols-[1.5fr_1fr_1fr]">
        <Ficha i={0} fita={POSTIT.amarelo} className="flex flex-col justify-between px-6 pb-5 pt-7">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Causa principal</p>
          <div className="mt-2">
            <h2 className="font-display text-2xl font-medium leading-tight tracking-tight">{SKILL[topId].nome}</h2>
            <p className="mt-1 font-hand text-[20px] leading-none text-pen">
              {serieLabel(SKILL[topId].serie)}, {haQuanto(SKILL[topId].serie)}
            </p>
          </div>
          {/* gap maior: o círculo de caneta passa um pouco da borda do número */}
          <p className="mt-4 flex items-baseline gap-6 pl-1">
            <span className="relative inline-block font-display text-[40px] font-medium leading-none tracking-tight text-pen">
              <Conta valor={topN} atraso={assentou(0) - 0.35} />
              {/* a caneta circula só depois que o número terminou de crescer */}
              <PenCircle delay={assentou(0) + 1.2} />
            </span>
            <span className="text-sm text-ink-soft">de {total} alunos</span>
          </p>
        </Ficha>

        <Ficha i={1} fita={POSTIT.azul} className="px-6 pb-5 pt-7">
          <p className="font-display text-[40px] font-medium leading-none tracking-tight">
            <Conta valor={media} casas={1} atraso={assentou(1) - 0.35} />
          </p>
          <p className="mt-3 text-sm leading-snug text-ink-soft">média da turma</p>
        </Ficha>

        <Ficha i={2} fita={POSTIT.amarelo} className="px-6 pb-5 pt-7">
          <p className="font-display text-[40px] font-medium leading-none tracking-tight">
            <Conta valor={antigos} atraso={assentou(2) - 0.35} />
            <span className="text-2xl text-ink-faint">/{total}</span>
          </p>
          <p className="mt-3 text-sm leading-snug text-ink-soft">com lacuna de anos anteriores</p>
        </Ficha>
      </div>

      <div className="mt-8">
        <Questoes total={total} />
      </div>

      <GruposBar />
    </div>
    </div>
  );
}

/* --------------------------- anel de proporção --------------------------- */

function Ring({
  value,
  color,
  size,
  stroke = 9,
  atraso = 0.25,
  children,
}: {
  value: number;
  color: string;
  size: number;
  stroke?: number;
  atraso?: number;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#efefef" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - value) }}
          // mesma curva e duração do número de dentro: anel e número crescem juntos
          transition={{ duration: 1.8, ease: CRESCER, delay: atraso }}
        />
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

/* --------------------------- erros por questão --------------------------- */

function Questoes({ total }: { total: number }) {
  const dados = PROVA.questoes.map((q) => {
    const erros = STUDENTS.map((s) => s.respostas.find((r) => r.q === q.n)!).filter((r) => r.status === "errada");
    const causas: Record<string, number> = {};
    erros.forEach((r) => (causas[r.skill!] = (causas[r.skill!] ?? 0) + 1));
    const dom = Object.entries(causas).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return { q, ratio: erros.length / total, dom };
  });
  const pior = dados.reduce((a, b) => (b.ratio > a.ratio ? b : a));
  const [sel, setSel] = useState(pior.q.n);
  const d = dados.find((x) => x.q.n === sel)!;

  return (
    <motion.div {...enter(3)} className="card p-7">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Erros por questão</p>

      <div role="tablist" aria-label="Questões" className="mt-5 flex justify-between gap-2">
        {dados.map(({ q, ratio }, i) => {
          const on = sel === q.n;
          const atraso = 0.9 + i * 0.12; // um anel depois do outro, da esquerda para a direita
          return (
            <motion.button
              key={q.n}
              role="tab"
              aria-selected={on}
              aria-label={`Questão ${q.n}: ${Math.round(ratio * 100)}% de erro`}
              whileTap={{ scale: 0.98 }}
              transition={spring}
              onClick={() => setSel(q.n)}
              className={cx("flex flex-col items-center gap-2 rounded-xl px-1.5 pb-2 pt-1.5 transition-colors duration-200", on ? "bg-paper-deep" : "hover:bg-paper-deep/60")}
            >
              <Ring value={ratio} color={heatColor(Math.min(1, ratio * 1.6))} size={64} stroke={7} atraso={atraso}>
                <span className="text-sm font-semibold">
                  <Conta valor={Math.round(ratio * 100)} atraso={atraso} />%
                </span>
              </Ring>
              <span className={cx("font-display text-base", on ? "text-ink" : "text-ink-faint")}>Q{q.n}</span>
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={sel}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={spring}
          className="mt-5 flex min-h-[64px] flex-col gap-2 border-t border-line pt-4"
        >
          <p className="font-mono text-[13px] text-ink-soft">{d.q.enunciado}</p>
          {d.dom ? (
            <div className="flex items-center gap-2 text-sm text-ink-soft">
              causa <SkillChip id={d.dom} />
            </div>
          ) : (
            <span className="text-sm text-sage">Sem erros de raciocínio</span>
          )}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

/* --------------------------- grupos (uma barra) --------------------------- */

function GruposBar() {
  const total = STUDENTS.length;
  const partes = GROUPS.map((g) => ({ g, n: STUDENTS.filter((s) => groupOf(s).id === g.id).length }));

  return (
    <motion.div {...enter(5)} className="card mt-5 p-7">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Grupos de recomposição</p>
        <Link href={`${rotaProvaDemo("grupos")}`} className="no-print text-sm font-semibold text-brand hover:underline">
          Abrir grupos
        </Link>
      </div>

      <div className="mt-5 flex h-4 gap-1 overflow-hidden rounded-full">
        {partes.map(({ g, n }, i) => (
          <motion.span
            key={g.id}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ background: TONE_HEX[g.tom] }}
            initial={{ width: 0 }}
            animate={{ width: `${(n / total) * 100}%` }}
            transition={{ duration: 1.8, ease: CRESCER, delay: 1.2 + i * 0.12 }}
          />
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
        {partes.map(({ g, n }) => (
          <div key={g.id} className="flex items-start gap-2.5">
            <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TONE_HEX[g.tom] }} />
            <div>
              <p className="text-sm font-semibold leading-tight">{g.titulo}</p>
              <p className="mt-0.5 text-xs tabular-nums text-ink-faint">{n} alunos</p>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
