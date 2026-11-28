"use client";

/* Provas da turma. O foco é enviar a prova que CADA ALUNO fez:
   a lista de alunos mostra quem já tem prova enviada/corrigida e
   quem ainda falta, e cada aluno leva direto para enviar ou ver a correção. */

import Link from "next/link";
import { motion } from "motion/react";
import { Camera, Check, ChevronRight, Loader2 } from "lucide-react";
import { ANTERIORES, PENDENTES, PROVA, TURMA_ROSTER } from "@/lib/data";
import { DemoProvider, useDemo, type ExamStatus } from "@/lib/demo-store";
import { Avatar, softSpring } from "@/components/ui";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";
import { TURMA_DA_PROVA, corDaTurma, rotaProvaDemo, temProvaDemo } from "@/lib/rotas";
import { CONTAINER, CabecalhoTurma, TurmaNaoEncontrada, useTurmaDaUrl } from "./cabecalho";

const entrar = (delay: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0, transition: { ...softSpring, delay } } });

export default function ProvasDaTurma() {
  const { id, turma, pronto } = useTurmaDaUrl();
  if (!pronto) return null;
  if (!turma) return <TurmaNaoEncontrada />;

  const pendentes = PENDENTES.filter((p) => p.turma === turma.nome && p.id !== PROVA.id);
  const anteriores = ANTERIORES.filter((a) => a.turma === turma.nome);

  return (
    <div className={CONTAINER}>
      <CabecalhoTurma turma={turma} aba="provas" />

      {temProvaDemo(id) ? (
        <DemoProvider>
          <ProvaAtual />
        </DemoProvider>
      ) : (
        <SemProvas turma={turma.nome} turmaId={id} />
      )}

      {(pendentes.length > 0 || anteriores.length > 0) && (
        <motion.section {...entrar(0.15)} className="mt-12">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Outras provas desta turma</h2>
          <div className="card divide-y divide-line overflow-hidden">
            {pendentes.map((p) => (
              <div key={p.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="flex-1">
                  <p className="text-sm font-medium">{p.titulo}</p>
                  <p className="text-xs text-ink-faint">
                    {p.data} · <span className="italic">sem dados nesta demonstração</span>
                  </p>
                </div>
                <span className="rounded-xl bg-amber-soft px-2.5 py-0.5 text-xs font-medium text-amber">
                  {p.capturadas} de {p.alunos} alunos enviados
                </span>
              </div>
            ))}
            {anteriores.map((a) => (
              <div key={a.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="flex-1">
                  <p className="text-sm font-medium">{a.titulo}</p>
                  <p className="text-xs text-ink-faint">{a.data}</p>
                </div>
                <span className="rounded-xl bg-sage-soft px-2.5 py-0.5 text-xs font-medium text-sage">Concluída</span>
              </div>
            ))}
          </div>
        </motion.section>
      )}
    </div>
  );
}

type Situacao = "falta" | "corrigindo" | "corrigida";
const situacaoDe = (s: ExamStatus | undefined): Situacao =>
  s === "pronta" ? "corrigida" : s === "recebida" || s === "lendo" || s === "corrigindo" ? "corrigindo" : "falta";

/** a prova em andamento: cada aluno da turma e a situação da prova dele */
function ProvaAtual() {
  // TODO: remover o cast quando DemoProvider expuser sincronizado tipado.
  const { sincronizado = true } = useDemo() as ReturnType<typeof useDemo> & { sincronizado?: boolean };
  const { envios, status } = useDemo();
  const alunos = TURMA_ROSTER.map((a) => {
    const envio = [...envios].reverse().find((e) => e.aluno.id === a.id);
    return { ...a, situacao: situacaoDe(envio ? status[envio.id] : status[a.id]) };
  });
  const enviados = alunos.filter((a) => a.situacao !== "falta").length;
  const corrigidas = alunos.filter((a) => a.situacao === "corrigida").length;
  const faltam = alunos.length - enviados;

  return (
    <>
      <motion.section {...entrar(0.05)} className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line px-5 py-5 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Prova aplicada · {PROVA.data}</p>
            <h2 className="mt-1 font-display text-2xl font-medium tracking-tight">{PROVA.titulo}</h2>
            <p className="mt-1 text-sm text-ink-soft">
              <b className="font-semibold text-ink">{enviados}</b> de {alunos.length} alunos com prova enviada ·{" "}
              <b className="font-semibold text-ink">{corrigidas}</b> corrigidas
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={rotaProvaDemo("correcao")}
              className="inline-flex min-h-11 items-center rounded-full bg-paper-deep px-5 text-sm font-semibold text-ink transition-colors hover:bg-line"
            >
              Ver correções
            </Link>
            <Link
              href={rotaProvaDemo("captura")}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white shadow-lift transition-colors hover:bg-[#2a2a2a]"
            >
              <Camera size={16} /> Enviar provas dos alunos
            </Link>
          </div>
        </div>

        {/* barra de progresso: corrigidas / enviadas / faltam */}
        <div className="flex h-1.5 bg-paper-deep" aria-hidden>
          <div className="bg-sage" style={{ width: `${(corrigidas / alunos.length) * 100}%` }} />
          <div className="bg-amber" style={{ width: `${((enviados - corrigidas) / alunos.length) * 100}%` }} />
        </div>

        <div className="px-5 py-4 sm:px-6">
          <p className="mb-3 text-sm text-ink-soft">
            {faltam > 0 ? (
              <>
                Falta enviar a prova de <b className="font-semibold text-ink">{faltam} {faltam === 1 ? "aluno" : "alunos"}</b>. Toque no aluno para fotografar a prova dele.
              </>
            ) : (
              "Todos os alunos já têm prova enviada."
            )}
          </p>
          <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {alunos.map((a) => (
              <li key={a.id}>
                <Link
                  href={
                    a.situacao === "falta"
                      ? `${rotaProvaDemo("captura")}?aluno=${encodeURIComponent(a.id)}`
                      : `${rotaProvaDemo("correcao")}?aluno=${encodeURIComponent(a.id)}`
                  }
                  className="group flex min-h-12 items-center gap-3 rounded-xl px-2.5 py-1.5 transition-colors hover:bg-paper-deep"
                >
                  <Avatar st={a} size={30} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{a.nome}</span>
                  <Etiqueta situacao={a.situacao} carregando={!sincronizado} />
                  <ChevronRight size={15} className="shrink-0 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </motion.section>

      <motion.div {...entrar(0.1)} className="mt-4 flex justify-end">
        <NovaAvaliacaoButton variant="ghost" turmaId={TURMA_DA_PROVA} label="Começar outra prova" />
      </motion.div>
    </>
  );
}


function Etiqueta({ situacao, carregando = false }: { situacao: Situacao; carregando?: boolean }) {
  if (carregando)
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-paper-deep px-2 py-0.5 text-xs font-medium text-ink-faint" role="status">
        <Loader2 size={12} className="animate-spin" /> Carregando provas enviadas…
      </span>
    );
  if (situacao === "corrigida")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-sage-soft px-2 py-0.5 text-xs font-medium text-sage">
        <Check size={12} /> Corrigida
      </span>
    );
  if (situacao === "corrigindo")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-soft px-2 py-0.5 text-xs font-medium text-amber">
        <Loader2 size={12} className="animate-spin" /> Corrigindo
      </span>
    );
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-line-strong px-2 py-0.5 text-xs font-medium text-ink-soft">
      <Camera size={12} /> Enviar prova
    </span>
  );
}

/** turma sem prova ainda: o primeiro passo é enviar as provas que os alunos fizeram */
function SemProvas({ turma, turmaId }: { turma: string; turmaId: string }) {
  return (
    <motion.div {...entrar(0.07)} className="card flex flex-col items-center px-6 py-12 text-center">
      <div className="relative h-[110px] w-[150px]">
        {[-14, 0, 14].map((x, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: -24, rotate: x }}
            animate={{ opacity: 1, y: 0, rotate: x / 2 }}
            transition={{ type: "spring", stiffness: 220, damping: 17, delay: 0.15 + i * 0.08 }}
            className="ruled absolute left-1/2 top-0 grid h-[104px] w-[80px] place-items-center rounded-[4px] font-hand text-[18px] leading-none text-pencil"
            style={{ marginLeft: -40 + x * 2.4, boxShadow: "0 1px 2px rgb(10 10 10 / .12), 0 6px 12px -8px rgb(10 10 10 / .35)" }}
          >
            {i === 2 ? turma : ""}
          </motion.span>
        ))}
      </div>
      <h2 className="mt-6 font-display text-xl font-medium tracking-tight">Envie as provas dos alunos da {turma}</h2>
      <p className="mt-1 max-w-[380px] text-sm text-ink-soft">
        Fotografe a prova que cada aluno fez. A gente lê o raciocínio de cada um, corrige e mostra onde a turma travou.
      </p>
      <span className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-faint">
        <span className="h-2 w-2 rounded-[3px]" style={{ background: corDaTurma(turmaId) }} aria-hidden /> as provas ficam guardadas na {turma}
      </span>
      <NovaAvaliacaoButton variant="primary" turmaId={turmaId} label="Enviar provas dos alunos" className="mt-5 min-h-11 px-5" />
    </motion.div>
  );
}
