"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Camera } from "lucide-react";
import { PENDENTES, PROVA } from "@/lib/data";
import { SegmentedBar, softSpring } from "@/components/ui";
import { useConta } from "@/lib/conta";

const MAX_VISIVEIS = 6;

const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { ...softSpring, delay: i * 0.07 },
  }),
};

export default function Inicio() {
  const { conta } = useConta();
  const primeiroNome = conta?.nome.split(" ")[0];
  const visiveis = PENDENTES.slice(0, MAX_VISIVEIS);
  const base = `/avaliacao/${PROVA.id}`;

  return (
    <div className="mx-auto max-w-[820px] px-8 py-8">
      <motion.header
        initial="hidden"
        animate="show"
        custom={0}
        variants={fadeUp}
        className="mb-8"
      >
        <p className="mb-1 text-base text-ink-faint">
          Sexta-feira, 28 de novembro
        </p>
        <h1 className="font-display text-4xl font-medium leading-tight tracking-tight">
          {primeiroNome ? `Bom dia, ${primeiroNome}.` : "Bom dia."}{" "}
          <span className="text-ink-soft">Vamos descobrir </span>
          <span className="relative inline-block">
            por quê
            <svg
              className="absolute -bottom-1.5 left-0 w-full"
              viewBox="0 0 200 12"
              preserveAspectRatio="none"
            >
              <motion.path
                d="M2 8 C 50 2, 120 12, 198 5"
                stroke="#d9412f"
                strokeWidth="3.5"
                fill="none"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 0.5, duration: 0.7, ease: "easeOut" }}
              />
            </svg>
          </span>
          <span className="text-ink-soft">.</span>
        </h1>
      </motion.header>

      {/* ação principal: sempre no mesmo lugar, não depende de quantas provas existem */}
      <motion.div initial="hidden" animate="show" custom={1} variants={fadeUp}>
        <Link href={`${base}/captura`} className="group block">
          <motion.div
            whileHover={{ y: -2 }}
            transition={softSpring}
            className="card flex items-center gap-4 p-5"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-paper-deep text-ink">
              <Camera size={22} />
            </span>
            <div className="flex-1">
              <p className="font-display text-xl font-medium">Nova correção</p>
              <p className="text-sm text-ink-soft">
                Escolha a turma e fotografe as provas pelo celular.
              </p>
            </div>
            <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white">
              Começar
            </span>
          </motion.div>
        </Link>
      </motion.div>

      {/* continuar de onde parou: grade responsiva, um cartão por prova pendente */}
      {PENDENTES.length > 0 && (
        <motion.section
          initial="hidden"
          animate="show"
          custom={2}
          variants={fadeUp}
          className="mt-8"
        >
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-lg font-medium">
              Continuar de onde parou
            </h2>
            <span className="text-sm text-ink-faint">
              {PENDENTES.length} {PENDENTES.length === 1 ? "prova" : "provas"}
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {visiveis.map((p) => (
              <div
                key={p.id}
                className="card flex items-center justify-between gap-6 px-5 py-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl font-medium tracking-tight">
                    Turma {p.turma}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-soft">
                    {p.titulo} ·{" "}
                    <span className="text-ink-faint">{p.data}</span>
                  </p>

                  <div className="mt-4 max-w-[420px]">
                    <SegmentedBar
                      total={p.alunos}
                      label={`${p.revisadas} corrigidas, ${p.capturadas} fotos batidas, de ${p.alunos} alunos`}
                      segments={[
                        { value: p.revisadas, color: "#2456d6" },
                        { value: p.capturadas - p.revisadas, color: "#e8661a" },
                      ]}
                    />
                    <ul className="mt-2.5 flex gap-x-5 whitespace-nowrap text-sm text-ink-soft">
                      <li className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-brand" />
                        <span className="font-semibold tabular-nums text-ink">
                          {p.revisadas}
                        </span>{" "}
                        corrigidas
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-orange" />
                        <span className="font-semibold tabular-nums text-ink">
                          {p.capturadas}
                        </span>{" "}
                        fotos
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#e2e2e2]" />
                        <span className="font-semibold tabular-nums text-ink">
                          {p.alunos}
                        </span>{" "}
                        alunos
                      </li>
                    </ul>
                  </div>
                </div>
                <Link
                  href={`${base}/correcao`}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-[#2a2a2a]"
                >
                  Continuar
                </Link>
              </div>
            ))}
          </div>
          {PENDENTES.length > MAX_VISIVEIS && (
            <Link
              href="/avaliacoes"
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-ink-soft hover:text-ink"
            >
              Ver todas
            </Link>
          )}
        </motion.section>
      )}
    </div>
  );
}
