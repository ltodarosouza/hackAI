"use client";

import { motion } from "motion/react";
import { EDGES, SKILL, SKILLS, STUDENTS, heatColor, heatOf } from "@/lib/data";

/** miniatura do mapa de calor (sem interação) */
export function MiniMap({ className, animate = true }: { className?: string; animate?: boolean }) {
  const { raiz, passa } = heatOf(STUDENTS);
  const total = STUDENTS.length;
  return (
    <svg viewBox="100 20 820 600" className={className}>
      {EDGES.map((e, i) => {
        const a = SKILL[e.from];
        const b = SKILL[e.to];
        const hot = (passa[e.from] ?? 0) > 0 && (passa[e.to] ?? 0) > 0;
        return (
          <motion.line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={hot ? "#ec8466" : "#ddd5c4"}
            strokeWidth={hot ? 5 : 3}
            strokeLinecap="round"
            initial={animate ? { pathLength: 0 } : false}
            animate={{ pathLength: 1 }}
            transition={{ delay: 0.2 + i * 0.03, duration: 0.6 }}
          />
        );
      })}
      {SKILLS.map((k, i) => {
        const ratio = Math.max((raiz[k.id] ?? 0) / total, ((passa[k.id] ?? 0) / total) * 0.45);
        return (
          <motion.circle
            key={k.id}
            cx={k.x}
            cy={k.y}
            r={raiz[k.id] ? 30 : 20}
            fill={heatColor(ratio)}
            stroke="#fff"
            strokeWidth={5}
            initial={animate ? { scale: 0 } : false}
            animate={{ scale: 1 }}
            style={{ transformOrigin: `${k.x}px ${k.y}px` }}
            transition={{ delay: 0.4 + i * 0.04, type: "spring", stiffness: 260, damping: 18 }}
          />
        );
      })}
    </svg>
  );
}
