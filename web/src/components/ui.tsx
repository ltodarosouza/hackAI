"use client";

import { motion } from "motion/react";
import type { ExamStatus } from "@/lib/demo-store";
import { SKILL, serieLabel, type Student } from "@/lib/data";

export const spring = { type: "spring", stiffness: 380, damping: 32 } as const;
export const softSpring = { type: "spring", stiffness: 180, damping: 24 } as const;

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Avatar({ st, size = 32, ring }: { st: Pick<Student, "nome" | "iniciais" | "cor">; size?: number; ring?: string }) {
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full font-semibold text-ink"
      style={{
        width: size,
        height: size,
        background: st.cor,
        fontSize: size * 0.36,
        boxShadow: ring ? `0 0 0 2px #fff, 0 0 0 4px ${ring}` : "0 0 0 2px #fff",
      }}
      title={st.nome}
    >
      {st.iniciais}
    </span>
  );
}

export function Bncc({ code, className }: { code: string; className?: string }) {
  return (
    <span
      className={cx(
        "rounded-xl bg-paper-deep px-1.5 py-0.5 font-mono text-[11px] tracking-tight text-ink-soft",
        className,
      )}
    >
      {code}
    </span>
  );
}

export function SkillChip({ id, tone = "pen" }: { id: string; tone?: "pen" | "ink" }) {
  const k = SKILL[id];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-medium",
        tone === "pen" ? "bg-pen-soft text-pen" : "bg-paper-deep text-ink-soft",
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {k.nome}
      <span className="opacity-60">· {k.serie === "EM" ? "atual" : serieLabel(k.serie)}</span>
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "soft" }) {
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      transition={spring}
      className={cx(
        "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors",
        variant === "primary" && "bg-ink text-white shadow-lift hover:bg-[#2a2a2a]",
        variant === "soft" && "bg-paper-deep text-ink hover:bg-line",
        variant === "ghost" && "text-ink-soft hover:bg-paper-deep hover:text-ink",
        className,
      )}
      {...(props as object)}
    >
      {children}
    </motion.button>
  );
}

const STATUS_META: Record<ExamStatus, { label: string; color: string; p: number }> = {
  aguardando: { label: "Aguardando foto", color: "#c4c4c4", p: 0 },
  recebida: { label: "Recebida", color: "#8a8a8a", p: 0.15 },
  lendo: { label: "Lendo raciocínio", color: "#2456d6", p: 0.5 },
  corrigindo: { label: "Diagnosticando", color: "#e6b012", p: 0.8 },
  pronta: { label: "Corrigida", color: "#2f9e63", p: 1 },
};

export const statusMeta = (s: ExamStatus) => STATUS_META[s];

/** anel de progresso em volta do avatar */
export function StatusRing({ status, size = 40, children }: { status: ExamStatus; size?: number; children?: React.ReactNode }) {
  const m = STATUS_META[status];
  const r = size / 2 - 2;
  const c = 2 * Math.PI * r;
  const busy = status === "lendo" || status === "corrigindo";
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ece7dc" strokeWidth={2.5} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={m.color}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray={c}
          animate={{ strokeDashoffset: c * (1 - m.p), stroke: m.color }}
          transition={softSpring}
        />
      </svg>
      {busy && (
        <motion.span
          className="absolute inset-0 rounded-xl"
          style={{ boxShadow: `0 0 0 0 ${m.color}` }}
          animate={{ boxShadow: [`0 0 0 0 ${m.color}55`, `0 0 0 8px ${m.color}00`] }}
          transition={{ duration: 1.1, repeat: Infinity }}
        />
      )}
      {children}
    </span>
  );
}

/** barra segmentada horizontal (estilo "janela de contexto"). Os segmentos preenchem em ordem; o que sobra fica no trilho cinza. */
export function SegmentedBar({
  total,
  segments,
  label,
  track = "#e2e2e2",
}: {
  total: number;
  /** em ordem de preenchimento; cada value é a quantidade daquele segmento */
  segments: { value: number; color: string }[];
  label: string;
  /** cor do trilho (o que ainda falta) */
  track?: string;
}) {
  return (
    <div role="img" aria-label={label} className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full" style={{ background: track }}>
      {segments.map((sg, i) => (
        <motion.div
          key={i}
          className="h-full origin-left"
          style={{ background: sg.color }}
          initial={{ width: 0 }}
          animate={{ width: `${total > 0 ? (Math.min(sg.value, total) / total) * 100 : 0}%` }}
          transition={{ ...softSpring, delay: 0.3 + i * 0.1 }}
        />
      ))}
    </div>
  );
}

/** número que conta até o valor */
export function Counter({ value, className }: { value: number; className?: string }) {
  return (
    <motion.span
      key={value}
      initial={{ y: 12, opacity: 0, filter: "blur(4px)" }}
      animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
      transition={spring}
      className={cx("inline-block tabular-nums", className)}
    >
      {value}
    </motion.span>
  );
}

export function SectionTitle({ eyebrow, title, children }: { eyebrow?: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-6">
      <div>
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">{eyebrow}</p>}
        <h1 className="font-display text-[32px] font-medium leading-tight tracking-tight text-ink">{title}</h1>
      </div>
      {children}
    </div>
  );
}
