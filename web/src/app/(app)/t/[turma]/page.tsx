"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ANTERIORES, PENDENTES, PROGRESSO, PROVA, PROVAS_CONCLUIDAS } from "@/lib/data";
import { softSpring } from "@/components/ui";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";
import { rotaProva, rotaProvaDemo, temProvaDemo } from "@/lib/rotas";
import { CONTAINER, CabecalhoTurma, TurmaNaoEncontrada, useTurmaDaUrl } from "./cabecalho";

/* Provas de uma turma: a lista da página de avaliações, fixa nesta turma
   (sem os chips de filtro). Só a prova da demo abre; as demais aparecem
   como registro, sem dados. */

export default function ProvasDaTurma() {
  const { id, turma, pronto } = useTurmaDaUrl();
  if (!pronto) return null;
  if (!turma) return <TurmaNaoEncontrada />;

  const comDemo = temProvaDemo(id);
  // a prova da demo já aparece na primeira linha, então sai desta lista
  const pendentes = PENDENTES.filter((p) => p.turma === turma.nome && p.id !== PROVA.id);
  const anteriores = ANTERIORES.filter((a) => a.turma === turma.nome);
  const vazio = !comDemo && pendentes.length === 0 && anteriores.length === 0;

  return (
    <div className={CONTAINER}>
      <CabecalhoTurma turma={turma} aba="provas" />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.05 } }}
        className="mb-4 flex flex-wrap items-center justify-between gap-4"
      >
        <h2 className="font-display text-xl font-medium tracking-tight">Provas</h2>
        {!vazio && <NovaAvaliacaoButton variant="primary" turmaId={id} label="Nova prova" className="min-h-11 px-5" />}
      </motion.div>

      {!vazio && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.1 } }}
          className="card divide-y divide-line overflow-hidden"
        >
          {comDemo && (
            <Link
              href={rotaProvaDemo("correcao")}
              className="flex min-h-11 items-center gap-4 px-5 py-3.5 hover:bg-paper-deep/50"
            >
              <div className="flex-1">
                <p className="text-sm font-medium">{PROVA.titulo}</p>
                <p className="text-xs text-ink-faint">{PROVA.data}</p>
              </div>
              <span className="rounded-xl bg-amber-soft px-2.5 py-0.5 text-xs font-medium text-amber">
                Em andamento · {PROGRESSO.revisadas} de {PROGRESSO.alunos} corrigidas
              </span>
              <span className="flex items-center gap-0.5 text-sm font-medium text-ink-soft">Continuar →</span>
            </Link>
          )}

          {pendentes.map((p) => (
            <div key={p.id} className="flex items-center gap-4 px-5 py-3.5">
              <div className="flex-1">
                <p className="text-sm font-medium">{p.titulo}</p>
                <p className="text-xs text-ink-faint">
                  {p.data} · <span className="italic">sem dados nesta demonstração</span>
                </p>
              </div>
              <span className="rounded-xl bg-amber-soft px-2.5 py-0.5 text-xs font-medium text-amber">
                Em andamento · {p.revisadas} de {p.alunos}
              </span>
            </div>
          ))}

          {anteriores.map((a) => {
            const conteudo = (
              <>
                <div className="flex-1">
                  <p className="text-sm font-medium">{a.titulo}</p>
                  <p className="text-xs text-ink-faint">{a.data}</p>
                </div>
                <span className="rounded-xl bg-sage-soft px-2.5 py-0.5 text-xs font-medium text-sage">Concluída</span>
                {PROVAS_CONCLUIDAS[a.id] && <span className="text-sm font-medium text-ink-soft">Ver diagnóstico</span>}
              </>
            );
            // só as provas com dados na demo abrem o diagnóstico da turma
            return PROVAS_CONCLUIDAS[a.id] ? (
              <Link key={a.id} href={rotaProva(id, a.id, "mapa")} className="flex items-center gap-4 px-5 py-3.5 hover:bg-paper-deep/50">
                {conteudo}
              </Link>
            ) : (
              <div key={a.id} className="flex items-center gap-4 px-5 py-3.5">
                {conteudo}
              </div>
            );
          })}
        </motion.div>
      )}

      {vazio && <SemProvas turma={turma.nome} turmaId={id} />}
    </div>
  );
}

/** turma sem nenhuma prova ainda: uma folha pautada na mesa e o primeiro passo */
function SemProvas({ turma, turmaId }: { turma: string; turmaId: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0, transition: { ...softSpring, delay: 0.07 } }}
      className="flex flex-col items-center px-6 py-14 text-center"
    >
      {/* folha pautada em branco que cai na mesa, com outra por baixo */}
      <div className="relative h-[120px] w-[92px]">
        <motion.span
          initial={{ opacity: 0, rotate: -10 }}
          animate={{ opacity: 1, rotate: -6 }}
          transition={{ ...softSpring, delay: 0.25 }}
          className="ruled absolute inset-0 rounded-[4px]"
          style={{ boxShadow: "0 1px 2px rgb(10 10 10 / .12)" }}
        />
        <motion.span
          initial={{ opacity: 0, y: -30, rotate: 12 }}
          animate={{ opacity: 1, y: 0, rotate: 2 }}
          transition={{ type: "spring", stiffness: 240, damping: 17, delay: 0.15 }}
          className="ruled absolute inset-0 grid place-items-center rounded-[4px] font-hand text-[22px] leading-none text-pencil"
          style={{ boxShadow: "0 1px 2px rgb(10 10 10 / .12), 0 6px 12px -8px rgb(10 10 10 / .35)" }}
        >
          {turma}
        </motion.span>
      </div>
      <h2 className="mt-6 font-display text-xl font-medium tracking-tight">Nenhuma prova da {turma} ainda</h2>
      <p className="mt-1 max-w-[340px] text-sm text-ink-soft">Crie a primeira avaliação e fotografe as provas dos alunos.</p>
      <NovaAvaliacaoButton variant="primary" turmaId={turmaId} label="Nova prova" className="mt-5 min-h-11 px-5" />
    </motion.div>
  );
}
