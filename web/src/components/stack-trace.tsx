"use client";

import { motion } from "motion/react";
import { PROVA, SKILL, serieLabel, type Student } from "@/lib/data";
import { Bncc, cx } from "./ui";

/** o "stack trace" do aluno: do conteúdo cobrado até a habilidade-raiz */
export function StackTrace({
  st,
  highlightQ,
  onHoverQ,
}: {
  st: Student;
  highlightQ?: number | null;
  onHoverQ?: (q: number | null) => void;
}) {
  const falhas = st.respostas.filter((r) => r.status === "errada");
  const brancos = st.respostas.filter((r) => r.status === "branco");
  let line = 0;
  const d = () => 0.25 + line++ * 0.09;

  return (
    <div className="flex flex-col gap-4">
      <RootCard st={st} />

      <div className="overflow-hidden rounded-2xl border border-line bg-[#fbfaf6]">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <span className="font-mono text-[11px] text-ink-faint">stacktrace · {st.id}.prova</span>
          <span className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
            <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
            <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          </span>
        </div>

        <div className="flex flex-col gap-1 p-3 font-mono text-[12.5px]">
          {falhas.length === 0 && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-2 py-3 text-sage">
              ✓ nenhuma exceção — todas as habilidades usadas corretamente
            </motion.p>
          )}

          {falhas.map((r) => {
            const qSkill = r.questaoSkill !== undefined ? r.questaoSkill : PROVA.questoes.find((x) => x.n === r.q)?.skill ?? null;
            const path = r.path ?? [];
            const active = highlightQ === r.q;
            return (
              <div
                key={r.q}
                onMouseEnter={() => onHoverQ?.(r.q)}
                onMouseLeave={() => onHoverQ?.(null)}
                className={cx(
                  "rounded-xl px-2 py-2 transition-colors",
                  active ? "bg-pen-soft/70" : highlightQ != null ? "opacity-40" : "hover:bg-paper-deep/70",
                )}
              >
                <motion.p
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: d() }}
                  className="flex items-center gap-2 text-pen"
                >
                  <span className="font-bold">✕ Q{r.q}</span>
                  {qSkill && SKILL[qSkill] ? (
                    <>
                      <span className="text-ink truncate">{SKILL[qSkill].nome}</span>
                      <Bncc code={SKILL[qSkill].bncc} className="ml-auto" />
                    </>
                  ) : (
                    <span className="text-ink truncate">{r.enunciado || `Questão ${r.q}`}</span>
                  )}
                </motion.p>
                {path.slice(1).map((p, i) => {
                  const skill = SKILL[p];
                  if (!skill) return null;
                  const isRoot = i === path.length - 2;
                  return (
                    <motion.p
                      key={p}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: d() }}
                      className="flex items-center gap-2 pl-5 text-ink-soft"
                      style={{ paddingLeft: 20 + i * 10 }}
                    >
                      <span className="text-ink-faint">at</span>
                      <span className={isRoot ? "font-semibold text-ink" : ""}>{skill.nome}</span>
                      <span className="text-ink-faint">{skill.serie === "EM" ? "EM" : skill.serie}</span>
                      {isRoot && (
                        <motion.span
                          initial={{ scale: 0 }}
                          animate={{ scale: [0, 1.25, 1] }}
                          transition={{ delay: d() + 0.1, duration: 0.45 }}
                          className="ml-auto rounded-full bg-pen px-2 py-0.5 text-[10px] font-bold tracking-wide text-white"
                        >
                          ◉ RAIZ
                        </motion.span>
                      )}
                    </motion.p>
                  );
                })}
                {path.length === 1 && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: d() }} className="pl-5 text-ink-faint">
                    ↳ falha no próprio conteúdo atual
                  </motion.p>
                )}
                {r.citacao && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: d() }}
                    className="mt-1.5 flex items-baseline gap-2 pl-5 text-[12px]"
                  >
                    <span className="rounded bg-white px-1.5 py-0.5 font-hand text-[17px] text-ink shadow-[0_0_0_1px_var(--color-line)]">
                      “{r.citacao}”
                    </span>
                    <span className="text-ink-faint">— {r.misconception?.toLowerCase()}</span>
                  </motion.p>
                )}
              </div>
            );
          })}

          {brancos.map((r) => (
            <motion.p
              key={r.q}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: d() }}
              className="px-2 py-1.5 text-ink-faint"
            >
              ○ Q{r.q} sem evidência no papel — não entra no diagnóstico
            </motion.p>
          ))}
        </div>
      </div>
    </div>
  );
}

function RootCard({ st }: { st: Student }) {
  if (!st.raiz) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-sage-soft p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sage">Diagnóstico</p>
        <p className="mt-1 font-display text-2xl font-medium">Domina os pré-requisitos</p>
        {st.tipo === "lapso" && st.evidencia && (
          <p className="mt-2 text-sm text-ink-soft">
            Um erro pontual (lapso): errou {st.evidencia.erros} de {st.evidencia.usos} vezes que usou a habilidade.
          </p>
        )}
      </motion.div>
    );
  }
  const k = SKILL[st.raiz];
  if (!k) {
    return (
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-sage-soft p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sage">Diagnóstico</p>
        <p className="mt-1 font-display text-2xl font-medium">Habilidade-raiz não identificada</p>
      </motion.div>
    );
  }
  const atual = k.serie === "EM";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cx("relative overflow-hidden rounded-2xl p-5", atual ? "bg-brand-soft" : "bg-pen-soft")}
    >
      <p className={cx("text-xs font-semibold uppercase tracking-[0.14em]", atual ? "text-brand" : "text-pen")}>
        Habilidade-raiz
      </p>
      <p className="mt-1 font-display text-[26px] font-medium leading-tight">{k.nome}</p>
      <div className="mt-2 flex items-center gap-2 text-sm text-ink-soft">
        <Bncc code={k.bncc} className="bg-white/70" />
        <span>{atual ? "conteúdo atual" : serieLabel(k.serie)}</span>
      </div>
      {st.evidencia && (
        <div className="mt-4 flex items-center gap-3">
          <div className="flex gap-1">
            {Array.from({ length: st.evidencia.usos }).map((_, i) => (
              <motion.span
                key={i}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.3 + i * 0.1, type: "spring", stiffness: 400, damping: 15 }}
                className={cx("h-3 w-3 rounded-full", i < st.evidencia!.erros ? (atual ? "bg-brand" : "bg-pen") : "bg-white")}
              />
            ))}
          </div>
          <p className="text-sm text-ink-soft">
            <b className="text-ink">Lacuna</b> · errou {st.evidencia.erros} de {st.evidencia.usos} vezes que usou
          </p>
        </div>
      )}
    </motion.div>
  );
}
