"use client";

import { motion } from "motion/react";
import { PROVA, SKILL, serieLabel, type Answer, type Student } from "@/lib/data";
import { cx } from "./ui";

/* ==================================================================
   A "foto" da prova. Hoje é renderizada em HTML para a demo visual;
   depois troque o miolo por <img src={fotoEndireitada}> e mantenha a
   camada de anotações em SVG por cima (as coordenadas são conhecidas
   porque a prova tem layout fixo).
   ================================================================== */

const PEN = "#d9412f";
const PENCIL = "#2f3554";

type Props = {
  st: Student;
  annotated: boolean;
  highlightQ?: number | null;
  onHoverQ?: (q: number | null) => void;
};

export function ExamPaper({ st, annotated, highlightQ, onHoverQ }: Props) {
  const tilt = ((st.nome.length % 5) - 2) * 0.25;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, rotate: tilt - 1.5, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, rotate: tilt, scale: 1 }}
      transition={{ type: "spring", stiffness: 160, damping: 22 }}
      className="ruled relative mx-auto w-full max-w-[740px] rounded-[6px] pb-12 pl-12 pr-[180px] pt-10"
      style={{ boxShadow: "var(--shadow-paper)" }}
    >
      {/* marcadores de canto (usados para endireitar a foto) */}
      {["left-3 top-3", "right-3 top-3", "left-3 bottom-3", "right-3 bottom-3"].map((p) => (
        <span key={p} className={cx("absolute h-4 w-4 rounded-[2px] bg-ink", p)} />
      ))}

      {/* cabeçalho */}
      <div className="-mr-[140px] mb-6 flex items-start justify-between border-b-2 border-ink/80 pb-4">
        <div className="text-[13px] leading-relaxed text-ink">
          <p className="font-semibold uppercase tracking-wide">{PROVA.escola}</p>
          <p>
            {PROVA.titulo} · Turma {PROVA.turma}
          </p>
          <p className="mt-2 flex items-baseline gap-2">
            Nome:
            <span className="font-hand text-[26px] leading-none" style={{ color: PENCIL }}>
              {st.nome}
            </span>
          </p>
        </div>
        <div className="flex items-start gap-3">
          {annotated && <Nota st={st} />}
          <FakeQr />
        </div>
      </div>

      <div className="flex flex-col gap-5">
        {st.respostas.map((r, i) => (
          <QuestionBlock
            key={r.q}
            r={r}
            idx={i}
            raiz={st.raiz}
            annotated={annotated}
            dim={highlightQ != null && highlightQ !== r.q}
            onHover={onHoverQ}
          />
        ))}
      </div>
    </motion.div>
  );
}

function QuestionBlock({
  r,
  idx,
  raiz,
  annotated,
  dim,
  onHover,
}: {
  r: Answer;
  idx: number;
  raiz: string | null;
  annotated: boolean;
  dim: boolean;
  onHover?: (q: number | null) => void;
}) {
  const q = PROVA.questoes[idx];
  const skill = r.skill ? SKILL[r.skill] : undefined;
  const base = 0.5 + idx * 0.45;
  return (
    <motion.div
      animate={{ opacity: dim ? 0.35 : 1 }}
      onMouseEnter={() => onHover?.(r.q)}
      onMouseLeave={() => onHover?.(null)}
      className="relative"
    >
      <p className="text-[13.5px] font-medium text-ink">
        <b>{r.q})</b> {r.enunciado ?? q?.enunciado ?? ""}
      </p>

      <div className="relative mt-1.5 min-h-[64px] rounded-xl border border-dashed border-ink/20 px-4 py-2">
        {r.status === "branco" ? (
          <p className="py-3 text-xs italic text-ink-faint/70">(em branco)</p>
        ) : (
          r.linhas.map((l, li) => {
            const erro = annotated && r.status === "errada" && li === r.erroLinha;
            return (
              <div key={li} className="relative w-fit">
                <p className="whitespace-nowrap font-hand text-[23px] leading-[32px]" style={{ color: PENCIL }}>
                  {l}
                </p>
                {erro && <PenEllipse delay={base} />}
              </div>
            );
          })
        )}

        {annotated && r.status === "certa" && <PenCheck delay={base} />}
        {annotated && r.status === "errada" && <PenX delay={base + 0.5} />}
      </div>

      {/* nota da caneta na margem */}
      {annotated && r.status === "errada" && skill && (
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: base + 0.7, type: "spring", stiffness: 200, damping: 20 }}
          className="absolute left-full top-8 ml-4 w-[150px] font-hand text-[21px] leading-[1.05]"
          style={{ color: PEN }}
        >
          ↳ {skill.nome.toLowerCase()}
          <span className="block text-[17px] opacity-80">
            {skill.serie === "EM" ? "conteúdo atual" : serieLabel(skill.serie)}
            {r.skill === raiz && " · raiz"}
          </span>
        </motion.div>
      )}
      {annotated && r.status === "branco" && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: base + 0.3 }}
          className="absolute left-full top-8 ml-4 w-[150px] font-hand text-[19px] text-ink-faint"
        >
          sem evidência
        </motion.p>
      )}
    </motion.div>
  );
}

