"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Lock } from "lucide-react";
import type { EstadoHabilidade } from "@/lib/plano";
import {
  EDGES,
  SERIES,
  SERIE_Y,
  SKILL,
  SKILLS,
  allPathEdges,
  heatColor,
  heatOf,
  mainPath,
  serieLabel,
  type Student,
} from "@/lib/data";
import { cx } from "./ui";

const W = 1000;
const H = 640;
/** abaixo desta largura o mapa rola para o lado em vez de encolher (cartões ilegíveis) */
export const MAPA_LARGURA_MIN = 820;
const pct = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });

type Props = {
  students: Student[]; // já corrigidos
  total: number;
  pulse?: Student | null; // acabou de ficar pronto
  selectedNode: string | null;
  selectedStudent: Student | null;
  filtro: "tudo" | "antigos" | "atual";
  onNode: (id: string | null) => void;
  /** modo Plano de aulas: o mapa mostra o estado de cada habilidade em vez do calor */
  plano?: {
    estados: Record<string, EstadoHabilidade>;
    /** habilidades que acabaram de sair de "bloqueada" */
    desbloqueadas: string[];
    /** habilidade da aula em que o marcador está */
    aulaAtual?: string;
  };
};

/** cor de fundo de cada estado no modo Plano (um papel por cor, ver design.md) */
const FUNDO_ESTADO: Record<EstadoHabilidade, string> = {
  lacuna: "#fbe7e2", // pen-soft: raiz de erro ainda não retomada
  retomada: "#e0f3e8", // sage-soft: já trabalhada
  bloqueada: "#f2f2f2", // paper-deep: depende de uma lacuna pendente
  livre: "#ffffff",
};

const ROTULO_ESTADO: Record<EstadoHabilidade, string> = {
  lacuna: "Lacuna",
  retomada: "Retomada",
  bloqueada: "Bloqueada",
  livre: "Liberada",
};

