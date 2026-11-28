"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { PROVA, PROVAS_CONCLUIDAS, SKILL, STUDENTS, TURMA_ROSTER, heatOf, serieLabel, type Student } from "@/lib/data";
import { planoExemplo } from "@/lib/plano-exemplo";
import { pedidoDoPlano, type PlanoAulas } from "@/lib/plano";
import { diagnosticoExemplo, diagnosticoParaPlano, pedidoDoDiagnostico } from "@/lib/diagnostico";
import { useDiagnosticoAgente, usePlanoAgente } from "@/lib/use-agente";
import { rotaProva } from "@/lib/rotas";
import { PainelDiagnostico } from "@/components/diagnostico";
import { CascataPlano, RoteiroAula, lista } from "@/components/cascata";
import { Button, Counter, cx, spring } from "@/components/ui";

type Modo = "diagnostico" | "plano";

/**
 * Turma: diagnóstico (padrões de erro e de onde vêm) e plano de aulas (cascata
 * de retomadas com o roteiro de cada aula). Só para o professor.
 */
export default function Mapa() {
  const { envios, demos, status: statusDemo, corrigirTurma, loteAtivo } = useDemo();
  // diagnóstico e plano são da turma inteira, para UMA prova: a do endereço
  const { id, turma: turmaUrl } = useParams<{ id: string; turma: string }>();
  const concluida = PROVAS_CONCLUIDAS[id];
  const prova = concluida?.prova ?? PROVA;
  // a captura e a correção ao vivo são só da prova em andamento
  const status = useMemo(() => (concluida ? {} : statusDemo), [concluida, statusDemo]);

  // provas corrigidas = simuladas já prontas + fotos enviadas e corrigidas (sem contar ninguém duas vezes)
  const done = useMemo(() => {
    if (concluida) return concluida.alunos;
    const enviados = envios.filter((envio) => status[envio.id] === "pronta").map((envio) => envio.aluno);
    const ids = new Set(enviados.map((s) => s.id));
    const simulados = demos.filter((s) => status[s.id] === "pronta" && !ids.has(s.id) && !envios.some((e) => e.aluno.id === s.id));
    return [...simulados, ...enviados];
  }, [concluida, envios, demos, status]);
  const { raiz } = useMemo(() => heatOf(done), [done]);
  const total = concluida ? concluida.alunos.length : Math.max(STUDENTS.length, TURMA_ROSTER.length, envios.length);
  const completo = done.length >= total;
  const existemPendentes = !concluida && envios.some((envio) => status[envio.id] === "recebida");

  /* ---- diagnóstico: padrões de erro da turma inteira ---- */
  // enquanto houver prova sendo lida, mostra só as contagens ao vivo; o agente lê quando a correção para
  const corrigindo = Object.values(status).some((s) => s === "recebida" || s === "lendo" || s === "corrigindo");
  const baseDiagnostico = useMemo(() => pedidoDoDiagnostico(done, prova, total), [done, prova, total]);
  const agenteDiagnostico = useDiagnosticoAgente(corrigindo ? null : baseDiagnostico);
  const diagnostico = useMemo(
    () =>
      agenteDiagnostico.estado === "pronto"
        ? agenteDiagnostico.resposta.diagnostico
        : baseDiagnostico
          ? diagnosticoExemplo(baseDiagnostico)
          : null,
    [agenteDiagnostico, baseDiagnostico],
  );

  /* ---- plano de aulas: calculado só com as provas já corrigidas ---- */
  // o modo vai no endereço para continuar o mesmo ao trocar de prova
  const busca = useSearchParams();
  const [modo, setModo] = useState<Modo>(busca.get("modo") === "plano" ? "plano" : "diagnostico");
  const exemplo = useMemo(() => planoExemplo(done, prova), [done, prova]);
  // o plano espera o diagnóstico (que explica de onde vem cada erro) e o leva junto para o agente
  const esperandoDiagnostico = agenteDiagnostico.estado === "escrevendo";
  // o agente escreve o roteiro de cada aula; enquanto isso (ou se falhar) vale o roteiro de exemplo
  const pedido = useMemo(
    () =>
      modo === "plano" && exemplo.cascata.passos.length > 0 && !esperandoDiagnostico
        ? (() => {
            const base = pedidoDoPlano(exemplo.cascata, done, prova, total);
            const d = agenteDiagnostico.estado === "pronto" ? diagnosticoParaPlano(agenteDiagnostico.resposta.diagnostico, base) : null;
            return { ...base, diagnostico: d?.padroes.length ? d : null };
          })()
        : null,
    [modo, exemplo, done, prova, total, esperandoDiagnostico, agenteDiagnostico],
  );
  const agente = usePlanoAgente(pedido);
  const plano: PlanoAulas = useMemo(
    () =>
      agente.estado === "pronto"
        ? { ...exemplo, aulas: { ...exemplo.aulas, ...agente.resposta.aulas }, fonte: "agente" }
        : exemplo,
    [agente, exemplo],
  );
  const passos = plano.cascata.passos;
  const [passoBruto, setPasso] = useState(-1);
  const [automatico, setAutomatico] = useState(true);
  const [roteiro, setRoteiro] = useState<number | null>(null);
  const passo = Math.min(passoBruto, passos.length - 1);
  const rodando = modo === "plano" && automatico && passo < passos.length - 1;

  // ao abrir o plano, o marcador percorre a cascata uma vez sozinho
  useEffect(() => {
    if (!rodando) return;
    const t = setTimeout(() => setPasso((p) => p + 1), passo < 0 ? 700 : 2200);
    return () => clearTimeout(t);
  }, [rodando, passo]);

  const abrirPlano = () => {
    setModo("plano");
    setPasso(-1);
    setAutomatico(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const irPara = (i: number) => {
    setAutomatico(false);
    setPasso(i);
  };

  const lacunas = passos.flatMap((p) => p.retomadas.filter((r) => r.primeiraVez).map((r) => SKILL[r.skill].nome.toLowerCase()));

  // manchete: a raiz mais comum entre os corrigidos
  const top = Object.entries(raiz).sort((a, b) => b[1] - a[1])[0];
  const topQs = top
    ? [...new Set(done.flatMap((st: Student) => st.respostas.filter((r) => r.skill === top[0]).map((r) => r.q)))].sort()
    : [];

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-7 pb-32 md:px-10">
      <SeletorDeProva atual={prova.id} turma={prova.turma} turmaUrl={turmaUrl} modo={modo} />

      {/* manchete + seletor */}
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-8">
        {modo === "plano" ? (
          <div className="min-h-[92px] max-w-[900px]">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Plano de aulas · só para você</p>
            <h2 className="font-display text-[26px] font-medium leading-[1.15] tracking-tight md:text-[34px]">
              {lacunas.length > 0 ? (
                <>
                  Retome <span className="text-pen">{lista(lacunas)}</span> dentro do conteúdo atual, em {passos.length} aulas
                </>
              ) : (
                <span className="text-ink-soft">
                  {done.length ? "Nenhuma lacuna de anos anteriores até agora." : "Corrija as provas para montar o plano."}
                </span>
              )}
            </h2>
          </div>
        ) : (
          <div className="min-h-[92px] max-w-[900px]">
            <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
              {!completo && done.length > 0 && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pen" />}
              {completo ? "Diagnóstico da turma" : done.length ? "Diagnosticando ao vivo" : "Diagnóstico da turma"}
            </p>
            <AnimatePresence mode="wait">
              {top ? (
                <motion.h2
                  key="h"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="font-display text-[26px] font-medium leading-[1.15] tracking-tight md:text-[34px]"
                >
                  <span className="text-pen">
                    <Counter value={top[1]} /> de <Counter value={done.length} />
                  </span>{" "}
                  alunos erraram{" "}
                  <span className="whitespace-nowrap">{topQs.map((q) => `Q${q}`).join(", ").replace(/, (Q\d)$/, " e $1")}</span> pelo mesmo
                  motivo: {SKILL[top[0]].nome.toLowerCase()} <span className="text-ink-soft">({serieLabel(SKILL[top[0]].serie)})</span>
                </motion.h2>
              ) : (
                <motion.h2
                  key="v"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="font-display text-[26px] font-medium leading-tight tracking-tight text-ink-soft md:text-[34px]"
                >
                  Corrija as provas para ver o diagnóstico da turma.
                </motion.h2>
              )}
            </AnimatePresence>
          </div>
        )}

        <div className="flex shrink-0 rounded-full border border-line bg-surface p-1 text-sm">
          {(["diagnostico", "plano"] as const).map((m) => (
            <button
              key={m}
              onClick={() => (m === "plano" ? modo !== "plano" && abrirPlano() : setModo("diagnostico"))}
              className="relative min-h-11 rounded-full px-4 font-medium"
            >
              {modo === m && <motion.span layoutId="modo" className="absolute inset-0 rounded-full bg-ink" transition={spring} />}
              <span className={cx("relative", modo === m ? "text-white" : "text-ink-soft")}>
                {m === "diagnostico" ? "Diagnóstico" : "Plano de aulas"}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* fotos recebidas que ainda não foram corrigidas */}
      <AnimatePresence>
        {existemPendentes && !loteAtivo && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="card mb-6 flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between"
          >
            <div>
              <p className="font-display text-lg font-medium">Há fotos de prova esperando correção</p>
              <p className="text-sm text-ink-soft">O diagnóstico e o plano usam só as provas já corrigidas.</p>
            </div>
            <Button onClick={corrigirTurma} className="min-h-11 shrink-0">
              <Sparkles size={16} /> Corrigir provas recebidas
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {modo === "plano" ? (
        <div className="max-w-[760px]">
          <div className="mb-2 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Ordem das aulas</p>
              <p className="mt-0.5 text-sm text-ink-soft">Cada lacuna é retomada dentro de uma aula do conteúdo atual.</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-faint" aria-live="polite">
                {agente.estado === "parado" && esperandoDiagnostico && (
                  <>
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber" /> Lendo o diagnóstico da turma…
                  </>
                )}
                {agente.estado === "escrevendo" && (
                  <>
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber" /> Escrevendo o roteiro das aulas…
                  </>
                )}
                {agente.estado === "pronto" && "Roteiros escritos a partir da correção desta turma."}
                {agente.estado === "falhou" && "Não consegui escrever os roteiros agora. Mostrando um roteiro de exemplo."}
              </p>
            </div>
            {passos.length > 0 && (
              <Button
                variant="soft"
                className="min-h-11 shrink-0"
                onClick={() => (passo < passos.length - 1 ? irPara(passo + 1) : abrirPlano())}
              >
                {passo < passos.length - 1 ? "Próxima aula" : "Ver de novo"}
              </Button>
            )}
          </div>
          {passos.length > 0 ? (
            <CascataPlano plano={plano} passo={passo} onPasso={irPara} onRoteiro={setRoteiro} />
          ) : (
            <p className="py-8 text-center text-sm text-ink-faint">Nenhuma aula ainda.</p>
          )}
          <RoteiroAula plano={plano} indice={roteiro} students={done} onClose={() => setRoteiro(null)} />
        </div>
      ) : (
        <>
          {diagnostico && baseDiagnostico ? (
            <PainelDiagnostico
              diagnostico={diagnostico}
              pedido={baseDiagnostico}
              agente={corrigindo ? { estado: "parado" } : agenteDiagnostico}
            />
          ) : (
            <p className="card p-8 text-center text-sm text-ink-soft">
              Nenhuma prova corrigida ainda. Envie as fotos na Captura e corrija na Correção.
            </p>
          )}

          {done.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mt-6">
              <button
                onClick={abrirPlano}
                className="flex w-full items-center justify-between rounded-2xl bg-ink p-5 text-left text-white shadow-lift active:bg-[#2a2a2a] md:max-w-[460px]"
              >
                <div>
                  <p className="font-semibold">Ver plano de aulas</p>
                  <p className="text-sm text-white/60">Onde retomar cada lacuna dentro do conteúdo atual</p>
                </div>
              </button>
            </motion.div>
          )}
        </>
      )}
    </div>
  );
}

/** provas da mesma turma, da mais recente para a mais antiga: cada uma tem o seu diagnóstico e o seu plano */
function SeletorDeProva({ atual, turma, turmaUrl, modo }: { atual: string; turma: string; turmaUrl: string; modo: Modo }) {
  const provas = [PROVA, ...Object.values(PROVAS_CONCLUIDAS).map((c) => c.prova)].filter((p) => p.turma === turma);
  if (provas.length < 2) return null;
  const curto = (titulo: string) => titulo.split(" — ")[0];
  return (
    <nav aria-label="Escolher prova" className="mb-6 flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Prova</span>
      {provas.map((p) => {
        const ativa = p.id === atual;
        return (
          <Link
            key={p.id}
            href={`${rotaProva(turmaUrl, p.id, "mapa")}${modo === "plano" ? "?modo=plano" : ""}`}
            aria-current={ativa ? "page" : undefined}
            title={`${p.titulo} · ${p.data}`}
            className={cx(
              "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors active:bg-paper-deep",
              ativa ? "border-ink bg-ink text-white active:bg-ink" : "border-line bg-surface text-ink-soft hover:text-ink",
            )}
          >
            {curto(p.titulo)}
            <span className={cx("text-xs", ativa ? "text-white/60" : "text-ink-faint")}>{p.data.replace(/ \d{4}$/, "")}</span>
          </Link>
        );
      })}
    </nav>
  );
}
