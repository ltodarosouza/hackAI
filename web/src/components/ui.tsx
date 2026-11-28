"use client";

import { motion } from "motion/react";
import type { ExamStatus } from "@/lib/demo-store";
import { SKILL, serieLabel, type Student } from "@/lib/data";

export const spring = { type: "spring", stiffness: 380, damping: 32 } as const;
export const softSpring = { type: "spring", stiffness: 180, damping: 24 } as const;

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Avatar({ st, size = 32, ring }: { st: Student; size?: number; ring?: string }) {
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
        "rounded-md bg-paper-deep px-1.5 py-0.5 font-mono text-[11px] tracking-tight text-ink-soft",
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
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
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
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.97 }}
      transition={spring}
      className={cx(
        "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors",
        variant === "primary" && "bg-ink text-white shadow-lift hover:bg-brand",
        variant === "soft" && "bg-brand-soft text-brand hover:bg-[#dde2f5]",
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
  aguardando: { label: "Aguardando foto", color: "#c9c2b2", p: 0 },
  recebida: { label: "Recebida", color: "#9399ad", p: 0.15 },
  lendo: { label: "Lendo raciocínio", color: "#2b3a8c", p: 0.5 },
  corrigindo: { label: "Diagnosticando", color: "#d99a2b", p: 0.8 },
  pronta: { label: "Corrigida", color: "#4f9474", p: 1 },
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
          className="absolute inset-0 rounded-full"
          style={{ boxShadow: `0 0 0 0 ${m.color}` }}
          animate={{ boxShadow: [`0 0 0 0 ${m.color}55`, `0 0 0 8px ${m.color}00`] }}
          transition={{ duration: 1.1, repeat: Infinity }}
        />
      )}
      {children}
    </span>
  );
}

/** anel segmentado (estilo "janela de contexto"). Os segmentos preenchem em ordem; o que sobra fica no trilho cinza. */
export function SegmentedRing({
  total,
  segments,
  size = 104,
  label,
}: {
  total: number;
  /** em ordem de preenchimento; cada value é a quantidade daquele segmento */
  segments: { value: number; color: string }[];
  size?: number;
  label: string;
}) {
  const stroke = Math.max(6, Math.round(size / 11));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let start = 0;
  return (
    <svg role="img" aria-label={label} width={size} height={size} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ddd5c4" strokeWidth={stroke} />
      {segments.map((sg, i) => {
        const len = total > 0 ? (Math.min(sg.value, total) / total) * c : 0;
        const offset = -start;
        start += len;
        return (
          <motion.circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={sg.color}
            strokeWidth={stroke}
            strokeDashoffset={offset}
            initial={{ strokeDasharray: `0 ${c}` }}
            animate={{ strokeDasharray: `${len} ${c}` }}
            transition={{ ...softSpring, delay: 0.3 + i * 0.1 }}
          />
        );
      })}
    </svg>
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
