"use client";

/* ==================================================================
   Cabeçalho comum das páginas da turma (provas, grupos, alunos).
   Fica num módulo próprio porque o Next não deixa exportar
   componentes extras de dentro de um page.tsx.
   ================================================================== */

import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "motion/react";
import { PENDENTES } from "@/lib/data";
import { alunosDaTurma, useConta, type Turma } from "@/lib/conta";
import { corDaTurma, rotaAlunos, rotaDiagnostico, rotaGrupos, rotaPlano, rotaTurma } from "@/lib/rotas";
import { cx, softSpring } from "@/components/ui";

export type AbaTurma = "provas" | "alunos" | "diagnostico" | "grupos" | "plano";

/** largura e respiro de todas as páginas da turma */
export const CONTAINER = "mx-auto max-w-[920px] px-5 py-8 sm:px-10";

/** lê a turma da URL e a procura na conta do professor */
export function useTurmaDaUrl() {
  const { turma: id } = useParams<{ turma: string }>();
  const { conta, pronto } = useConta();
  const turma = conta?.turmas.find((t) => t.id === id) ?? null;
  return { id, turma, pronto };
}

/** aviso simples quando a turma da URL não existe na conta */
export function TurmaNaoEncontrada() {
  return (
    <div className={CONTAINER}>
      <div className="card px-6 py-10 text-center">
        <p className="font-display text-xl font-medium tracking-tight">Turma não encontrada</p>
        <Link
          href="/"
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold text-ink-soft hover:bg-paper-deep hover:text-ink"
        >
          Voltar ao início
        </Link>
      </div>
    </div>
  );
}

export function CabecalhoTurma({ turma, aba }: { turma: Turma; aba: AbaTurma }) {
  const cor = corDaTurma(turma.id);
  const alunos = alunosDaTurma(turma);
  // provas ainda em andamento desta turma (a da demo também está na lista)
  const emAndamento = PENDENTES.filter((p) => p.turma === turma.nome).length;

  const abas: { id: AbaTurma; label: string; href: string }[] = [
    { id: "provas", label: "Provas", href: rotaTurma(turma.id) },
    { id: "alunos", label: "Alunos", href: rotaAlunos(turma.id) },
    { id: "diagnostico", label: "Diagnóstico", href: rotaDiagnostico(turma.id) },
    { id: "grupos", label: "Grupos", href: rotaGrupos(turma.id) },
    { id: "plano", label: "Plano de aulas", href: rotaPlano(turma.id) },
  ];

  return (
    <motion.header
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0, transition: softSpring }}
      className="mb-8"
    >
      <div className="flex items-start gap-3.5">
        {/* quadradinho na cor da turma: reconhecível de relance */}
        <span aria-hidden className="mt-2 h-3.5 w-3.5 shrink-0 rounded-[4px]" style={{ backgroundColor: cor }} />
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-ink-faint">TURMA</p>
          <h1 className="font-display text-3xl font-medium tracking-tight">{turma.nome}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {alunos === 1 ? "1 aluno" : `${alunos} alunos`}
            {emAndamento > 0 && (
              <>
                {" · "}
                {emAndamento === 1 ? "1 prova em andamento" : `${emAndamento} provas em andamento`}
              </>
            )}
          </p>
        </div>
      </div>

      {/* abas: Provas · Alunos · Diagnóstico · Grupos · Plano de aulas */}
      <nav aria-label="Seções da turma" className="mt-6 flex gap-1 overflow-x-auto whitespace-nowrap border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {abas.map((a) => {
          const atual = a.id === aba;
          return (
            <Link
              key={a.id}
              href={a.href}
              aria-current={atual ? "page" : undefined}
              className={cx(
                "-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-4 text-sm transition-colors",
                atual ? "font-semibold text-ink" : "border-transparent text-ink-soft hover:text-ink",
              )}
              style={atual ? { borderColor: cor } : undefined}
            >
              {a.label}
            </Link>
          );
        })}
      </nav>
    </motion.header>
  );
}
