"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { CorrecaoProva } from "@/lib/api";

type Fase = "recebida" | "lendo" | "corrigindo" | "pronta";
type Props = {
  foto: string;
  nome: string;
  fase: Fase;
  correcao: CorrecaoProva | undefined;
  inicioEm?: number;
  highlightQ?: number | null;
  onHoverQ?: (q: number | null) => void;
};

type PassoRoteiro = {
  t: number;
  acao: string;
  duracao: number;
  questao?: number;
  caixa?: [number, number, number, number];
  para?: [number, number];
  linha?: number;
  texto?: string;
  tom?: string;
};

const MAX_DURACAO_MS = 12_000;
const MIN_DURACAO_MS = 6_000;

/** Duração visual compacta derivada do roteiro produzido pelo backend. */
export function duracaoCorrecao(correcao: CorrecaoProva): number {
  const passos = correcao.roteiro as PassoRoteiro[];
  const segundos = passos.reduce((fim, passo) => Math.max(fim, passo.t + Math.max(0, passo.duracao)), 0);
  if (!Number.isFinite(segundos) || segundos <= 0) return MIN_DURACAO_MS;
  return Math.min(MAX_DURACAO_MS, Math.max(MIN_DURACAO_MS, segundos * 1000));
}

function retangulo([x0, y0, x1, y1]: [number, number, number, number]) {
  return { x: x0 * 1000, y: y0 * 1000, width: Math.max(0, (x1 - x0) * 1000), height: Math.max(0, (y1 - y0) * 1000) };
}

export function CorrecaoFotoAnimada({ foto, nome, fase, correcao, inicioEm, highlightQ, onHoverQ }: Props) {
  const reduzido = useReducedMotion();
  const [agora, setAgora] = useState(() => Date.now());
  const passos = useMemo(() => (correcao?.roteiro ?? []) as PassoRoteiro[], [correcao]);
  const duracao = correcao ? duracaoCorrecao(correcao) : 0;
  const escala = correcao && duracao ? duracao / Math.max(1, passos.reduce((fim, p) => Math.max(fim, p.t + Math.max(0, p.duracao)), 0) * 1000) : 1;
  const progressoMs = inicioEm == null ? 0 : Math.max(0, agora - inicioEm);
  const tempoRoteiro = escala > 0 ? progressoMs / escala / 1000 : 0;

  useEffect(() => {
    if (fase === "pronta" || inicioEm == null) return;
    const frame = window.setInterval(() => setAgora(Date.now()), 80);
    return () => window.clearInterval(frame);
  }, [fase, inicioEm]);

  const passoAtual = useMemo(() => passos.find((p) => tempoRoteiro >= p.t && tempoRoteiro < p.t + Math.max(p.duracao, 0.08)), [passos, tempoRoteiro]);
  const final = fase === "pronta";
  const caixasLidas = final ? [] : passos.filter((p) => (p.acao === "marcar" || p.acao === "reler") && p.t <= tempoRoteiro && p.caixa);
  const circulos = (final ? passos.filter((p) => p.acao === "circular") : passos.filter((p) => p.acao === "circular" && p.t <= tempoRoteiro)).filter((p) => p.caixa);
  const bilhetes = (final ? passos.filter((p) => p.acao === "escrever") : passos.filter((p) => p.acao === "escrever" && p.t <= tempoRoteiro)).filter((p) => p.caixa && p.texto);
  const status = fase === "recebida" ? "Foto recebida" : fase === "lendo" ? "Lendo a prova" : fase === "corrigindo" ? "Conferindo as respostas" : "Correção pronta";

  return (
    <figure className="relative mx-auto w-full max-w-[900px] overflow-hidden rounded-2xl border border-line bg-surface shadow-paper">
      <div className="relative w-full">
        <img
          src={foto}
          alt={`Prova de ${nome}`}
          className="block h-auto w-full select-none"
          draggable={false}
        />
        {correcao && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label="Marcações da correção">
            {caixasLidas.map((p, i) => p.caixa && (
              <motion.rect key={`leitura-${i}`} {...retangulo(p.caixa)} rx="8" fill="rgba(36,86,214,.10)" stroke="#2456d6" strokeWidth="3" strokeDasharray="7 6" />
            ))}
            {circulos.map((p, i) => {
              const box = retangulo(p.caixa!);
              const q = p.questao;
              const isDim = highlightQ != null && q !== highlightQ;
              return (
                <g key={`circulo-${i}`} className="pointer-events-auto cursor-pointer" onMouseEnter={() => q != null && onHoverQ?.(q)} onMouseLeave={() => onHoverQ?.(null)} onFocus={() => q != null && onHoverQ?.(q)} onBlur={() => onHoverQ?.(null)} tabIndex={0} role="button" aria-label={`Questão ${q ?? ""}`}>
                  <motion.ellipse
                    cx={box.x + box.width / 2} cy={box.y + box.height / 2}
                    rx={Math.max(25, box.width / 2 + 12)} ry={Math.max(18, box.height / 2 + 10)}
                    fill="none" stroke="#d9412f" strokeWidth="5" strokeLinecap="round"
                    initial={final || reduzido ? false : { pathLength: 0, opacity: 0.65 }}
                    animate={{ pathLength: 1, opacity: isDim ? 0.28 : 1 }}
                    transition={{ duration: reduzido ? 0 : 0.72, ease: "easeOut" }}
                  />
                </g>
              );
            })}
            {bilhetes.map((p, i) => {
              const b = retangulo(p.caixa!);
              const x = Math.min(820, Math.max(12, b.x + b.width + 12));
              const y = Math.min(940, Math.max(24, b.y - 10));
              return (
                <foreignObject key={`bilhete-${i}`} x={x} y={y} width="176" height="68" className="overflow-visible">
                  <motion.div
                    initial={final || reduzido ? false : { opacity: 0, y: 8, rotate: -2 }}
                    animate={{ opacity: 1, y: 0, rotate: -2 }}
                    transition={{ duration: reduzido ? 0 : 0.38, delay: reduzido ? 0 : 0.16 }}
                    className="rounded-md border border-pen/20 bg-[#fffdfb] px-2.5 py-1.5 font-hand text-[20px] leading-tight text-pen shadow-card"
                  >{p.texto}</motion.div>
                </foreignObject>
              );
            })}
            {!final && passoAtual?.acao === "cursor_ir" && passoAtual.para && (
              <motion.circle cx={passoAtual.para[0] * 1000} cy={passoAtual.para[1] * 1000} r="7" fill="#2456d6" initial={false} animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 0.8, repeat: Infinity }} />
            )}
          </svg>
        )}
        {!final && fase !== "recebida" && !correcao && (
          <motion.div aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-1 bg-brand/70 shadow-[0_0_18px_rgba(36,86,214,.45)]" initial={{ top: "8%" }} animate={reduzido ? { opacity: [0.35, 0.8] } : { top: ["8%", "92%", "8%"] }} transition={reduzido ? { duration: 1.2, repeat: Infinity } : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }} />
        )}
      </div>
      <figcaption className="flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3 text-sm">
        <span className="min-w-0 truncate font-medium text-ink">{nome}</span>
        <span className="shrink-0 rounded-full bg-paper-deep px-3 py-1 text-ink-soft">{status}</span>
      </figcaption>
    </figure>
  );
}