export function SkillMap({ students, total, pulse, selectedNode, selectedStudent, filtro, onNode, plano }: Props) {
  const { raiz, passa } = useMemo(() => heatOf(students), [students]);

  // os cartões têm largura fixa (150px) mas as posições acompanham o palco:
  // encolhe os cartões junto com o palco para não se sobreporem
  const palco = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(1);
  useLayoutEffect(() => {
    const el = palco.current;
    if (!el) return;
    const medir = () => setEscala(Math.min(1, el.clientWidth / W));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const edgeCount = useMemo(() => {
    const c: Record<string, number> = {};
    students.forEach((st) => allPathEdges(st).forEach((e) => (c[e] = (c[e] ?? 0) + 1)));
    return c;
  }, [students]);

  const focus = useMemo(() => {
    if (!selectedStudent) return null;
    const nodes = new Set<string>();
    selectedStudent.respostas.forEach((r) => r.path?.forEach((p) => nodes.add(p)));
    return { nodes, edges: allPathEdges(selectedStudent) };
  }, [selectedStudent]);

  const pulsePath = pulse ? mainPath(pulse) : [];

  return (
    <div ref={palco} className="relative w-full" style={{ aspectRatio: `${W} / ${H}`, minWidth: MAPA_LARGURA_MIN }}>
      {/* faixas das séries */}
      {SERIES.map((sr) => (
        <div
          key={sr}
          className="absolute inset-x-0 flex items-center"
          style={{ top: `${((SERIE_Y[sr] - 52) / H) * 100}%`, height: `${(104 / H) * 100}%` }}
        >
          <div className={cx("absolute inset-x-2 inset-y-1 rounded-2xl", sr === "EM" ? "bg-brand-soft/50" : "bg-surface/40")} />
          <span className="relative ml-5 w-16 text-[11px] font-semibold uppercase leading-tight tracking-[0.12em] text-ink-faint">
            {serieLabel(sr)}
          </span>
        </div>
      ))}

      {/* arestas */}
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible">
        {EDGES.map((e) => {
          const a = SKILL[e.from];
          const b = SKILL[e.to];
          const key = `${e.from}>${e.to}`;
          const n = plano ? 0 : edgeCount[key] ?? 0;
          // no Plano, acende a ligação de uma lacuna retomada até o que ela libera
          const acesa = plano && plano.estados[e.to] === "retomada" && plano.estados[e.from] !== "bloqueada";
          const inFocus = focus?.edges.has(key);
          const dim = focus && !inFocus;
          const my = (a.y + b.y) / 2;
          const d = `M ${a.x} ${a.y} C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`;
          return (
            <g key={key}>
              <path d={d} fill="none" stroke="#e3dccd" strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" opacity={dim ? 0.4 : 1} />
              <motion.path
                d={d}
                fill="none"
                strokeLinecap="round"
                initial={false}
                animate={
                  plano
                    ? { pathLength: acesa ? 1 : 0, stroke: "#0a0a0a", strokeWidth: 2, opacity: acesa ? 1 : 0 }
                    : {
                        pathLength: n > 0 || inFocus ? 1 : 0,
                        stroke: inFocus ? "#d9412f" : heatColor(Math.min(1, n / total + 0.2)),
                        strokeWidth: inFocus ? 4 : 1.5 + (n / total) * 9,
                        opacity: dim ? 0.12 : 1,
                      }
                }
                transition={{ type: "spring", stiffness: 70, damping: 18 }}
              />
              {inFocus && (
                <motion.path
                  d={d}
                  fill="none"
                  stroke="#fff"
                  strokeWidth={2}
                  strokeDasharray="4 14"
                  strokeLinecap="round"
                  animate={{ strokeDashoffset: [0, -36] }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                />
              )}
            </g>
          );
        })}

        {/* partículas: o diagnóstico "desce" até a raiz */}
        <AnimatePresence>
          {pulse &&
            pulsePath.slice(0, -1).map((from, i) => {
              const a = SKILL[from];
              const b = SKILL[pulsePath[i + 1]];
              return (
                <motion.circle
                  key={`${pulse.id}-${i}`}
                  r={6}
                  fill="#d9412f"
                  initial={{ cx: a.x, cy: a.y, opacity: 0 }}
                  animate={{ cx: b.x, cy: b.y, opacity: [0, 1, 1, 0] }}
                  transition={{ delay: i * 0.28, duration: 0.42, ease: "easeIn" }}
                  style={{ filter: "drop-shadow(0 0 6px #d9412f)" }}
                />
              );
            })}
        </AnimatePresence>
      </svg>

      {/* nós */}
      {SKILLS.map((k) => {
        const nRaiz = raiz[k.id] ?? 0;
        const nPassa = passa[k.id] ?? 0;
        // 1.6× para que a raiz dominante (≈ metade da turma) chegue ao vermelho
        const ratio = Math.min(1, Math.max((nRaiz / total) * 1.6, (nPassa / total) * 0.6));
        const hot = ratio > 0.3;
        const filtrado =
          (filtro === "antigos" && k.serie === "EM") || (filtro === "atual" && k.serie !== "EM");
        const dim = filtrado || (focus && !focus.nodes.has(k.id));
        const selected = plano ? plano.aulaAtual === k.id : selectedNode === k.id;
        const isRootOfFocus = selectedStudent?.raiz === k.id;
        const est = plano?.estados[k.id];
        const recemLiberada = plano?.desbloqueadas.includes(k.id) ?? false;

        if (plano && est) {
          return (
            <motion.button
              key={k.id}
              onClick={() => onNode(k.id)}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={pct(k.x, k.y)}
              animate={{ scale: selected ? 1.06 : 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 34 }}
            >
              <motion.span
                className={cx(
                  "relative flex w-[150px] flex-col items-start gap-0.5 rounded-2xl border px-3 py-2.5 text-left",
                  selected || recemLiberada ? "border-ink" : est === "lacuna" ? "border-pen/40" : "border-line",
                )}
                style={{ scale: escala }}
                initial={false}
                animate={{ backgroundColor: FUNDO_ESTADO[est] }}
                transition={{ type: "spring", stiffness: 90, damping: 20 }}
              >
                <span className={cx("text-[12.5px] font-semibold leading-tight", est === "bloqueada" ? "text-ink-soft" : "text-ink")}>
                  {k.nome}
                </span>
                {/* mesma altura do modo diagnóstico: código e estado na mesma linha */}
                <span className="flex items-center gap-1.5 font-mono text-[10px] text-ink-faint">
                  {k.bncc}
                  {(est !== "livre" || recemLiberada) && (
                    <span
                      className={cx(
                        "inline-flex items-center gap-1 whitespace-nowrap font-sans text-[11px] font-semibold",
                        est === "lacuna" && "text-pen",
                        est === "retomada" && "text-sage",
                        est === "bloqueada" && "text-ink-faint",
                        est === "livre" && "text-ink",
                      )}
                    >
                      {est === "lacuna" && <span className="h-1.5 w-1.5 rounded-full bg-pen" />}
                      {est === "retomada" && <Check size={11} strokeWidth={2.5} />}
                      {est === "bloqueada" && <Lock size={10} strokeWidth={2.5} />}
                      {ROTULO_ESTADO[est]}
                    </span>
                  )}
                </span>
              </motion.span>
            </motion.button>
          );
        }

        return (
          <motion.button
            key={k.id}
            onClick={() => onNode(selected ? null : k.id)}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={pct(k.x, k.y)}
            animate={{ opacity: dim ? 0.25 : 1, scale: selected || isRootOfFocus ? 1.08 : 1 }}
            whileHover={{ scale: 1.06 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
          >
            {/* pulso quando o nó recebe um aluno */}
            <AnimatePresence>
              {nRaiz > 0 && (
                <motion.span
                  key={`p${nRaiz}`}
                  className="absolute inset-0 rounded-2xl"
                  initial={{ boxShadow: "0 0 0 0 rgba(217,65,47,.55)" }}
                  animate={{ boxShadow: "0 0 0 22px rgba(217,65,47,0)" }}
                  transition={{ duration: 0.9 }}
                />
              )}
            </AnimatePresence>

            <motion.span
              className={cx(
                "relative flex w-[150px] flex-col items-start gap-0.5 rounded-2xl border px-3 py-2.5 text-left",
                selected ? "border-ink" : "border-white/70",
              )}
              style={{ scale: escala }}
              initial={false}
              animate={{
                backgroundColor: ratio > 0 ? heatColor(ratio) : "#ffffff",
                boxShadow: hot
                  ? "0 10px 30px -10px rgba(217,65,47,.55), 0 0 0 1px rgba(255,255,255,.6) inset"
                  : "0 1px 2px rgba(27,35,64,.06), 0 8px 18px -12px rgba(27,35,64,.25)",
              }}
              transition={{ type: "spring", stiffness: 90, damping: 20 }}
            >
              <span className={cx("text-[12.5px] font-semibold leading-tight", ratio > 0.55 ? "text-white" : "text-ink")}>
                {k.nome}
              </span>
              <span className={cx("font-mono text-[10px]", ratio > 0.55 ? "text-white/75" : "text-ink-faint")}>{k.bncc}</span>

              <AnimatePresence>
                {nRaiz > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    className="absolute -right-2.5 -top-2.5 grid h-7 min-w-7 place-items-center rounded-full bg-ink px-1.5 text-xs font-bold text-white shadow-lift"
                  >
                    <motion.span key={nRaiz} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                      {nRaiz}
                    </motion.span>
                  </motion.span>
                )}
              </AnimatePresence>
              {isRootOfFocus && (
                <motion.span
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-pen px-2 py-0.5 font-mono text-[9px] font-bold text-white"
                >
                  ◉ RAIZ
                </motion.span>
              )}
            </motion.span>
          </motion.button>
        );
      })}
    </div>
  );
}
