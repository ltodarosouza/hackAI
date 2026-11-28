"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { motion } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { DemoProvider, useDemo } from "@/lib/demo-store";
import { PROVA, PROVAS_CONCLUIDAS, TURMA_ROSTER } from "@/lib/data";
import { spring } from "@/components/ui";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider>
      <Workspace>{children}</Workspace>
    </DemoProvider>
  );
}

function Workspace({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { envios, status, demos } = useDemo();
  const simulados = demos.filter((d) => !envios.some((e) => e.aluno.id === d.id));
  const recebidas = envios.length + simulados.length;
  const corrigidas = envios.filter((e) => status[e.id] === "pronta").length + simulados.filter((d) => status[d.id] === "pronta").length;
  const total = Math.max(TURMA_ROSTER.length, recebidas);
  // prova já concluída: cabeçalho e contagens dela, não da prova em andamento
  const { id } = useParams<{ id: string }>();
  const concluida = PROVAS_CONCLUIDAS[id];
  const prova = concluida?.prova ?? PROVA;
  const n = concluida?.alunos.length;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-paper/85 px-4 py-3 md:px-10 backdrop-blur-md">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3 md:gap-4">
            <Link
              href="/avaliacoes"
              aria-label="Voltar para Avaliações"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink-soft hover:text-ink"
            >
              <ChevronLeft size={18} />
            </Link>
            <div className="min-w-0">
              <p className="truncate text-xs text-ink-faint">
                Turma {prova.turma} · {prova.data}
              </p>
              <h1 className="truncate font-display text-lg font-medium tracking-tight md:text-xl">{prova.titulo}</h1>
            </div>
          </div>
          <div className="hidden items-center gap-5 text-sm md:flex">
            <Meter label="recebidas" value={n ?? recebidas} total={n ?? total} color="#2b3a8c" />
            <Meter label="corrigidas" value={n ?? corrigidas} total={n ?? total} color="#4f9474" />
          </div>
        </div>

      </header>

      <motion.div
        key={path}
        // troca de aba: fade curto com deslocamento mínimo (sem quique)
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="flex-1"
      >
        {children}
      </motion.div>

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
