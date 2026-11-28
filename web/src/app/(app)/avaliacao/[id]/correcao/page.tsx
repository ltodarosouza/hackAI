"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Camera, Check, CircleSlash, Download, Loader2, Minus, X } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { LIVE_STUDENT_ID, PROVA, SKILL, STUDENT, TURMA_ROSTER, serieLabel, type RosterEntry, type Student } from "@/lib/data";
import { ExamPaper, ProvaFoto } from "@/components/exam-paper";
import { StackTrace } from "@/components/stack-trace";
import { Avatar, Button, StatusRing, cx, spring, statusMeta } from "@/components/ui";

export default function Page() {
  return (
    <Suspense>
      <Correcao />
    </Suspense>
  );
}

function Correcao() {
  const params = useSearchParams();
  const router = useRouter();
  const { status, turmaIniciada, reais, fotos, correcoes, erroEnvio, podeReenviar, idParaReenviar, tentarDeNovo } = useDemo();
  const [hoverQ, setHoverQ] = useState<number | null>(null);
  const [vista, setVista] = useState<"corrigida" | "foto">("corrigida");

  const fallback = status[LIVE_STUDENT_ID] !== "aguardando" || erroEnvio ? LIVE_STUDENT_ID : TURMA_ROSTER[0].id;
  const aluno = TURMA_ROSTER.find((a) => a.id === params.get("aluno")) ?? TURMA_ROSTER.find((a) => a.id === fallback)!;
  const alunoDe = (id: string) => reais[id] ?? STUDENT[id];
  const st: Student | undefined = alunoDe(aluno.id);
  const s = status[aluno.id] ?? "aguardando";
  const falhou = !!erroEnvio && st?.id === LIVE_STUDENT_ID && s === "aguardando" && idParaReenviar === LIVE_STUDENT_ID;
  const semProva = (s === "aguardando" && !falhou) || !st;
  const naoRealizada = semProva && turmaIniciada;
  const pronta = s === "pronta" && !!st;
  const foto = fotos[aluno.id];

  const select = (id: string) => router.replace(`/avaliacao/${PROVA.id}/correcao?aluno=${id}`, { scroll: false });

  return (
    <div className="flex flex-col gap-6 px-4 py-6 pb-28 md:px-8">
      {/* faixa de alunos (ordem da chamada) */}
      <div className="scroll-thin -mx-2 flex gap-1 overflow-x-auto px-2 pb-1">
        {TURMA_ROSTER.map((a) => {
          const active = a.id === aluno.id;
          const as = status[a.id] ?? "aguardando";
          const al = alunoDe(a.id) ?? a;
          const ready = as === "pronta" && alunoDe(a.id);
          const ausente = as === "aguardando" && turmaIniciada;
          return (
            <button
              key={a.id}
              onClick={() => select(a.id)}
              title={al.nome}
              className={cx("relative flex shrink-0 flex-col items-center gap-1 rounded-2xl px-2.5 pb-2 pt-2.5", !active && "hover:bg-surface/70")}
            >
              {active && <motion.span layoutId="aluno-pill" className="absolute inset-0 rounded-2xl bg-surface shadow-card" transition={spring} />}
              <span className={cx("relative", ausente && "opacity-40 grayscale")}>
                <StatusRing status={as} size={40}>
                  <Avatar st={a} size={31} />
                </StatusRing>
                {ready && (
                  <span
                    className={cx(
                      "absolute -bottom-1 -right-2 rounded-full bg-surface px-1 font-display text-[11px] font-semibold tabular-nums shadow-card",
                    al.nota < 6 ? "text-pen" : "text-sage",
                    )}
                  >
                    {al.nota.toFixed(1).replace(".", ",")}
                  </span>
                )}
                {ausente && (
                  <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-surface text-ink-faint shadow-card">
                    <CircleSlash size={11} />
                  </span>
                )}
              </span>
              <span className={cx("relative max-w-[64px] truncate text-[11px]", active ? "font-semibold text-ink" : "text-ink-soft")}>
                {al.nome.split(" ")[0]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_400px]">
        {/* foto da prova */}
        <section className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Foto da prova</p>
              <h2 className="font-display text-2xl font-medium tracking-tight">{st?.nome ?? aluno.nome}</h2>
              {falhou && <p className="text-sm text-ink-faint">A correção falhou</p>}
            </div>
            {!semProva && (
              <div className="flex items-center gap-2">
                <div className="flex rounded-full bg-paper-deep p-1 text-xs font-semibold">
                  {(["foto", "corrigida"] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => setVista(v)}
                      disabled={v === "corrigida" && !pronta}
                      className={cx(
                        "relative rounded-full px-3 py-1.5 transition-colors disabled:opacity-40",
                        vista === v ? "text-ink" : "text-ink-soft",
                      )}
                    >
                      {vista === v && <motion.span layoutId="vista-pill" className="absolute inset-0 rounded-full bg-surface shadow-card" transition={spring} />}
                      <span className="relative">{v === "foto" ? "Foto original" : "Com correção"}</span>
                    </button>
                  ))}
                </div>
                <Button variant="ghost" disabled={!pronta} className="hidden disabled:opacity-40 sm:inline-flex">
                  <Download size={16} /> PDF
                </Button>
              </div>
            )}
          </div>

          {semProva ? (
            <>
              <SemProva aluno={aluno} naoRealizada={naoRealizada} />
              {s === "aguardando" && !falhou && (
                <div className="mt-3 flex justify-center">
                  <Link
                    href={`/avaliacao/${PROVA.id}/captura?aluno=${aluno.id}`}
                    className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lift transition-colors hover:bg-[#2a2a2a]"
                  >
                    <Camera size={16} /> Enviar foto
                  </Link>
                </div>
              )}
            </>
          ) : (
            <div className="relative overflow-x-auto rounded-[28px] bg-paper-deep/70 px-3 py-6 md:px-6 md:py-10">
              <div className={foto ? undefined : "min-w-[640px]"}>
                <AnimatePresence mode="wait">
                  <motion.div key={st!.id + vista + (pronta ? "-ok" : "") + (foto ?? "")} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.15 }}>
                    {foto ? (
                      <ProvaFoto src={foto} st={st!} correcao={correcoes[aluno.id]} annotated={pronta && vista === "corrigida"} highlightQ={hoverQ} onHoverQ={setHoverQ} />
                    ) : (
                      <ExamPaper st={st!} annotated={pronta && vista === "corrigida"} highlightQ={hoverQ} onHoverQ={setHoverQ} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
              {!pronta && <ScanOverlay label={s === "aguardando" && erroEnvio && st?.id === LIVE_STUDENT_ID ? erroEnvio : statusMeta(s).label} busy={s === "lendo" || s === "corrigindo"} />}
            </div>
          )}
          {falhou && (
            <div className="mt-3 flex justify-center">
              {podeReenviar ? (
                <Button onClick={() => tentarDeNovo(aluno.id)}>Tentar de novo</Button>
              ) : (
                <Link href={`/avaliacao/${PROVA.id}/captura`}><Button>Enviar a foto de novo</Button></Link>
              )}
            </div>
          )}
        </section>

        {/* correção do modelo */}
        <aside className="h-fit xl:sticky xl:top-[150px] xl:pt-[60px]">
          <AnimatePresence mode="wait">
            {pronta ? (
              <motion.div
                key={st!.id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={spring}
                className="flex flex-col gap-6"
              >
                <CorrecaoModelo st={st!} hoverQ={hoverQ} onHoverQ={setHoverQ} />
                {st!.respostas.some((r) => r.status === "errada") && (
                  <div>
                    <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Por que errou</p>
                    <StackTrace st={st!} highlightQ={hoverQ} onHoverQ={setHoverQ} />
                  </div>
                )}
              </motion.div>
            ) : semProva ? null : (
              <motion.div key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="card flex flex-col gap-3 p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Correção do modelo</p>
                {[70, 90, 55, 80].map((w, i) => (
                  <motion.div
                    key={i}
                    className="h-3 rounded-full bg-paper-deep"
                    style={{ width: `${w}%` }}
                    animate={{ opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.15 }}
                  />
                ))}
                <p className="mt-2 text-sm text-ink-faint">
                  {s === "recebida" ? "Foto recebida. A correção começa quando você corrigir a turma." : "Corrigindo esta prova…"}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </div>
    </div>
  );
}

/** a correção que o modelo gerou, questão por questão */
function CorrecaoModelo({ st, hoverQ, onHoverQ }: { st: Student; hoverQ: number | null; onHoverQ: (q: number | null) => void }) {
  const certas = st.respostas.filter((r) => r.status === "certa").length;
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Correção do modelo</p>
          <p className="mt-0.5 text-sm text-ink-soft">
            {certas} de {st.respostas.length} questões certas
          </p>
        </div>
        <span className={cx("font-display text-[34px] font-medium tabular-nums leading-none", st.nota < 6 ? "text-pen" : "text-sage")}>
          {st.nota.toFixed(1).replace(".", ",")}
        </span>
      </div>
      <ul>
        {st.respostas.map((r) => {
          const q = PROVA.questoes.find((x) => x.n === r.q);
          const skill = r.skill ? SKILL[r.skill] : undefined;
          const Icon = r.status === "certa" ? Check : r.status === "errada" ? X : Minus;
          const final = r.linhas[r.linhas.length - 1];
          return (
            <li
              key={r.q}
              onMouseEnter={() => onHoverQ(r.q)}
              onMouseLeave={() => onHoverQ(null)}
              className={cx(
                "flex gap-3 border-b border-line px-5 py-3.5 transition-colors last:border-0",
                hoverQ === r.q ? "bg-paper-deep/70" : hoverQ != null && "opacity-50",
              )}
            >
              <span
                className={cx(
                  "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full",
                  r.status === "certa" && "bg-sage-soft text-sage",
                  r.status === "errada" && "bg-pen-soft text-pen",
                  r.status === "branco" && "bg-paper-deep text-ink-faint",
                )}
              >
                <Icon size={14} strokeWidth={3} />
              </span>
              <div className="min-w-0 text-sm">
                <p className="font-semibold">
                  Questão {r.q} <span className="font-normal text-ink-faint">· {r.enunciado ?? q?.enunciado ?? ""}</span>
                </p>
                {r.status === "certa" && <p className="mt-0.5 text-ink-soft">Certa. Resposta: <span className="font-mono text-[12.5px]">{final}</span></p>}
                {r.status === "branco" && <p className="mt-0.5 text-ink-soft">Em branco: sem evidência para diagnosticar.</p>}
                {r.status === "errada" && (
                  <>
                    <p className="mt-0.5 text-ink-soft">
                      Errou na linha {(r.erroLinha ?? 0) + 1}: <span className="font-mono text-[12.5px] text-pen">{r.citacao ?? r.linhas[r.erroLinha ?? 0]}</span>
                    </p>
                    <p className="mt-0.5 text-ink-soft">
                      {r.misconception}{skill && <> · <span className="font-medium text-ink">{skill.nome}</span>{" "}
                        <span className="text-ink-faint">({skill.serie === "EM" ? "conteúdo atual" : serieLabel(skill.serie)})</span></>}
                    </p>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SemProva({ aluno, naoRealizada }: { aluno: RosterEntry; naoRealizada: boolean }) {
  return (
    <div className="grid min-h-[420px] place-items-center rounded-[28px] border-2 border-dashed border-line-strong bg-paper-deep/40 p-8 text-center">
      <div className="max-w-[360px]">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-surface text-ink-faint shadow-card">
          {naoRealizada ? <CircleSlash size={24} /> : <Camera size={24} />}
        </span>
        <h3 className="mt-4 font-display text-2xl font-medium tracking-tight">{naoRealizada ? "Prova não realizada" : "Aguardando a foto"}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
          {naoRealizada
            ? `Nenhuma prova de ${aluno.nome.split(" ")[0]} foi enviada. Ela não entra na nota nem no mapa da turma.`
            : `Ainda não chegou foto da prova de ${aluno.nome.split(" ")[0]}. Se o aluno faltou, ao corrigir a turma ela fica marcada como não realizada.`}
        </p>
      </div>
    </div>
  );
}

function ScanOverlay({ label, busy }: { label: string; busy: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px]">
      {busy && (
        <motion.div
          className="absolute inset-x-0 h-28 bg-gradient-to-b from-transparent via-brand/15 to-transparent"
          animate={{ top: ["-10%", "100%"] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      <div className="absolute left-1/2 top-6 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white shadow-lift">
        {busy && <Loader2 size={14} className="animate-spin" />}
        {label}
      </div>
    </div>
  );
}
