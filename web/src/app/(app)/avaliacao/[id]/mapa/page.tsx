"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles, X } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { PROVA, SKILL, STUDENTS, TURMA_ROSTER, heatOf, serieLabel, type Student } from "@/lib/data";
import { planoExemplo } from "@/lib/plano-exemplo";
import { pedidoDoPlano, type PlanoAulas } from "@/lib/plano";
import { diagnosticoExemplo, diagnosticoParaPlano, pedidoDoDiagnostico } from "@/lib/diagnostico";
import { useDiagnosticoAgente, usePlanoAgente } from "@/lib/use-agente";
import { PainelDiagnostico } from "@/components/diagnostico";
import { SkillMap } from "@/components/skill-map";
import { CascataPlano, RoteiroAula, lista } from "@/components/cascata";
import { Avatar, Bncc, Button, Counter, cx, spring } from "@/components/ui";

type Modo = "diagnostico" | "plano";

export default function Mapa() {
  const { envios, status, ultimo, corrigirTurma, loteAtivo } = useDemo();
  const [node, setNode] = useState<string | null>(null);
  const [aluno, setAluno] = useState<Student | null>(null);
  const [filtro, setFiltro] = useState<"tudo" | "antigos" | "atual">("tudo");

  const done = useMemo(
    () => envios.filter((envio) => status[envio.id] === "pronta").map((envio) => envio.aluno),
    [envios, status],
  );
  const { raiz } = useMemo(() => heatOf(done), [done]);
  const total = Math.max(STUDENTS.length, TURMA_ROSTER.length, envios.length);
  const completo = done.length >= total;
  const existemPendentes = envios.some((envio) => status[envio.id] === "recebida");

  /* ---- diagnóstico: padrões de erro da turma inteira ---- */
  // enquanto houver prova sendo lida, mostra só as contagens ao vivo; o agente lê quando a correção para
  const corrigindo = Object.values(status).some((s) => s === "recebida" || s === "lendo" || s === "corrigindo");
  const baseDiagnostico = useMemo(() => pedidoDoDiagnostico(done, PROVA, total), [done, total]);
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
  const [modo, setModo] = useState<Modo>("diagnostico");
  const exemplo = useMemo(() => planoExemplo(done), [done]);
  // o plano espera o diagnóstico (que explica de onde vem cada erro) e o leva junto para o agente
  const esperandoDiagnostico = agenteDiagnostico.estado === "escrevendo";
  // o agente escreve o roteiro de cada aula; enquanto isso (ou se falhar) vale o roteiro de exemplo
  const pedido = useMemo(
    () =>
      modo === "plano" && exemplo.cascata.passos.length > 0 && !esperandoDiagnostico
        ? (() => {
            const base = pedidoDoPlano(exemplo.cascata, done, PROVA, total);
            const d = agenteDiagnostico.estado === "pronto" ? diagnosticoParaPlano(agenteDiagnostico.resposta.diagnostico, base) : null;
            return { ...base, diagnostico: d?.padroes.length ? d : null };
          })()
        : null,
    [modo, exemplo, done, total, esperandoDiagnostico, agenteDiagnostico],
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
    setNode(null);
    setAluno(null);
  };
  const irPara = (i: number) => {
    setAutomatico(false);
    setPasso(i);
  };

  const estadoDoMapa = passo < 0 ? plano.cascata.inicial : passos[passo].estados;
  const lacunas = passos.flatMap((p) => p.retomadas.filter((r) => r.primeiraVez).map((r) => SKILL[r.skill].nome.toLowerCase()));

  // manchete: a raiz mais comum entre os corrigidos
  const top = Object.entries(raiz).sort((a, b) => b[1] - a[1])[0];
  const topQs = top
    ? [...new Set(done.flatMap((st) => st.respostas.filter((r) => r.skill === top[0]).map((r) => r.q)))].sort()
    : [];

  return (
    <div className="px-4 py-7 pb-32 md:px-10">
      {/* manchete */}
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
            {completo ? "Diagnóstico da turma" : done.length ? "Diagnosticando ao vivo" : "Mapa da turma"}
          </p>
          <AnimatePresence mode="wait">
            {top ? (
              <motion.h2
                key="h"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="font-display text-[34px] font-medium leading-[1.15] tracking-tight"
              >
                <span className="text-pen">
                  <Counter value={top[1]} /> de <Counter value={done.length} />
                </span>{" "}
                alunos erraram{" "}
                <span className="whitespace-nowrap">{topQs.map((q) => `Q${q}`).join(", ").replace(/, (Q\d)$/, " e $1")}</span> pelo mesmo
                motivo:{" "}
                <span className="relative inline-block">
                  {SKILL[top[0]].nome.toLowerCase()}
                  {completo && (
                    <svg className="absolute -bottom-1.5 left-0 w-full" viewBox="0 0 200 10" preserveAspectRatio="none">
                      <motion.path
                        d="M2 6 C 60 1, 130 10, 198 4"
                        stroke="#d9412f"
                        strokeWidth="3"
                        fill="none"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.7, delay: 0.3 }}
                      />
                    </svg>
                  )}
                </span>{" "}
                <span className="text-ink-soft">({serieLabel(SKILL[top[0]].serie)})</span>
              </motion.h2>
            ) : (
              <motion.h2 key="v" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="font-display text-[34px] font-medium leading-tight tracking-tight text-ink-soft">
                Corrija as provas para ver o diagnóstico da turma.
              </motion.h2>
            )}
          </AnimatePresence>
        </div>
        )}

        <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
        <div className="flex rounded-full border border-line bg-surface p-1 text-sm">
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
        {modo === "diagnostico" && (
        <div className="flex rounded-full border border-line bg-surface p-1 text-sm">
          {(["tudo", "antigos", "atual"] as const).map((f) => (
            <button key={f} onClick={() => setFiltro(f)} className="relative rounded-full px-3.5 py-1.5 font-medium">
              {filtro === f && <motion.span layoutId="filtro" className="absolute inset-0 rounded-full bg-ink" transition={spring} />}
              <span className={cx("relative", filtro === f ? "text-white" : "text-ink-soft")}>
                {f === "tudo" ? "Tudo" : f === "antigos" ? "Conteúdos antigos" : "Conteúdo atual"}
              </span>
            </button>
          ))}
        </div>
        )}
        </div>
      </div>

      <div className={cx("grid gap-6", modo === "plano" ? "grid-cols-1 xl:grid-cols-[1fr_360px]" : "grid-cols-[1fr_340px]")}>
        {/* palco */}
        {/* no celular o plano mostra só a cascata: o mapa não cabe legível */}
        <div className={cx("card dotgrid relative self-start overflow-hidden bg-[#fdfcf9] p-4", modo === "plano" && "hidden md:block")}>
          {/* abaixo da largura mínima o mapa rola para o lado, sem espremer os cartões */}
          <div className="scroll-thin overflow-x-auto">
          <SkillMap
            students={done}
            total={total}
            pulse={modo === "plano" ? null : (done.find((st) => st.id === ultimo) ?? null)}
            selectedNode={node}
            selectedStudent={modo === "plano" ? null : aluno}
            filtro={modo === "plano" ? "tudo" : filtro}
            plano={
              modo === "plano"
                ? {
                    estados: estadoDoMapa,
                    desbloqueadas: passo >= 0 ? passos[passo].desbloqueia : [],
                    aulaAtual: passos[passo]?.aula,
                  }
                : undefined
            }
            onNode={(id) => {
              if (modo === "plano") {
                const i = passos.findIndex((p) => p.aula === id);
                if (i >= 0) irPara(i);
                return;
              }
              setNode(id);
              setAluno(null);
            }}
          />
          </div>

          {modo === "plano" ? <LegendaPlano /> : <Legend />}

          <AnimatePresence>
            {existemPendentes && !loteAtivo && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 grid place-items-center bg-paper/50 backdrop-blur-[2px]"
              >
                <div className="card flex flex-col items-center gap-3 p-7 text-center shadow-lift">
                  <p className="font-display text-xl font-medium">O mapa esquenta conforme as provas são corrigidas</p>
                  <p className="text-sm text-ink-soft">Cada aluno acende o caminho do erro até a habilidade-raiz.</p>
                  <Button onClick={corrigirTurma} className="mt-2">
                    <Sparkles size={16} /> Corrigir provas recebidas
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* painel */}
        {modo === "plano" ? (
          // sem .card aqui: os cartões das aulas já são superfícies (design.md: nada de cartão dentro de cartão)
          <aside className="self-start">
            <div className="flex items-start justify-between gap-3">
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
          </aside>
        ) : (
        <aside className="flex flex-col gap-4">
          <AnimatePresence mode="wait">
            {node ? (
              <NodePanel
                key={node}
                id={node}
                done={done}
                aluno={aluno}
                onAluno={setAluno}
                onClose={() => {
                  setNode(null);
                  setAluno(null);
                }}
              />
            ) : (
              <Ranking key="rank" done={done} raiz={raiz} onPick={setNode} />
            )}
          </AnimatePresence>

          {completo && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
              <button
                onClick={abrirPlano}
                className="flex w-full items-center justify-between rounded-2xl bg-ink p-5 text-left text-white shadow-lift"
              >
                <div>
                  <p className="font-semibold">Ver plano de aulas</p>
                  <p className="text-sm text-white/60">Onde retomar cada lacuna dentro do conteúdo atual</p>
                </div>
              </button>
            </motion.div>
          )}
        </aside>
        )}
      </div>

      {modo === "diagnostico" && diagnostico && baseDiagnostico && (
        <PainelDiagnostico
          diagnostico={diagnostico}
          pedido={baseDiagnostico}
          agente={corrigindo ? { estado: "parado" } : agenteDiagnostico}
          onVerNoMapa={(id) => {
            setNode(id);
            setAluno(null);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}
    </div>
  );
}

function Ranking({ done, raiz, onPick }: { done: Student[]; raiz: Record<string, number>; onPick: (id: string) => void }) {
  const rows = Object.entries(raiz).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={spring} className="card p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Habilidades-raiz</p>
      <p className="mt-0.5 text-sm text-ink-soft">Clique para ver quem travou ali</p>
      <div className="mt-4 flex flex-col gap-1">
        {rows.length === 0 && <p className="py-6 text-center text-sm text-ink-faint">Nada ainda.</p>}
        <AnimatePresence>
          {rows.map(([id, n]) => (
            <motion.button
              layout
              key={id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={spring}
              onClick={() => onPick(id)}
              className="group rounded-xl px-2 py-2 text-left hover:bg-paper-deep/70"
            >
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{SKILL[id].nome}</span>
                <span className="font-display text-lg tabular-nums">{n}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper-deep">
                  <motion.div
                    className={cx("h-full rounded-full", SKILL[id].serie === "EM" ? "bg-brand" : "bg-pen")}
                    animate={{ width: `${(n / max) * 100}%` }}
                    transition={spring}
                  />
                </div>
                <span className="w-16 text-right text-[11px] text-ink-faint">
                  {SKILL[id].serie === "EM" ? "atual" : serieLabel(SKILL[id].serie)}
                </span>
              </div>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
      {done.length > 0 && (
        <p className="mt-4 border-t border-line pt-3 text-xs text-ink-faint">
          {done.filter((s) => !s.raiz).length} aluno(s) dominam os pré-requisitos
        </p>
      )}
    </motion.div>
  );
}

function NodePanel({
  id,
  done,
  aluno,
  onAluno,
  onClose,
}: {
  id: string;
  done: Student[];
  aluno: Student | null;
  onAluno: (s: Student | null) => void;
  onClose: () => void;
}) {
  const k = SKILL[id];
  const naRaiz = done.filter((s) => s.raiz === id);
  const passam = done.filter((s) => s.raiz !== id && s.respostas.some((r) => r.path?.includes(id)));
  const exemplo = naRaiz.flatMap((s) => s.respostas.filter((r) => r.skill === id))[0];

  return (
    <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={spring} className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            {k.serie === "EM" ? "Conteúdo atual" : serieLabel(k.serie)}
          </p>
          <h3 className="mt-0.5 font-display text-[22px] font-medium leading-tight">{k.nome}</h3>
          <Bncc code={k.bncc} className="mt-1.5 inline-block" />
        </div>
        <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full hover:bg-paper-deep">
          <X size={16} />
        </button>
      </div>

      {exemplo && (
        <div className="mt-4 rounded-2xl bg-pen-soft/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-pen">Erro típico</p>
          <p className="mt-1 font-hand text-[22px] leading-tight text-ink">“{exemplo.citacao}”</p>
          <p className="text-xs text-ink-soft">{exemplo.misconception}</p>
        </div>
      )}

      <StudentList title={`Travaram aqui (raiz) · ${naRaiz.length}`} list={naRaiz} aluno={aluno} onAluno={onAluno} />
      {passam.length > 0 && <StudentList title={`Passaram por aqui · ${passam.length}`} list={passam} aluno={aluno} onAluno={onAluno} muted />}
      <p className="mt-4 text-xs text-ink-faint">Clique num aluno para acender o caminho dele no mapa.</p>
    </motion.div>
  );
}

function StudentList({
  title,
  list,
  aluno,
  onAluno,
  muted,
}: {
  title: string;
  list: Student[];
  aluno: Student | null;
  onAluno: (s: Student | null) => void;
  muted?: boolean;
}) {
  return (
    <div className="mt-4">
      <p className="mb-1.5 text-xs font-semibold text-ink-soft">{title}</p>
      <div className="flex flex-col">
        {list.map((s, i) => (
          <motion.button
            key={s.id}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ ...spring, delay: i * 0.03 }}
            onClick={() => onAluno(aluno?.id === s.id ? null : s)}
            className={cx(
              "flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-sm",
              aluno?.id === s.id ? "bg-ink text-white" : "hover:bg-paper-deep/70",
              muted && aluno?.id !== s.id && "text-ink-soft",
            )}
          >
            <Avatar st={s} size={24} />
            <span className="flex-1 truncate">{s.nome}</span>
            <span className="text-[11px] opacity-60">{s.respostas.filter((r) => r.status === "errada").length} erros</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function LegendaPlano() {
  const itens = [
    { cor: "#fbe7e2", borda: "#d9412f66", nome: "Lacuna" },
    { cor: "#e0f3e8", borda: "#e5e5e5", nome: "Retomada" },
    { cor: "#f2f2f2", borda: "#e5e5e5", nome: "Bloqueada" },
    { cor: "#ffffff", borda: "#e5e5e5", nome: "Liberada" },
  ];
  return (
    <div className="absolute bottom-4 right-5 flex items-center gap-3 rounded-full bg-surface/80 px-3 py-1.5 text-[11px] text-ink-soft backdrop-blur">
      {itens.map((i) => (
        <span key={i.nome} className="flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-full border" style={{ background: i.cor, borderColor: i.borda }} />
          {i.nome}
        </span>
      ))}
    </div>
  );
}

function Legend() {
  return (
    <div className="absolute bottom-4 right-5 flex items-center gap-2 rounded-full bg-surface/80 px-3 py-1.5 text-[11px] text-ink-faint backdrop-blur">
      menos alunos
      {["#efebe2", "#f6dfb4", "#f3b98b", "#ec8466", "#d9412f"].map((c) => (
        <span key={c} className="h-2.5 w-5 rounded-full" style={{ background: c }} />
      ))}
      mais alunos
    </div>
  );
}
