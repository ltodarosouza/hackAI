"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Camera, Check, CircleSlash, Loader2, Minus, X } from "lucide-react";
import { useDemo, type ExamStatus } from "@/lib/demo-store";
import { PROVA, SKILL, STUDENT, TURMA_ROSTER, serieLabel, type Student } from "@/lib/data";
import { CorrecaoFotoAnimada } from "@/components/correcao-foto-animada";
import { ExamPaper } from "@/components/exam-paper";
import { StackTrace } from "@/components/stack-trace";
import { rotaProvaDemo } from "@/lib/rotas";
import { Avatar, Button, StatusRing, cx, spring } from "@/components/ui";

export default function Page() {
  return <Suspense><Correcao /></Suspense>;
}

function Correcao() {
  const params = useSearchParams();
  const router = useRouter();
  const { envios, status, reais, demos, corrigindoId, inicioEm, loteAtivo, corrigirProva, corrigirTurma, prontos } = useDemo();
  const [hoverQ, setHoverQ] = useState<number | null>(null);
  const loteAnterior = useRef(loteAtivo);
  const query = params.get("aluno");
  const envioPorQuery = envios.find((e) => e.id === query || e.aluno.id === query);
  /** simulados que ainda não ganharam uma prova real */
  const simulados = demos.filter((d) => !envios.some((e) => e.aluno.id === d.id));
  const simuladoPorQuery = simulados.find((d) => d.id === query);
  const conhecidoSemEnvio = !!query && !!(STUDENT[query] || TURMA_ROSTER.some((a) => a.id === query)) && !envioPorQuery;
  const atualId = corrigindoId;
  const selecionado = envioPorQuery
    ?? (atualId ? envios.find((e) => e.id === atualId || e.aluno.id === atualId) : undefined)
    ?? (!conhecidoSemEnvio && !simuladoPorQuery ? envios[envios.length - 1] : undefined);
  /** prova simulada em exibição (sem envio selecionado) */
  const simuladoAtivo = selecionado
    ? undefined
    : simuladoPorQuery ?? (!query && !envios.length ? simulados[0] : undefined);
  const alunoSelecionadoId = selecionado?.aluno.id ?? simuladoAtivo?.id ?? (conhecidoSemEnvio ? query! : TURMA_ROSTER[0].id);
  const alunoSelecionado = selecionado?.aluno ?? STUDENT[alunoSelecionadoId] ?? TURMA_ROSTER.find((a) => a.id === alunoSelecionadoId) ?? TURMA_ROSTER[0];
  const statusEnvio = (id: string, alunoId: string) => status[id] ?? status[alunoId] ?? "recebida";
  const faseAtual = selecionado ? statusEnvio(selecionado.id, selecionado.aluno.id) : undefined;
  // a prova ainda está sendo corrigida no servidor: mostra a foto e o agente trabalhando, sem botão de correção
  const processandoSel = !!selecionado?.correcao.processando;
  const inicioProva = selecionado?.correcao.criadaEm ? Date.parse(selecionado.correcao.criadaEm) : NaN;
  const inicioDaProva = Number.isFinite(inicioProva) ? inicioProva : undefined;

  const selecionar = useCallback((id: string) => router.replace(`${rotaProvaDemo("correcao")}?aluno=${encodeURIComponent(id)}`, { scroll: false }), [router]);
  const total = envios.length + simulados.length;
  const progresso = envios.filter((e) => statusEnvio(e.id, e.aluno.id) === "pronta").length
    + simulados.filter((d) => status[d.id] === "pronta").length;
  const pendentes = envios.filter((e) => !e.correcao.pendente && !e.correcao.processando && statusEnvio(e.id, e.aluno.id) !== "pronta").length;

  // Durante o lote, acompanhe a prova em andamento e deixe a última pronta selecionada.
  useEffect(() => {
    if (!loteAtivo || !corrigindoId) return;
    const envio = envios.find((e) => e.id === corrigindoId || e.aluno.id === corrigindoId);
    if (envio && query !== envio.aluno.id) selecionar(envio.aluno.id);
  }, [loteAtivo, corrigindoId, envios, query, selecionar]);

  useEffect(() => {
    if (loteAnterior.current && !loteAtivo && prontos.length && envios.length) {
      const ultimoId = prontos[prontos.length - 1];
      const ultimoPronto = envios.find((e) => e.aluno.id === ultimoId || e.id === ultimoId);
      if (ultimoPronto && query !== ultimoPronto.aluno.id) selecionar(ultimoPronto.aluno.id);
    }
    loteAnterior.current = loteAtivo;
  }, [loteAtivo, prontos, envios, query, selecionar]);

  const statusLabel = useMemo(() => {
    if (loteAtivo) return `Corrigindo ${progresso + 1} de ${total}`;
    return `${progresso} de ${total} prontas`;
  }, [loteAtivo, progresso, total]);

  return (
    <div className="flex flex-col gap-5 px-4 py-6 pb-16 md:px-8">
      <section aria-label="Provas enviadas" className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Fila de correção</p>
            <h1 className="mt-0.5 font-display text-2xl font-medium tracking-tight">Provas enviadas</h1>
            {total > 0 && <p className="mt-1 text-sm text-ink-soft">{statusLabel}</p>}
          </div>
          {total > 0 && <Button onClick={corrigirTurma} disabled={!pendentes || loteAtivo || !!corrigindoId}>Corrigir todas</Button>}
        </div>
        {total ? (
          <div className="flex flex-wrap gap-1 px-3 py-2">
            {envios.map((envio) => {
              const st = statusEnvio(envio.id, envio.aluno.id);
              return (
                <ItemFila key={envio.id} aluno={envio.aluno} st={st} active={selecionado?.id === envio.id}
                  texto={rotulo(st, !!envio.correcao.pendente)} onSelect={() => selecionar(envio.aluno.id)} />
              );
            })}
            {simulados.map((aluno) => (
              <ItemFila key={aluno.id} aluno={aluno} st={status[aluno.id] ?? "pronta"} active={!selecionado && simuladoAtivo?.id === aluno.id}
                texto={rotulo(status[aluno.id] ?? "pronta", false)} onSelect={() => selecionar(aluno.id)} />
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <p className="text-sm text-ink-soft">Nenhuma foto foi enviada ainda.</p>
            <Link href={rotaProvaDemo("captura")}><Button><Camera size={16} /> Ir para Captura</Button></Link>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_400px]">
        <section className="min-w-0">
          {selecionado ? (
            <>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Foto enviada</p>
                  <h2 className="font-display text-2xl font-medium tracking-tight">{selecionado.aluno.nome}</h2>
                </div>
              </div>
              {processandoSel ? (
                <figure className="mx-auto w-full max-w-[900px] overflow-hidden rounded-2xl border border-line bg-surface shadow-paper">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={selecionado.foto} alt={`Foto da prova de ${selecionado.aluno.nome}`} className="block w-full" />
                </figure>
              ) : (
                <CorrecaoFotoAnimada
                  foto={selecionado.foto}
                  nome={selecionado.aluno.nome}
                  fase={faseAtual === "pronta" ? "pronta" : faseAtual === "lendo" || faseAtual === "corrigindo" ? faseAtual : "recebida"}
                  correcao={faseAtual === "pronta" || faseAtual === "lendo" || faseAtual === "corrigindo" ? selecionado.correcao : undefined}
                  inicioEm={corrigindoId === selecionado.id || corrigindoId === selecionado.aluno.id ? inicioEm : undefined}
                  highlightQ={hoverQ}
                  onHoverQ={setHoverQ}
                />
              )}
            </>
          ) : simuladoAtivo ? (
            <>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Prova de demonstração</p>
                  <h2 className="font-display text-2xl font-medium tracking-tight">{simuladoAtivo.nome}</h2>
                </div>
              </div>
              <ExamPaper st={simuladoAtivo} annotated highlightQ={hoverQ} onHoverQ={setHoverQ} />
            </>
          ) : (
            <div className="grid min-h-[360px] place-items-center rounded-2xl border-2 border-dashed border-line-strong bg-paper-deep/40 p-8 text-center">
              <div className="max-w-[380px]">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-surface text-ink-faint shadow-card"><CircleSlash size={24} /></span>
                <h2 className="mt-4 font-display text-2xl font-medium tracking-tight">Ainda sem foto</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">Nenhuma foto de {alunoSelecionado.nome.split(" ")[0]} foi enviada. Você pode enviar a prova pela Captura.</p>
                <Link className="mt-4 inline-block" href={`${rotaProvaDemo("captura")}?aluno=${encodeURIComponent(alunoSelecionadoId)}`}><Button><Camera size={16} /> Ir para Captura</Button></Link>
              </div>
            </div>
          )}
        </section>

        <aside className="h-fit">
          {selecionado?.correcao.pendente && (
            <div role="status" className="card mb-4 flex flex-col gap-3 p-5">
              <p className="text-sm font-semibold text-ink">Não consegui corrigir esta prova: <span className="font-normal text-ink-soft">{selecionado.correcao.pendente}</span></p>
              <p className="text-sm leading-relaxed text-ink-soft">A foto continua salva aqui. Você pode tirar outra foto desta prova.</p>
              <Link className="self-start" href={`${rotaProvaDemo("captura")}?aluno=${encodeURIComponent(selecionado.aluno.id)}`}><Button><Camera size={16} /> Tentar de novo</Button></Link>
            </div>
          )}
          {selecionado && faseAtual === "recebida" && !selecionado.correcao.pendente && !processandoSel && (
            <div className="card mb-4 flex flex-col gap-3 p-5">
              <p className="text-sm font-semibold text-ink">Correção do modelo</p>
              <p className="text-sm text-ink-soft">A foto foi recebida. Você pode começar a correção quando quiser.</p>
              <Button onClick={() => void corrigirProva(selecionado.id)} disabled={!!corrigindoId}>Corrigir</Button>
            </div>
          )}
          {selecionado && (processandoSel || faseAtual === "lendo" || faseAtual === "corrigindo") && (
            <div className="card mb-4 flex flex-col gap-3 p-5">
              <p className="text-sm font-semibold text-ink">Correção do modelo</p>
              <AgenteTrabalhando
                key={selecionado.id}
                inicioEm={processandoSel ? inicioDaProva : corrigindoId === selecionado.id || corrigindoId === selecionado.aluno.id ? inicioEm : undefined}
              />
            </div>
          )}
          <AnimatePresence mode="wait">
            {selecionado && faseAtual === "pronta" && reais[selecionado.aluno.id] ? (
              <motion.div key={selecionado.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={spring} className="flex flex-col gap-6">
                <CorrecaoModelo st={reais[selecionado.aluno.id]} hoverQ={hoverQ} onHoverQ={setHoverQ} />
                {reais[selecionado.aluno.id].respostas.some((r) => r.status === "errada") && <div><p className="mb-3 text-sm font-semibold text-ink">Por que errou</p><StackTrace st={reais[selecionado.aluno.id]} highlightQ={hoverQ} onHoverQ={setHoverQ} /></div>}
              </motion.div>
            ) : simuladoAtivo ? (
              <motion.div key={`sim-${simuladoAtivo.id}`} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={spring} className="flex flex-col gap-6">
                <CorrecaoModelo st={reais[simuladoAtivo.id] ?? simuladoAtivo} hoverQ={hoverQ} onHoverQ={setHoverQ} />
                {(reais[simuladoAtivo.id] ?? simuladoAtivo).respostas.some((r) => r.status === "errada") && <div><p className="mb-3 text-sm font-semibold text-ink">Por que errou</p><StackTrace st={reais[simuladoAtivo.id] ?? simuladoAtivo} highlightQ={hoverQ} onHoverQ={setHoverQ} /></div>}
              </motion.div>
            ) : selecionado && faseAtual !== "pronta" && faseAtual !== "recebida" && faseAtual !== "lendo" && faseAtual !== "corrigindo" ? (
              <motion.div key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="card flex flex-col gap-3 p-5">
                <p className="text-sm font-semibold text-ink">Correção do modelo</p>
                <p className="text-sm text-ink-soft">Aguardando a foto ser corrigida.</p>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </aside>
      </div>
    </div>
  );
}

/** o que o agente faz com a prova, em português do dia a dia (pode levar até 5 minutos no total) */
const PASSOS_AGENTE = [
  "Endireitando a foto da folha",
  "Lendo o nome no cabeçalho",
  "Separando as questões",
  "Lendo o raciocínio linha a linha",
  "Refazendo cada conta do aluno",
  "Procurando onde o raciocínio desviou",
  "Ligando o erro à habilidade da BNCC",
  "Escrevendo o diagnóstico",
];
const MS_POR_PASSO = 30000;

/** O agente trabalhando: o passo de agora brilha, os anteriores ganham um ✓. */
function AgenteTrabalhando({ inicioEm }: { inicioEm?: number }) {
  const [inicio] = useState(() => inicioEm ?? Date.now());
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const iv = setInterval(() => setAgora(Date.now()), 500);
    return () => clearInterval(iv);
  }, []);
  // o último passo fica brilhando até a correção voltar
  const atual = Math.min(Math.floor(Math.max(agora - inicio, 0) / MS_POR_PASSO), PASSOS_AGENTE.length - 1);
  const visiveis = PASSOS_AGENTE.slice(Math.max(0, atual - 3), atual + 1);
  const seg = Math.floor(Math.max(agora - inicio, 0) / 1000);
  return (
    <div>
    <p className="mb-3 text-xs text-ink-faint">
      Pode levar até 5 minutos · <span className="tabular-nums">{Math.floor(seg / 60)}:{String(seg % 60).padStart(2, "0")}</span>
    </p>
    <ul className="flex flex-col gap-1.5" aria-live="polite">
      <AnimatePresence initial={false}>
        {visiveis.map((texto) => {
          const feito = PASSOS_AGENTE.indexOf(texto) < atual;
          return (
            <motion.li
              key={texto}
              layout="position"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: feito ? 0.55 : 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-2 text-sm"
            >
              {feito ? (
                <Check size={14} strokeWidth={3} className="shrink-0 text-sage" />
              ) : (
                <Loader2 size={14} className="shrink-0 animate-spin text-brand" />
              )}
              <span className={feito ? "text-ink-soft" : "shimmer font-medium"}>{texto}{feito ? "" : "…"}</span>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
    </div>
  );
}

/** Rótulo do item na fila de provas. */
function rotulo(st: ExamStatus, pendente: boolean) {
  if (st === "pronta") return "Pronta";
  if (pendente) return "Não corrigida";
  return st === "corrigindo" || st === "lendo" ? "Em correção" : "Recebida";
}

function ItemFila({ aluno, st, active, texto, onSelect }: { aluno: Student; st: ExamStatus; active: boolean; texto: string; onSelect: () => void }) {
  return (
    <button onClick={onSelect} title={aluno.nome} aria-current={active ? "true" : undefined}
      className={cx("relative flex min-h-16 shrink-0 items-center gap-2 rounded-2xl px-3 py-2 text-left", !active && "hover:bg-surface/70")}>
      {active && <motion.span layoutId="envio-pill" className="absolute inset-0 rounded-2xl bg-surface shadow-card" transition={spring} />}
      <span className="relative"><StatusRing status={st} size={40}><Avatar st={aluno} size={31} /></StatusRing></span>
      <span className="relative max-w-[130px]">
        <span className="block truncate text-sm font-medium">{aluno.nome}</span>
        <span className="block text-xs text-ink-faint">{texto}</span>
      </span>
    </button>
  );
}

/** Mostra apenas dados adaptados da correção real do backend. */
function CorrecaoModelo({ st, hoverQ, onHoverQ }: { st: Student; hoverQ: number | null; onHoverQ: (q: number | null) => void }) {
  const certas = st.respostas.filter((r) => r.status === "certa").length;
  return <div className="card overflow-hidden">
    <div className="flex items-center justify-between border-b border-line px-5 py-4">
      <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Correção do modelo</p><p className="mt-0.5 text-sm text-ink-soft">{certas} de {st.respostas.length} questões certas</p></div>
      <span className={cx("font-display text-[34px] font-medium tabular-nums leading-none", st.nota < 6 ? "text-pen" : "text-sage")}>{st.nota.toFixed(1).replace(".", ",")}</span>
    </div>
    <ul>{st.respostas.map((r) => {
      const skill = r.skill ? SKILL[r.skill] : undefined;
      const Icon = r.status === "certa" ? Check : r.status === "errada" ? X : Minus;
      const final = r.linhas[r.linhas.length - 1];
      return <li key={r.q} onMouseEnter={() => onHoverQ(r.q)} onMouseLeave={() => onHoverQ(null)} className={cx("flex gap-3 border-b border-line px-5 py-3.5 transition-colors last:border-0", hoverQ === r.q ? "bg-paper-deep/70" : hoverQ != null && "opacity-50")}>
        <span className={cx("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full", r.status === "certa" && "bg-sage-soft text-sage", r.status === "errada" && "bg-pen-soft text-pen", r.status === "branco" && "bg-paper-deep text-ink-faint")}><Icon size={14} strokeWidth={3} /></span>
        <div className="min-w-0 text-sm">
          <p className="font-semibold">Questão {r.q}{r.enunciado && <span className="font-normal text-ink-faint"> · {r.enunciado}</span>}</p>
          {r.status === "certa" && <p className="mt-0.5 text-ink-soft">Certa. Resposta: <span className="font-mono text-[12.5px]">{final}</span></p>}
          {r.status === "branco" && <p className="mt-0.5 text-ink-soft">Em branco: sem evidência para diagnosticar.</p>}
          {r.status === "errada" && <><p className="mt-0.5 text-ink-soft">Errou na linha {(r.erroLinha ?? 0) + 1}: <span className="font-mono text-[12.5px] text-pen">{r.citacao ?? r.linhas[r.erroLinha ?? 0]}</span></p><p className="mt-0.5 text-ink-soft">{r.misconception}{skill && <> · <span className="font-medium text-ink">{skill.nome}</span> <span className="text-ink-faint">({skill.serie === "EM" ? "conteúdo atual" : serieLabel(skill.serie)})</span></>}</p></>}
        </div>
      </li>;
    })}</ul>
  </div>;
}