function PenEllipse({ delay }: { delay: number }) {
  return (
    <svg className="pointer-events-none absolute -inset-x-4 -inset-y-1.5 h-[calc(100%+12px)] w-[calc(100%+32px)] overflow-visible" viewBox="0 0 100 40" preserveAspectRatio="none">
      <motion.path
        d="M 10 22 C 6 8, 70 2, 92 12 C 102 18, 96 34, 60 37 C 30 39, 2 34, 4 22 C 5 14, 22 8, 34 7"
        fill="none"
        stroke={PEN}
        strokeWidth={2.4}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ delay, duration: 0.65, ease: [0.65, 0, 0.35, 1] }}
      />
    </svg>
  );
}

function PenCheck({ delay }: { delay: number }) {
  return (
    <svg className="absolute right-3 top-2 h-10 w-12" viewBox="0 0 48 40">
      <motion.path
        d="M 4 22 L 16 34 L 44 4"
        fill="none"
        stroke="#2f9e63"
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay, duration: 0.4, ease: "easeOut" }}
      />
    </svg>
  );
}

function PenX({ delay }: { delay: number }) {
  return (
    <svg className="absolute right-3 top-2 h-9 w-9" viewBox="0 0 40 40">
      {["M 6 6 L 34 34", "M 34 6 L 6 34"].map((d, i) => (
        <motion.path
          key={d}
          d={d}
          fill="none"
          stroke={PEN}
          strokeWidth={4}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: delay + i * 0.18, duration: 0.22 }}
        />
      ))}
    </svg>
  );
}

function Nota({ st }: { st: Student }) {
  return (
    <motion.div
      initial={{ scale: 1.6, opacity: 0, rotate: -12 }}
      animate={{ scale: 1, opacity: 1, rotate: -6 }}
      transition={{ delay: 2.9, type: "spring", stiffness: 260, damping: 14 }}
      className="relative grid h-16 w-16 place-items-center font-hand text-[30px] font-bold"
      style={{ color: PEN }}
    >
      <svg className="absolute inset-0" viewBox="0 0 64 64">
        <motion.circle
          cx="32"
          cy="32"
          r="27"
          fill="none"
          stroke={PEN}
          strokeWidth="2.5"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 3, duration: 0.5 }}
        />
      </svg>
      {st.nota.toFixed(1).replace(".", ",")}
    </motion.div>
  );
}

function FakeQr() {
  // padrão determinístico só para parecer um QR
  const cells = Array.from({ length: 49 }, (_, i) => ((i * 37) % 11) % 3 === 0 || [0, 1, 7, 8, 5, 6, 12, 13, 35, 36, 42, 43].includes(i));
  return (
    <div className="grid h-14 w-14 grid-cols-7 gap-px rounded-sm border border-ink/30 bg-white p-1">
      {cells.map((on, i) => (
        <span key={i} className={on ? "bg-ink" : ""} />
      ))}
    </div>
  );
}

/** miniatura para a grade de captura */
export function ExamThumb({ st, corrigida }: { st: Student; corrigida: boolean }) {
  return (
    <div className="ruled relative aspect-[3/4] w-full overflow-hidden rounded-[4px] p-2.5" style={{ boxShadow: "0 1px 2px rgb(10 10 10 / .1), 0 6px 14px -8px rgb(10 10 10 / .3)" }}>
      <div className="mb-1.5 h-1 w-2/3 rounded bg-ink/60" />
      <p className="mb-1 truncate font-hand text-[13px] leading-none" style={{ color: PENCIL }}>
        {st.nome}
      </p>
      {st.respostas.map((r, i) => (
        <div key={i} className="relative mb-1.5">
          <div className="mb-0.5 h-[3px] w-4/5 rounded bg-ink/25" />
          <div className="h-[3px] rounded bg-[#2f3554]/45" style={{ width: `${40 + ((i * 17 + st.nome.length * 7) % 45)}%` }} />
          {corrigida && r.status === "errada" && (
            <motion.span
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: i * 0.08, type: "spring", stiffness: 400, damping: 18 }}
              className="absolute -inset-x-1 -inset-y-1 rounded-full border-[1.5px] border-pen"
            />
          )}
        </div>
      ))}
    </div>
  );
}
