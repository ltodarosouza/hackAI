"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Camera, Check, CircleSlash, Loader2, Minus, X } from "lucide-react";
import { useDemo, type ExamStatus } from "@/lib/demo-store";
import { SKILL, STUDENT, TURMA_ROSTER, serieLabel, type Student } from "@/lib/data";
import { CorrecaoAoVivo } from "@/components/correcao-ao-vivo";
import type { CorrecaoProva } from "@/lib/api";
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
  const { envios, status, reais, demos, corrigindoId, loteAtivo, corrigirProva, corrigirTurma, erroEnvio } = useDemo();
  const [hoverQ, setHoverQ] = useState<number | null>(null);
  const [replayAtivo, setReplayAtivo] = useState(false);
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

  const selecionar = useCallback((id: string) => router.replace(`${rotaProvaDemo("correcao")}?aluno=${encodeURIComponent(id)}`, { scroll: false }), [router]);
  const total = envios.length + simulados.length;
  const progresso = envios.filter((e) => statusEnvio(e.id, e.aluno.id) === "pronta").length
    + simulados.filter((d) => status[d.id] === "pronta").length;
  /** provas em que a correção parou e pode rodar de novo */
  const paradas = envios.filter((e) => e.correcao.estado === "erro" || (!!e.correcao.pendente && e.correcao.estado !== "corrigindo")).length;

  const statusLabel = useMemo(() => {
    if (corrigindoId) return `${progresso} de ${total} prontas · o agente está corrigindo`;
    return `${progresso} de ${total} prontas`;
  }, [corrigindoId, progresso, total]);

  return (
    <div className="flex flex-col gap-5 px-4 py-6 pb-16 md:px-8">
      <section aria-label="Provas enviadas" className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Fila de correção</p>
            <h1 className="mt-0.5 font-display text-2xl font-medium tracking-tight">Provas enviadas</h1>
            {total > 0 && <p className="mt-1 text-sm text-ink-soft">{statusLabel}</p>}
          </div>
          {paradas > 0 && <Button onClick={corrigirTurma} disabled={loteAtivo}>Corrigir de novo as que pararam ({paradas})</Button>}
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
              <CorrecaoAoVivo
                key={selecionado.correcao.id}
                correcao={selecionado.correcao}
                fotos={selecionado.fotos}
                nome={selecionado.aluno.nome}
                highlightQ={hoverQ}
                onHoverQ={setHoverQ}
                onReplay={setReplayAtivo}
              />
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
          {selecionado && faseAtual === "recebida" && (
            <div role="status" className="card mb-4 flex flex-col gap-3 p-5">
              <p className="text-sm font-semibold text-ink">A correção parou</p>
              <p className="text-sm leading-relaxed text-ink-soft">{selecionado.correcao.pendente ?? "A correção automática não terminou."} A foto continua salva.</p>
              {erroEnvio && <p className="text-xs text-pen">{erroEnvio}</p>}
              <Button onClick={() => void corrigirProva(selecionado.id)}>Corrigir de novo</Button>
            </div>
          )}
          {selecionado && (faseAtual === "lendo" || faseAtual === "corrigindo" || (faseAtual === "pronta" && replayAtivo)) && <AndamentoAoVivo correcao={selecionado.correcao} hoverQ={hoverQ} onHoverQ={setHoverQ} replay={replayAtivo && faseAtual === "pronta"} />}
          <AnimatePresence mode="wait">
            {selecionado && faseAtual === "pronta" && !replayAtivo && reais[selecionado.aluno.id] ? (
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

/** Rótulo do item na fila de provas. */
function rotulo(st: ExamStatus, pendente: boolean) {
  if (st === "pronta") return "Pronta";
  if (st === "corrigindo" || st === "lendo") return "Corrigindo ao vivo";
  return pendente ? "Correção parou" : "Recebida";
}

/** Painel enquanto o agente corrige: cada questão aparece conforme é lida e conferida. */
function AndamentoAoVivo({ correcao, hoverQ, onHoverQ, replay = false }: { correcao: CorrecaoProva; hoverQ: number | null; onHoverQ: (q: number | null) => void; replay?: boolean }) {
  const questoes = correcao.leitura.questoes;
  const paginas = correcao.paginas?.length ?? 1;
  return (
    <div className="card mb-4 overflow-hidden">
      <div className="border-b border-line px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Correção ao vivo</p>
        <p className="mt-0.5 inline-flex items-center gap-2 text-sm text-ink-soft" role="status"><Loader2 size={14} className="animate-spin" /> {replay ? "Lendo a prova e conferindo as questões" : correcao.andamento ?? "Corrigindo"}…</p>
        <p className="mt-1 text-xs text-ink-faint">Cada prova leva até uns 5 minutos para ser corrigida. Não travou: o agente está trabalhando.</p>
      </div>
      {questoes.length === 0 ? (
        <p className="px-5 py-4 text-sm text-ink-soft">O agente está lendo {paginas > 1 ? "as páginas" : "a prova"}. As questões aparecem aqui assim que forem lidas.</p>
      ) : (
        <ul>
          <AnimatePresence initial={false}>
            {questoes.map((q) => {
              const d = correcao.diagnosticos.find((x) => x.n === q.n && (x.pagina ?? 0) === (q.pagina ?? 0));
              const Icon = !d ? Loader2 : d.resultado === "certa" ? Check : X;
              return (
                <motion.li key={`${q.pagina ?? 0}-${q.n}`} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                  onMouseEnter={() => onHoverQ(q.n)} onMouseLeave={() => onHoverQ(null)}
                  className={cx("flex gap-3 border-b border-line px-5 py-3 text-sm last:border-0", hoverQ === q.n && "bg-paper-deep/70")}>
                  <span className={cx("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full", !d && "bg-paper-deep text-ink-faint", d?.resultado === "certa" && "bg-sage-soft text-sage", d?.resultado === "errada" && "bg-pen-soft text-pen")}>
                    <Icon size={14} strokeWidth={3} className={!d ? "animate-spin" : undefined} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold">Questão {q.n}{paginas > 1 && <span className="font-normal text-ink-faint"> · pág. {(q.pagina ?? 0) + 1}</span>}</p>
                    <p className="mt-0.5 text-ink-soft">{!d ? "Conferindo…" : d.resultado === "certa" ? "Certa." : d.bilhete ?? d.tipo ?? "Errada."}</p>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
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
