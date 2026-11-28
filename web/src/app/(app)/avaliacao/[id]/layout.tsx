"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Camera, ChevronLeft, FileCheck2, FileText, Network, UsersRound } from "lucide-react";
import { DemoProvider, useDemo } from "@/lib/demo-store";
import { PROVA, STUDENTS } from "@/lib/data";
import { ProcessingRail } from "@/components/processing-rail";
import { cx, spring } from "@/components/ui";

const TABS = [
  { slug: "captura", label: "Captura", icon: Camera },
  { slug: "correcao", label: "Correção", icon: FileCheck2 },
  { slug: "mapa", label: "Mapa da turma", icon: Network },
  { slug: "grupos", label: "Grupos", icon: UsersRound },
  { slug: "relatorio", label: "Relatório", icon: FileText },
];

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider>
      <Workspace>{children}</Workspace>
    </DemoProvider>
  );
}

function Workspace({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { prontos, status } = useDemo();
  const recebidas = Object.values(status).filter((s) => s !== "aguardando").length;
  const ativo = TABS.findIndex((t) => path.endsWith(t.slug));

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-paper/85 px-4 pb-0 pt-4 md:px-10 md:pt-5 backdrop-blur-md">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3 md:gap-4">
            <Link
              href="/"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink-soft hover:text-ink"
            >
              <ChevronLeft size={18} />
            </Link>
            <div className="min-w-0">
              <p className="truncate text-xs text-ink-faint">
                Turma {PROVA.turma} · {PROVA.data}
              </p>
              <h1 className="truncate font-display text-lg font-medium tracking-tight md:text-xl">{PROVA.titulo}</h1>
            </div>
          </div>
          <div className="hidden items-center gap-5 text-sm md:flex">
            <Meter label="recebidas" value={recebidas} total={STUDENTS.length} color="#2b3a8c" />
            <Meter label="corrigidas" value={prontos.length} total={STUDENTS.length} color="#4f9474" />
          </div>
        </div>

        <nav className="scroll-thin -mx-4 mt-3 flex gap-1 overflow-x-auto px-4 md:mx-0 md:mt-4 md:px-0">
          {TABS.map((t, i) => {
            const active = i === ativo;
            const done = i < ativo;
            return (
              <Link
                key={t.slug}
                href={`/avaliacao/${PROVA.id}/${t.slug}`}
                className={cx(
                  "relative flex shrink-0 items-center gap-2 whitespace-nowrap px-3 pb-3.5 pt-2 text-sm font-medium transition-colors md:px-4",
                  active ? "text-ink" : "text-ink-soft hover:text-ink",
                )}
              >
                <span
                  className={cx(
                    "grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold transition-colors",
                    active ? "bg-ink text-white" : done ? "bg-sage-soft text-sage" : "bg-paper-deep text-ink-faint",
                  )}
                >
                  {i + 1}
                </span>
                <t.icon size={16} className="hidden opacity-70 sm:block" />
                {t.label}
                {t.slug === "mapa" && prontos.length > 0 && prontos.length < STUDENTS.length && (
                  <span className="ml-1 flex items-center gap-1 rounded-full bg-pen-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-pen">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pen" /> ao vivo
                  </span>
                )}
                {active && (
                  <motion.span layoutId="tab-underline" className="absolute inset-x-3 -bottom-px h-[3px] rounded-full bg-ink" transition={spring} />
                )}
              </Link>
            );
          })}
        </nav>
      </header>

      <motion.div
        key={path}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 28 }}
        className="flex-1"
      >
        {children}
      </motion.div>

      <ProcessingRail />
    </div>
  );
}

function Meter({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-paper-deep">
        <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${(value / total) * 100}%` }} transition={spring} />
      </div>
      <span className="tabular-nums text-ink-soft">
        <b className="font-semibold text-ink">{value}</b>/{total} {label}
      </span>
    </div>
  );
}
