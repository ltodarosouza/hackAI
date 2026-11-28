"use client";

import { motion } from "motion/react";
import { FileDown } from "lucide-react";
import { GROUPS, PROVA, SERIES, SKILL, STUDENTS, groupOf, serieLabel } from "@/lib/data";
import { Button, SectionTitle, cx, softSpring } from "@/components/ui";

export default function Relatorio() {
  const total = STUDENTS.length;
  const media = STUDENTS.reduce((a, s) => a + s.nota, 0) / total;

  // lacunas por série-raiz
  const porSerie = SERIES.map((sr) => ({
    sr,
    n: STUDENTS.filter((s) => s.raiz && SKILL[s.raiz].serie === sr).length,
  })).reverse();
  const maxSerie = Math.max(...porSerie.map((p) => p.n), 1);
  const antigos = STUDENTS.filter((s) => s.raiz && SKILL[s.raiz].serie !== "EM").length;

  // por questão
  const porQuestao = PROVA.questoes.map((q) => {
    const erros = STUDENTS.map((s) => s.respostas.find((r) => r.q === q.n)!).filter((r) => r.status === "errada");
    const causas: Record<string, number> = {};
    erros.forEach((r) => (causas[r.skill!] = (causas[r.skill!] ?? 0) + 1));
    const dom = Object.entries(causas).sort((a, b) => b[1] - a[1])[0];
    return { q, erros: erros.length, dom };
  });

  return (
    <div className="mx-auto max-w-[1080px] px-10 py-8 pb-28">
      <SectionTitle eyebrow={`Relatório · ${PROVA.titulo}`} title="O que a nota não mostra">
        <Button variant="soft" onClick={() => window.print()}>
          <FileDown size={16} /> Exportar PDF
        </Button>
      </SectionTitle>

      {/* manchete */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={softSpring} className="card mt-8 grid grid-cols-[1.4fr_1fr_1fr_1fr] divide-x divide-line">
        <div className="p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-pen">Causa principal</p>
          <p className="mt-2 font-display text-[26px] font-medium leading-tight">
            9 de 16 alunos travaram em <span className="text-pen">multiplicação de inteiros</span> (7º ano)
          </p>
        </div>
        <Kpi label="média da turma" value={media.toFixed(1).replace(".", ",")} />
        <Kpi label="lacunas de anos anteriores" value={`${antigos}/${total}`} accent />
        <Kpi label="grupos de recomposição" value={String(GROUPS.length)} />
      </motion.div>

      <div className="mt-5 grid grid-cols-2 gap-5">
        {/* por série */}
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...softSpring, delay: 0.1 }} className="card p-7">
          <p className="font-semibold">Onde está a raiz de cada aluno</p>
          <p className="text-sm text-ink-soft">Série da habilidade que falta</p>
          <div className="mt-6 flex h-[180px] items-end gap-4">
            {porSerie.map(({ sr, n }, i) => (
              <div key={sr} className="flex flex-1 flex-col items-center gap-2">
                <span className="font-display text-lg tabular-nums">{n}</span>
                <motion.div
                  className={cx("w-full rounded-t-xl rounded-b-md", sr === "EM" ? "bg-brand" : n === maxSerie ? "bg-pen" : "bg-heat-2")}
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(4, (n / maxSerie) * 130)}px` }}
                  transition={{ type: "spring", stiffness: 120, damping: 18, delay: 0.3 + i * 0.07 }}
                />
                <span className="text-xs text-ink-faint">{sr === "EM" ? "Atual" : sr}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* grupos */}
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...softSpring, delay: 0.15 }} className="card p-7">
          <p className="font-semibold">Grupos e próximos passos</p>
          <div className="mt-4 flex flex-col divide-y divide-line">
            {GROUPS.map((g) => {
              const n = STUDENTS.filter((s) => groupOf(s).id === g.id).length;
              return (
                <div key={g.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-semibold">{g.titulo}</p>
                    <p className="text-xs text-ink-soft">{g.atividade.titulo}</p>
                  </div>
                  <span className="rounded-full bg-paper-deep px-2.5 py-1 text-xs font-semibold tabular-nums">{n} alunos</span>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>

      {/* por questão */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...softSpring, delay: 0.2 }} className="card mt-5 overflow-hidden">
        <div className="grid grid-cols-[60px_1fr_180px_1fr] gap-4 border-b border-line bg-paper-deep/50 px-7 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
          <span>Q</span>
          <span>Conteúdo cobrado</span>
          <span>Erros</span>
          <span>Causa dominante</span>
        </div>
        {porQuestao.map(({ q, erros, dom }, i) => (
          <div key={q.n} className="grid grid-cols-[60px_1fr_180px_1fr] items-center gap-4 border-b border-line px-7 py-4 last:border-0">
            <span className="font-display text-xl">Q{q.n}</span>
            <div>
              <p className="text-sm font-medium">{SKILL[q.skill].nome}</p>
              <p className="font-mono text-[11px] text-ink-faint">{q.enunciado}</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper-deep">
                <motion.div
                  className="h-full rounded-full bg-pen"
                  initial={{ width: 0 }}
                  animate={{ width: `${(erros / total) * 100}%` }}
                  transition={{ type: "spring", stiffness: 100, damping: 20, delay: 0.4 + i * 0.06 }}
                />
              </div>
              <span className="w-10 text-right text-sm tabular-nums">{Math.round((erros / total) * 100)}%</span>
            </div>
            <div className="text-sm">
              {dom ? (
                <>
                  <span className="font-medium">{SKILL[dom[0]].nome}</span>
                  <span className="text-ink-faint"> · {SKILL[dom[0]].serie === "EM" ? "atual" : serieLabel(SKILL[dom[0]].serie)}</span>
                </>
              ) : (
                <span className="text-ink-faint">—</span>
              )}
            </div>
          </div>
        ))}
      </motion.div>
    </div>
  );
}

function Kpi({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex flex-col justify-center p-7">
      <p className={cx("font-display text-[40px] font-medium leading-none tabular-nums", accent && "text-pen")}>{value}</p>
      <p className="mt-2 text-xs text-ink-faint">{label}</p>
    </div>
  );
}
