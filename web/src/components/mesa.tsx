"use client";

/* ==================================================================
   A mesa do professor (design.md §11), em peças reaproveitáveis.
   Mesmos números da tela inicial: fichas com fita que caem na mesa
   (spring 240/17, ~80ms entre itens), inclinação determinística,
   caneta vermelha desenhada DEPOIS que o papel assenta, lápis cinza.
   Tudo cai para cross-fade com prefers-reduced-motion (globals.css +
   MotionConfig reducedMotion="user").
   ================================================================== */

import { useEffect, useState } from "react";
import { animate, motion } from "motion/react";
import { cx } from "./ui";

/** etapas da prova em linguagem do dia a dia (design.md: sem "diagnóstico", "raciocínio", "status") */
export const ETAPA_SIMPLES: Record<string, string> = {
  aguardando: "Aguardando foto",
  enviando: "Enviando foto",
  recebida: "Foto recebida",
  lendo: "Lendo a prova",
  corrigindo: "Corrigindo",
  pronta: "Corrigida",
};
export const etapa = (s: string) => ETAPA_SIMPLES[s] ?? s;

/** curva dos números que crescem: arranca e desacelera bem no fim (ease-out expo) */
export const CRESCER = [0.16, 1, 0.3, 1] as const;

/**
 * Número que cresce de 0 até o valor, bem suave.
 * `casas` > 0 para decimais (formato brasileiro, com vírgula). Com `contar` falso, já aparece pronto.
 */
export function Conta({
  valor,
  contar = true,
  atraso = 0,
  duracao = 1.8,
  casas = 0,
}: {
  valor: number;
  contar?: boolean;
  atraso?: number;
  duracao?: number;
  casas?: number;
}) {
  const [v, setV] = useState(contar ? 0 : valor);
  useEffect(() => {
    if (!contar) {
      setV(valor);
      return;
    }
    const ctrl = animate(0, valor, { duration: duracao, delay: atraso, ease: CRESCER, onUpdate: setV });
    return () => ctrl.stop();
  }, [valor, contar, atraso, duracao]);
  return <span className="tabular-nums">{v.toFixed(casas).replace(".", ",")}</span>;
}

/** cores das fitas (post-it) e da tinta dos dados — tokens do @theme */
export const POSTIT = {
  rosa: "var(--color-postit-rosa)",
  amarelo: "var(--color-postit-amarelo)",
  azul: "var(--color-postit-azul)",
  verde: "var(--color-postit-verde)",
} as const;
export const TINTA = {
  rosa: "var(--color-tinta-rosa)",
  amarelo: "var(--color-tinta-amarelo)",
  azul: "var(--color-tinta-azul)",
} as const;

const PEN = "#d9412f";

/** inclinação determinística, para as folhas não ficarem todas alinhadas */
export const tilt = (i: number) => [-1.4, 0.9, -0.6, 1.2, -1, 0.7][((i % 6) + 6) % 6];

/** "cair na mesa": entra de cima, girado, e assenta torto (mesmo gesto da tela inicial) */
export const cairNaMesa = (i: number, base = 0.15) => ({
  initial: { opacity: 0, y: -36, rotate: tilt(i) * 6, scale: 0.9 },
  animate: { opacity: 1, y: 0, rotate: tilt(i), scale: 1 },
  transition: { type: "spring", stiffness: 240, damping: 17, delay: base + i * 0.08 } as const,
});

/** quando o papel de índice i termina de assentar (para a caneta vir depois) */
export const assentou = (i: number, base = 0.15) => base + i * 0.08 + 0.75;

/** fita adesiva torta no topo de uma ficha */
export function Fita({ cor, i }: { cor: string; i: number }) {
  return (
    <span
      aria-hidden
      className="absolute -top-2.5 left-1/2 h-5 w-14 -translate-x-1/2 opacity-80"
      style={{ background: cor, rotate: `${-tilt(i) * 3}deg`, boxShadow: "0 1px 1px rgb(10 10 10 / .06)" }}
    />
  );
}

/**
 * Ficha de papel presa com fita. Cai na mesa e, no hover, endireita
 * (é o papel que reage ao mouse — nunca o botão).
 */
export function Ficha({
  i,
  fita,
  className,
  children,
  base,
  as = "div",
  ...rest
}: {
  i: number;
  fita: string;
  className?: string;
  children: React.ReactNode;
  base?: number;
  as?: "div" | "button";
} & Omit<React.HTMLAttributes<HTMLElement>, "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd">) {
  const Comp = as === "button" ? motion.button : motion.div;
  return (
    <Comp
      {...cairNaMesa(i, base)}
      whileHover={{ rotate: 0, y: -3 }}
      className={cx("relative bg-surface text-left", className)}
      style={{ boxShadow: "var(--shadow-card)", borderRadius: 6 }}
      {...(rest as object)}
    >
      <Fita cor={fita} i={i} />
      {children}
    </Comp>
  );
}

/** círculo de caneta vermelha em volta de um número (o que é mais urgente) */
export function PenCircle({ delay }: { delay: number }) {
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute -inset-x-3 -inset-y-2 h-[calc(100%+16px)] w-[calc(100%+24px)] overflow-visible"
      viewBox="0 0 100 60"
      preserveAspectRatio="none"
    >
      <motion.path
        d="M 14 34 C 8 12, 72 2, 92 18 C 104 30, 88 54, 52 56 C 22 58, 2 46, 6 30 C 8 20, 24 12, 38 10"
        fill="none"
        stroke={PEN}
        strokeWidth={2.2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ delay, duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
      />
    </svg>
  );
}

/** sublinhado de caneta vermelha (o "por quê" que importa) */
export function PenUnderline({ delay, className }: { delay: number; className?: string }) {
  return (
    <svg aria-hidden className={cx("pointer-events-none absolute -bottom-1.5 left-0 w-full", className)} viewBox="0 0 200 12" preserveAspectRatio="none">
      <motion.path
        d="M2 8 C 50 2, 120 12, 198 5"
        stroke={PEN}
        strokeWidth="3.5"
        fill="none"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay, duration: 0.7, ease: "easeOut" }}
      />
    </svg>
  );
}

/** ✗ riscado a caneta: dois traços desenhados um depois do outro */
export function PenX({ delay = 0, size = 22 }: { delay?: number; size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className="shrink-0 overflow-visible">
      {[
        "M5 5.5 C 9 9.5, 14 14.5, 19 19",
        "M19 5 C 15 9, 10 14, 5.5 19",
      ].map((d, i) => (
        <motion.path
          key={d}
          d={d}
          fill="none"
          stroke={PEN}
          strokeWidth={3}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: delay + i * 0.18, duration: 0.22, ease: "easeOut" }}
        />
      ))}
    </svg>
  );
}

/** ✓ a lápis, discreto */
export function PencilCheck({ size = 20 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
      <path d="M4.5 12.5 C 6.5 14.5, 8 16.5, 9.5 18 C 12.5 13, 15.5 9, 20 5.5" fill="none" stroke="#b5b5b5" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** risco de lápis cinza depois de uma data escrita à mão */
export function RiscoLapis() {
  return (
    <svg aria-hidden className="h-2 flex-1" viewBox="0 0 300 8" preserveAspectRatio="none">
      <path d="M1 4 C 80 2, 160 6, 299 3" stroke="var(--color-pencil-line)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}
