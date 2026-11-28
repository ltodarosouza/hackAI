"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DemoProvider, useDemo } from "@/lib/demo-store";
import { PROVA, PROVAS_CONCLUIDAS, TURMA_ROSTER } from "@/lib/data";
import { useConta } from "@/lib/conta";
import { ABAS_RESULTADO, PASSOS, TURMA_DA_PROVA, corDaTurma, rotaProva, rotaTurma, type EtapaProva } from "@/lib/rotas";
import { cx, spring } from "@/components/ui";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <DemoProvider>
      <Workspace>{children}</Workspace>
    </DemoProvider>
  );
}

function Workspace({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { turma: turmaUrl, id } = useParams<{ turma: string; id: string }>();
  const turmas = useConta().conta?.turmas ?? [];
  const { envios, status, demos } = useDemo();

  // a prova pertence a uma turma só: URL com outra turma vai para a certa
  useEffect(() => {
    if (turmaUrl !== TURMA_DA_PROVA) router.replace(path.replace(`/t/${turmaUrl}/`, `/t/${TURMA_DA_PROVA}/`));
  }, [turmaUrl, path, router]);

  const turma = turmas.find((t) => t.id === TURMA_DA_PROVA);
  const nomeTurma = turma?.nome ?? PROVA.turma;
  const cor = corDaTurma(TURMA_DA_PROVA);
  const etapa = (path.split("/").pop() ?? "captura") as EtapaProva;
  const passoAtual = PASSOS.findIndex((p) => p.etapas.includes(etapa));

  const simulados = demos.filter((d) => !envios.some((e) => e.aluno.id === d.id));
  const recebidas = envios.length + simulados.length;
  const corrigidas = envios.filter((e) => status[e.id] === "pronta").length + simulados.filter((d) => status[d.id] === "pronta").length;
  const total = Math.max(TURMA_ROSTER.length, recebidas);
  // prova já concluída: cabeçalho e contagens dela, não da prova em andamento
  const concluida = PROVAS_CONCLUIDAS[id];
  const prova = concluida?.prova ?? PROVA;
  const n = concluida?.alunos.length;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-paper/85 px-4 pt-3 md:px-10 backdrop-blur-md">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3 md:gap-4">
            <Link
              href={rotaTurma(TURMA_DA_PROVA)}
              aria-label={`Voltar para as provas da ${nomeTurma}`}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink-soft hover:text-ink"
            >
              <ChevronLeft size={18} />
            </Link>
            <div className="min-w-0">
              {/* caminho: turma › provas, sempre à vista */}
              <nav aria-label="Você está em" className="flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-faint">
                <Link href={rotaTurma(TURMA_DA_PROVA)} className="flex shrink-0 items-center gap-1.5 rounded-md font-semibold text-ink hover:underline">
                  <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: cor }} aria-hidden />
                  Turma {nomeTurma}
                </Link>
                <ChevronRight size={12} aria-hidden />
                <Link href={rotaTurma(TURMA_DA_PROVA)} className="hover:underline">
                  Provas
                </Link>
                <ChevronRight size={12} aria-hidden />
                <span>{prova.data}</span>
              </nav>
              <h1 className="truncate font-display text-lg font-medium tracking-tight md:text-xl">{prova.titulo}</h1>
            </div>
          </div>
          <div className="hidden items-center gap-5 text-sm md:flex">
            <Meter label="recebidas" value={n ?? recebidas} total={n ?? total} color="#2b3a8c" />
            <Meter label="corrigidas" value={n ?? corrigidas} total={n ?? total} color="#4f9474" />
          </div>
        </div>

        {/* passos da prova: Fotos → Correção → Resultado */}
        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6">
          <ol className="flex items-center gap-1" aria-label="Passos da prova">
            {PASSOS.map((p, i) => {
              const ativo = i === passoAtual;
              const feito = i < passoAtual;
              return (
                <li key={p.id} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight size={14} className="text-ink-faint" aria-hidden />}
                  <Link
                    href={rotaProva(TURMA_DA_PROVA, id, p.etapas[0])}
                    aria-current={ativo ? "step" : undefined}
                    className={cx(
                      "relative flex min-h-11 items-center gap-2 px-2.5 text-sm transition-colors",
                      ativo ? "font-semibold text-ink" : "text-ink-soft hover:text-ink",
                    )}
                  >
                    <span
                      className={cx(
                        "grid h-6 w-6 place-items-center rounded-full text-xs font-semibold tabular-nums",
                        ativo ? "bg-ink text-white" : feito ? "bg-sage-soft text-sage" : "bg-paper-deep text-ink-soft",
                      )}
                    >
                      {i + 1}
                    </span>
                    {p.label}
                    {ativo && <motion.span layoutId="passo-ativo" className="absolute inset-x-1 -bottom-px h-[2px] rounded-full bg-ink" transition={spring} />}
                  </Link>
                </li>
              );
            })}
          </ol>

          {passoAtual === 2 && (
            <div className="flex items-center gap-1 pb-1.5" role="tablist" aria-label="Resultado">
              {ABAS_RESULTADO.map((a) => (
                <Link
                  key={a.etapa}
                  href={rotaProva(TURMA_DA_PROVA, id, a.etapa)}
                  role="tab"
                  aria-selected={etapa === a.etapa}
                  className={cx(
                    "inline-flex min-h-9 items-center rounded-full px-3 text-xs font-medium transition-colors",
                    etapa === a.etapa ? "bg-ink text-white" : "text-ink-soft hover:bg-paper-deep",
                  )}
                >
                  {a.label}
                </Link>
              ))}
            </div>
          )}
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
