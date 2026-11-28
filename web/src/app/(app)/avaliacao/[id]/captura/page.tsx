"use client";

import Link from "next/link";
import { Suspense, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, Camera, CircleSlash, Sparkles } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { LIVE_STUDENT_ID, PROVA, STUDENT, TURMA_ROSTER } from "@/lib/data";
import { useCaptureUrl } from "@/lib/use-mobile";
import { ExamThumb, FotoThumb } from "@/components/exam-paper";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";
import { Avatar, Button, StatusRing, cx, softSpring, spring, statusMeta } from "@/components/ui";

export default function Page() {
  return (
    <Suspense>
      <Captura />
    </Suspense>
  );
}

function Captura() {
  const { status, fotos, chegou, corrigirTurma, turmaIniciada, enviarFoto, enviarFotos, naFila, erroEnvio, avisoEnvio, podeReenviar, idParaReenviar, tentarDeNovo } = useDemo();
  const router = useRouter();
  const params = useSearchParams();
  const alunoSelecionado = TURMA_ROSTER.find((aluno) => aluno.id === params.get("aluno"));
  const url = useCaptureUrl(PROVA.id, alunoSelecionado?.id);
  const inputFotoRef = useRef<HTMLInputElement>(null);
  const inputCameraRef = useRef<HTMLInputElement>(null);

  const selecionarFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivos = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
    if (alunoSelecionado && arquivos[0]) void enviarFoto(arquivos[0], alunoSelecionado.id);
    else if (arquivos.length) void enviarFotos(arquivos);
    e.target.value = "";
  };

  const recebidas = TURMA_ROSTER.filter((a) => status[a.id] && status[a.id] !== "aguardando").length;
  const live = chegou ? STUDENT[chegou] : null;
  const liveReady = live && status[live.id] === "pronta";

  const corrigir = () => {
    corrigirTurma();
    router.push(`/avaliacao/${PROVA.id}/correcao`);
  };

  return (
    <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-8 px-4 py-6 pb-28 md:px-10 md:py-8 lg:grid-cols-[360px_1fr]">
      {/* passo a passo */}
      <div className="card h-fit p-6 md:p-7 lg:sticky lg:top-[150px]">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Como funciona</p>
        <h2 className="mt-1 font-display text-[24px] font-medium leading-tight tracking-tight">Da foto à correção em 4 passos</h2>

        <ol className="mt-6 flex flex-col">
          <Passo n={1} titulo="Crie a avaliação" texto="Escolha a turma e dê um nome à prova.">
            <NovaAvaliacaoButton variant="soft" className="mt-2" />
          </Passo>

          <Passo n={2} titulo="Fotografe as provas" texto="Uma foto por prova. Ela é endireitada e lida na hora.">
            {/* celular: abre a câmera direto */}
            {alunoSelecionado ? (
              <button
                onClick={() => inputCameraRef.current?.click()}
                className="mt-2 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lift md:hidden"
              >
                <Camera size={16} /> Abrir câmera
              </button>
            ) : (
              <Link
                href={`/capturar/${PROVA.id}`}
                className="mt-2 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lift md:hidden"
              >
                <Camera size={16} /> Abrir câmera
              </Link>
            )}
            <button
              onClick={() => inputFotoRef.current?.click()}
              className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-ink-faint hover:text-ink-soft md:hidden"
            >
              ou escolher {alunoSelecionado ? "uma foto" : "fotos"}
            </button>
            {/* computador: QR para continuar no celular */}
            <div className="mt-3 hidden items-center gap-4 rounded-2xl bg-paper-deep p-3 md:flex">
              <div className="shrink-0 rounded-2xl bg-white p-2 shadow-card">
                {url ? <QRCodeSVG value={url} size={92} fgColor="#1b2340" level="M" /> : <div className="h-[92px] w-[92px]" />}
              </div>
              <p className="text-xs leading-relaxed text-ink-soft">
                Aponte a câmera do celular para o código. As fotos aparecem aqui ao lado.
              </p>
            </div>
            <button
              onClick={() => inputFotoRef.current?.click()}
              className="mt-2 hidden items-center gap-1.5 text-[11px] text-ink-faint hover:text-ink-soft md:inline-flex"
            >
              {alunoSelecionado ? "enviar foto da prova" : "enviar fotos das provas"}
            </button>
            <input type="file" accept="image/*" multiple={!alunoSelecionado} className="hidden" ref={inputFotoRef} onChange={selecionarFoto} />
            {alunoSelecionado && <input type="file" accept="image/*" capture="environment" className="hidden" ref={inputCameraRef} onChange={selecionarFoto} />}
            {alunoSelecionado && <p className="mt-1 text-xs text-ink-soft">Foto para {alunoSelecionado.nome}</p>}
            {!alunoSelecionado && naFila > 0 && <p className="mt-2 text-xs text-ink-faint">+{naFila} {naFila === 1 ? "foto" : "fotos"} na fila</p>}
            {erroEnvio && <p className="mt-2 text-xs text-pen">{erroEnvio}</p>}
            {avisoEnvio && <p className="mt-2 text-xs text-ink-faint">{avisoEnvio}</p>}
            {podeReenviar && idParaReenviar === (alunoSelecionado?.id ?? LIVE_STUDENT_ID) && (
              <button onClick={() => tentarDeNovo(alunoSelecionado?.id)} className="mt-1 text-xs font-semibold text-ink underline">Tentar de novo</button>
            )}
          </Passo>

          <Passo n={3} titulo="Confirme o aluno" texto="Lemos o nome no cabeçalho. Aluno novo entra na turma na hora; você só confirma se houver dúvida." />

          <Passo n={4} titulo="Corrija a turma" texto="Quem já fez outras provas e não entregou esta fica como “prova não realizada”." last>
            <Button variant="primary" disabled={turmaIniciada} onClick={corrigir} className="mt-2 disabled:opacity-50">
              <Sparkles size={16} /> {turmaIniciada ? "Corrigindo turma…" : "Corrigir turma"}
            </Button>
          </Passo>
        </ol>
      </div>

      {/* grade de provas */}
      <div>
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Provas da turma {PROVA.turma}</p>
          <h2 className="font-display text-[26px] font-medium tracking-tight md:text-[30px]">
            <motion.span key={recebidas} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="inline-block tabular-nums">
              {recebidas}
            </motion.span>{" "}
            de {TURMA_ROSTER.length} recebidas
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-4">
          {TURMA_ROSTER.map((a, i) => {
            const st = STUDENT[a.id];
            const s = status[a.id] ?? "aguardando";
            const semProva = s === "aguardando";
            const naoRealizada = semProva && turmaIniciada;
            const isLive = chegou === a.id;
            return (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ ...softSpring, delay: 0.05 + i * 0.03 }}
                className={cx("card relative p-3", naoRealizada && "opacity-70")}
              >
                <Link href={`/avaliacao/${PROVA.id}/correcao?aluno=${a.id}`} className="relative block">
                  <AnimatePresence mode="popLayout">
                    {semProva || !st ? (
                      <motion.div
                        key="vazio"
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="grid aspect-[3/4] w-full place-items-center rounded-[6px] border-2 border-dashed border-line-strong bg-paper"
                      >
                        <div className="flex flex-col items-center gap-2 px-2 text-center text-ink-faint">
                          {naoRealizada ? (
                            <>
                              <CircleSlash size={22} />
                              <span className="text-xs">prova não realizada</span>
                            </>
                          ) : (
                            <>
                              <motion.span animate={{ scale: [1, 1.12, 1] }} transition={{ duration: 1.6, repeat: Infinity }}>
                                <Camera size={22} />
                              </motion.span>
                              <span className="text-xs">aguardando foto</span>
                            </>
                          )}
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="foto"
                        initial={isLive ? { x: -520, y: -60, rotate: -14, scale: 1.5, opacity: 0 } : false}
                        animate={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 120, damping: 16 }}
                      >
                        {fotos[a.id] ? <FotoThumb src={fotos[a.id]} nome={a.nome} /> : <ExamThumb st={st} corrigida={s === "pronta"} />}
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {isLive && !semProva && (
                    <motion.span
                      initial={{ opacity: 0.9, scale: 1 }}
                      animate={{ opacity: 0, scale: 1.25 }}
                      transition={{ delay: 0.6, duration: 0.9 }}
                      className="pointer-events-none absolute inset-0 rounded-[8px] ring-4 ring-brand"
                    />
                  )}
                </Link>
                <div className="mt-3 flex items-center gap-2.5">
                  <StatusRing status={s} size={30}>
                    <Avatar st={a} size={22} />
                  </StatusRing>
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-sm font-semibold">{a.nome}</p>
                    <p className="text-[11px] text-ink-faint">
                      {naoRealizada ? "Não realizada" : statusMeta(s).label}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* toast: a prova ao vivo chegou */}
      <AnimatePresence>
        {live && !turmaIniciada && (
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={spring}
            className="fixed inset-x-4 bottom-24 z-50 flex items-center gap-4 rounded-[20px] border border-line bg-surface p-4 shadow-lift md:inset-x-auto md:right-8 md:w-[360px]"
          >
            <StatusRing status={status[live.id]} size={46}>
              <Avatar st={live} size={36} />
            </StatusRing>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Prova de {live.nome} chegou</p>
              <p className="text-xs text-ink-faint">{liveReady ? "Correção pronta" : `${statusMeta(status[live.id]).label}…`}</p>
            </div>
            <Link
              href={`/avaliacao/${PROVA.id}/correcao?aluno=${live.id}`}
              className="flex items-center gap-1 rounded-full bg-ink px-3 py-2 text-xs font-semibold text-white"
            >
              Ver <ArrowRight size={13} />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Passo({
  n,
  titulo,
  texto,
  last,
  children,
}: {
  n: number;
  titulo: string;
  texto: string;
  last?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!last && <span className="absolute left-[13px] top-8 h-[calc(100%-32px)] w-px bg-line-strong" />}
      <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-white">{n}</span>
      <div className="min-w-0 pt-0.5">
        <p className="font-semibold">{titulo}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{texto}</p>
        {children}
      </div>
    </li>
  );
}
