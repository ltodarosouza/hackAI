"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { LockOpen } from "lucide-react";
import { SKILL, serieLabel, type Student } from "@/lib/data";
import type { PassoCascata, PlanoAulas } from "@/lib/plano";
import { Modal } from "./modal";
import { Avatar, Bncc, Button, cx } from "./ui";

/** mola sem quique: amortecimento acima do crítico (2·√180 ≈ 27) */
const MOLA_MARCADOR = { type: "spring", stiffness: 180, damping: 32 } as const;

const nome = (id: string) => SKILL[id]?.nome ?? id;
/** para o meio da frase: "Fórmula de Bhaskara" → "fórmula de Bhaskara" */
const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** "a", "a e b", "a, b e c" */
export function lista(itens: string[]) {
  if (itens.length <= 1) return itens[0] ?? "";
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/** frase curta que explica o que a aula destrava */
export function fraseDoPasso(p: PassoCascata) {
  const novas = p.retomadas.filter((r) => r.primeiraVez).map((r) => minuscula(nome(r.skill)));
  const liberadas = p.desbloqueia.map((id) => minuscula(nome(id)));
  if (novas.length && liberadas.length) {
    return `Depois de retomar ${lista(novas)}, ${lista(liberadas)} ${liberadas.length > 1 ? "ficam liberadas" : "fica liberada"}.`;
  }
  if (novas.length) return `Retoma ${lista(novas)} com quem travou ali.`;
  const reforcos = p.retomadas.map((r) => minuscula(nome(r.skill)));
  if (reforcos.length) return `Reforça ${lista(reforcos)} com quem ainda erra neste conteúdo.`;
  return "Nenhuma lacuna da turma aparece nesta aula.";
}

/* ------------------------------ Cascata ------------------------------ */

export function CascataPlano({
  plano,
  passo,
  onPasso,
  onRoteiro,
}: {
  plano: PlanoAulas;
  /** aula em que o marcador está; −1 = antes da primeira */
  passo: number;
  onPasso: (i: number) => void;
  onRoteiro: (i: number) => void;
}) {
  const passos = plano.cascata.passos;
  const caixa = useRef<HTMLDivElement>(null);
  const pontos = useRef<(HTMLSpanElement | null)[]>([]);
  const [ys, setYs] = useState<number[]>([]);
  const reduzir = useReducedMotion();

  // posição vertical de cada ponto do trilho; refaz quando o cartão ativo muda de altura
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => {
      const topo = el.getBoundingClientRect().top;
      setYs(
        pontos.current
          .slice(0, passos.length)
          .map((p) => (p ? p.getBoundingClientRect().top - topo + p.offsetHeight / 2 : 0)),
      );
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [passo, passos.length]);

  const inicio = (ys[0] ?? 0) - 28;
  const fim = ys[ys.length - 1] ?? inicio;
  const alvo = passo < 0 ? inicio : ys[passo] ?? inicio;
  const trilho = Math.max(1, fim - inicio);
  const mola = reduzir ? { duration: 0 } : MOLA_MARCADOR;

  return (
    <div ref={caixa} className="relative">
      {ys.length > 0 && (
        <>
          <span className="absolute left-[15px] w-0.5 -translate-x-1/2 rounded-full bg-line" style={{ top: inicio, height: trilho }} />
          <motion.span
            aria-hidden
            className="absolute left-[15px] w-0.5 origin-top -translate-x-1/2 rounded-full bg-ink"
            style={{ top: inicio, height: trilho }}
            initial={false}
            animate={{ scaleY: (alvo - inicio) / trilho }}
            transition={mola}
          />
          <motion.span
            aria-hidden
            className="absolute left-[15px] top-0 z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink ring-4 ring-paper"
            initial={false}
            animate={{ y: alvo }}
            transition={mola}
          />
        </>
      )}

      <ol className="flex flex-col gap-3 pt-7">
        {passos.map((p, i) => {
          const ativo = i === passo;
          const percorrido = i <= passo;
          const conteudo = plano.aulas[p.aula];
          const dificuldade = plano.cascata.dificuldadeAtual.find((d) => d.skill === p.aula);
          return (
            <li key={p.aula} className="relative pl-9">
              <span
                ref={(el) => {
                  pontos.current[i] = el;
                }}
                className={cx(
                  "absolute left-[15px] top-[26px] h-2.5 w-2.5 -translate-x-1/2 rounded-full border-2",
                  percorrido ? "border-ink bg-ink" : "border-line-strong bg-paper",
                )}
              />
              <div
                role="button"
                tabIndex={0}
                aria-current={ativo ? "step" : undefined}
                onClick={() => onPasso(i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onPasso(i);
                  }
                }}
                className={cx(
                  "cursor-pointer rounded-xl border bg-surface p-4 text-left shadow-card transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:bg-paper-deep",
                  ativo ? "border-ink" : "border-line hover:bg-paper-deep/50",
                )}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
                  Aula {p.ordem} · {p.questoes.map((q) => `Q${q}`).join(", ")}
                </p>
                <p className={cx("mt-1 font-display text-lg font-medium leading-snug", !percorrido && "text-ink-soft")}>
                  {conteudo?.titulo ?? nome(p.aula)}
                </p>

                {p.retomadas.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.retomadas.map((r) => (
                      <span
                        key={r.skill}
                        className={cx(
                          "inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-medium",
                          r.primeiraVez ? "bg-pen-soft text-pen" : "bg-paper-deep text-ink-soft",
                        )}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {r.primeiraVez ? "Retoma" : "Reforça"} {nome(r.skill).toLowerCase()}
                        <span className="tabular-nums opacity-70">· {r.alunos.length}</span>
                      </span>
                    ))}
                  </div>
                )}
                {dificuldade && (
                  <p className="mt-2 text-xs text-ink-soft">
                    {dificuldade.alunos.length} aluno{dificuldade.alunos.length > 1 ? "s" : ""} com dificuldade no próprio conteúdo
                  </p>
                )}

                {ativo && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 border-t border-line pt-3">
                    <p className="flex gap-2 text-sm leading-relaxed text-ink">
                      {p.desbloqueia.length > 0 && <LockOpen size={15} className="mt-0.5 shrink-0" />}
                      {fraseDoPasso(p)}
                    </p>
                    <Button
                      variant="soft"
                      className="mt-3 min-h-11"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRoteiro(i);
                      }}
                    >
                      Ver roteiro da aula
                    </Button>
                  </motion.div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* --------------------------- Roteiro da aula --------------------------- */

export function RoteiroAula({
  plano,
  indice,
  students,
  onClose,
}: {
  plano: PlanoAulas;
  indice: number | null;
  students: Student[];
  onClose: () => void;
}) {
  const p = indice === null ? undefined : plano.cascata.passos[indice];
  return (
    <Modal open={!!p} onClose={onClose} width={680}>
      {p && <Roteiro plano={plano} p={p} students={students} />}
    </Modal>
  );
}

function Roteiro({ plano, p, students }: { plano: PlanoAulas; p: PassoCascata; students: Student[] }) {
  const c = plano.aulas[p.aula];
  const k = SKILL[p.aula];
  const porId = Object.fromEntries(students.map((s) => [s.id, s]));
  const naTurma = new Set([p.aula, ...p.retomadas.map((r) => r.skill)]);
  // só o que a correção mostrou nesta turma
  const momentos = c?.momentos.filter((m) => !m.retomada || naTurma.has(m.retomada)) ?? [];
  const erros = c?.errosEsperados.filter((e) => naTurma.has(e.skill)) ?? [];
  const minutos = momentos.reduce((soma, m) => soma + m.minutos, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="pr-10">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
          Aula {p.ordem} · {p.questoes.map((q) => `Q${q}`).join(", ")}
        </p>
        <h2 className="mt-1 font-display text-[26px] font-medium leading-tight tracking-tight">{c?.titulo ?? k?.nome}</h2>
        {k && (
          <p className="mt-2 flex items-center gap-2 text-xs text-ink-faint">
            <Bncc code={k.bncc} /> {k.serie === "EM" ? "Conteúdo atual" : serieLabel(k.serie)}
          </p>
        )}
      </div>

      {!c ? (
        <p className="text-sm text-ink-soft">O roteiro desta aula ainda não foi montado.</p>
      ) : (
        <>
          <div className="rounded-xl bg-paper-deep p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">Por que nesta ordem</p>
            <p className="mt-1 text-sm leading-relaxed text-ink">{c.porQue}</p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">Objetivo</p>
            <p className="mt-1 text-sm leading-relaxed">{c.objetivo}</p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">
              Roteiro · <span className="tabular-nums">{minutos}</span> min
            </p>
            <ol className="mt-2 flex flex-col divide-y divide-line">
              {/* o texto vem do agente e pode repetir (ex.: dois "Desenvolvimento"): a chave é a posição */}
              {momentos.map((m, i) => (
                <li key={`${i}-${m.nome}`} className="grid grid-cols-[56px_1fr] gap-3 py-3">
                  <span className="pt-0.5 text-sm tabular-nums text-ink-faint">{m.minutos} min</span>
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      {m.retomada && <span className="h-1.5 w-1.5 rounded-full bg-pen" />}
                      {m.nome}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{m.descricao}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}

      {p.retomadas.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">Quem precisa da retomada</p>
          <div className="mt-2 flex flex-col gap-3">
            {p.retomadas.map((r) => (
              <div key={r.skill}>
                <p className="text-sm font-medium">
                  {nome(r.skill)} <span className="text-ink-faint">· {r.alunos.length} alunos</span>
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {r.alunos.map((id) => porId[id]).filter(Boolean).map((s) => (
                    <span key={s.id} className="flex items-center gap-1.5 rounded-xl bg-paper-deep py-1 pl-1 pr-2.5 text-xs">
                      <Avatar st={s} size={20} />
                      {s.nome.split(" ")[0]}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {c && erros.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">Erros para esperar</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm">
            {erros.map((e, i) => (
              <li key={`${i}-${e.erro}`} className="flex gap-2">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-pen" />
                {e.erro}
              </li>
            ))}
          </ul>
        </div>
      )}

      {c && (
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">Para checar no quadro</p>
            <ul className="mt-2 flex flex-col gap-1.5 font-mono text-[13px] text-ink-soft">
              {c.checagem.map((q, i) => (
                <li key={`${i}-${q}`}>{q}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-faint">Para preparar</p>
            <ul className="mt-2 flex flex-col gap-1.5 text-sm text-ink-soft">
              {c.preparo.map((q, i) => (
                <li key={`${i}-${q}`}>{q}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <p className="border-t border-line pt-4 text-xs text-ink-faint">Este plano é só para você. Nada aqui é enviado aos alunos.</p>
    </div>
  );
}
