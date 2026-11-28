"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, ArrowRight, Camera, CircleSlash, Loader2 } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { PROVA, TURMA_ROSTER } from "@/lib/data";
import { useCaptureUrl } from "@/lib/use-mobile";
import { ExamThumb } from "@/components/exam-paper";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";
import { Avatar, StatusRing, cx, softSpring, spring, statusMeta } from "@/components/ui";

export default function Captura() {
  const { status, chegou, envios, previas, demos, turmaIniciada, enviarFoto, enviarFotos, naFila, erroEnvio, podeReenviar, idParaReenviar, tentarDeNovo } = useDemo();
  const searchParams = useSearchParams();
  const alunoAtalho = searchParams.get("aluno");
  const alunoSelecionadoId = alunoAtalho && TURMA_ROSTER.some((aluno) => aluno.id === alunoAtalho) ? alunoAtalho : null;
  const url = useCaptureUrl(PROVA.id, alunoSelecionadoId ?? undefined);
  const inputFotoRef = useRef<HTMLInputElement>(null);
  const inputCameraRef = useRef<HTMLInputElement>(null);

  const selecionarFoto = (e: React.ChangeEvent<HTMLInputElement>, destinoId?: string | null) => {
    const arquivos = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
    if (arquivos.length === 1 && destinoId && TURMA_ROSTER.some((aluno) => aluno.id === destinoId)) void enviarFoto(arquivos[0], destinoId);
    else if (arquivos.length) void enviarFotos(arquivos);
    e.target.value = "";
  };

  const liveEnvio = envios.find((envio) => envio.id === chegou || envio.aluno.id === chegou);
  const alunoCorrecao = alunoAtalho ?? liveEnvio?.aluno.id ?? envios[envios.length - 1]?.aluno.id;
  const correcaoHref = `/avaliacao/${PROVA.id}/correcao${alunoCorrecao ? `?aluno=${encodeURIComponent(alunoCorrecao)}` : ""}`;
  const capturaUrl = url && alunoSelecionadoId
    ? (() => {
        const destino = new URL(url);
        destino.pathname = `/avaliacao/${PROVA.id}/captura`;
        destino.searchParams.set("aluno", alunoSelecionadoId);
        return destino.toString();
      })()
    : url;
  const erroDoSelecionado = erroEnvio && (!alunoSelecionadoId || !idParaReenviar || idParaReenviar === alunoSelecionadoId) ? erroEnvio : null;
  const idParaMostrarErro = alunoSelecionadoId ?? idParaReenviar ?? undefined;
  const nomeDoErro = idParaMostrarErro ? TURMA_ROSTER.find((aluno) => aluno.id === idParaMostrarErro)?.nome : undefined;
  const enviadosPorAluno = new Map(envios.map((envio) => [envio.aluno.id, envio]));
  // provas simuladas já contam como anexadas (não aparecem como "aguardando foto")
  const simulados = demos.filter((d) => !enviadosPorAluno.has(d.id));
  const recebidas = envios.length + simulados.length;
  const rosterSemEnvio = TURMA_ROSTER.filter((a) => !enviadosPorAluno.has(a.id) && !simulados.some((d) => d.id === a.id));
  const cards = [
    ...envios.map((envio) => ({ kind: "envio" as const, envio })),
    ...simulados.map((aluno) => ({ kind: "simulado" as const, aluno })),
    ...rosterSemEnvio.map((aluno) => ({ kind: "roster" as const, aluno })),
  ];

  return (
    <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-8 px-4 py-6 pb-28 md:px-10 md:py-8 lg:grid-cols-[360px_1fr]">
      {/* passo a passo */}
      <div className="card flex h-fit flex-col p-6 md:p-7 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-hidden">
        <div className="min-h-0 lg:overflow-y-auto lg:pr-1">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Como funciona</p>
        <h2 className="mt-1 font-display text-[24px] font-medium leading-tight tracking-tight">Da foto à correção em 4 passos</h2>

        <ol className="mt-6 flex flex-col">
          <Passo n={1} titulo="Crie a avaliação" texto="Escolha a turma e dê um nome à prova.">
            <NovaAvaliacaoButton variant="soft" className="mt-2" />
          </Passo>

          <Passo n={2} titulo="Fotografe as provas" texto="Envie uma foto por prova. O envio prepara a prova; a correção fica disponível para iniciar na próxima tela.">
            {/* celular: abre a câmera direto */}
            {alunoSelecionadoId ? (
              <button
                type="button"
                onClick={() => inputCameraRef.current?.click()}
                className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lift md:hidden"
              >
                <Camera size={16} /> Abrir câmera
              </button>
            ) : (
              <Link
                href={`/capturar/${PROVA.id}`}
                className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lift md:hidden"
              >
                <Camera size={16} /> Abrir câmera
              </Link>
            )}
            <button
              onClick={() => inputFotoRef.current?.click()}
              className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-ink-faint hover:text-ink-soft md:hidden"
            >
              ou escolher fotos
            </button>
            {/* computador: QR para continuar no celular */}
            <div className="mt-3 hidden items-center gap-4 rounded-2xl bg-paper-deep p-3 md:flex">
              <div className="shrink-0 rounded-2xl bg-white p-2 shadow-card">
                {capturaUrl ? <QRCodeSVG value={capturaUrl} size={92} fgColor="#1b2340" level="M" /> : <div className="h-[92px] w-[92px]" />}
              </div>
              <p className="text-xs leading-relaxed text-ink-soft">
                Aponte a câmera do celular para o código. As fotos aparecem aqui ao lado.
              </p>
            </div>
            <button
              onClick={() => inputFotoRef.current?.click()}
              className="mt-2 hidden items-center gap-1.5 text-[11px] text-ink-faint hover:text-ink-soft md:inline-flex"
            >
              enviar fotos das provas
            </button>
            <input type="file" accept="image/*" capture="environment" className="hidden" ref={inputCameraRef} onChange={(e) => selecionarFoto(e, alunoSelecionadoId)} />
            <input type="file" accept="image/*" multiple={!alunoSelecionadoId} className="hidden" ref={inputFotoRef} onChange={(e) => selecionarFoto(e, alunoSelecionadoId)} />
            {naFila > 0 && <p className="mt-2 text-xs text-ink-faint">+{naFila} {naFila === 1 ? "foto" : "fotos"} na fila</p>}
            {erroDoSelecionado && <p className="mt-2 text-xs text-pen">{nomeDoErro ? `Envio de ${nomeDoErro}: ` : "Envio: "}{erroDoSelecionado}</p>}
            {podeReenviar && (!alunoSelecionadoId || !idParaReenviar || idParaReenviar === alunoSelecionadoId) && (
              <button onClick={() => tentarDeNovo(idParaReenviar ?? alunoSelecionadoId ?? undefined)} className="mt-1 min-h-11 text-xs font-semibold text-ink underline">
                Tentar de novo{nomeDoErro ? ` · ${nomeDoErro}` : ""}
              </button>
            )}
          </Passo>

          <Passo n={3} titulo="Confirme o aluno" texto="Lemos o nome no cabeçalho. Aluno novo entra na turma na hora; você só confirma se houver dúvida." />

        </ol>
        </div>
        <div className="mt-4 shrink-0 border-t border-line pt-4">
          <p className="mb-2 text-sm leading-relaxed text-ink-soft">Na próxima tela, você escolhe quando começar a correção.</p>
          <Link href={correcaoHref} className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white shadow-lift hover:bg-ink-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
            Ir para correção
          </Link>
        </div>
      </div>

      {/* grade de provas */}
      <div>
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Provas da turma {PROVA.turma}</p>
          <h2 className="font-display text-[26px] font-medium tracking-tight md:text-[30px]">
            <motion.span key={recebidas} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="inline-block tabular-nums">
              {recebidas}
            </motion.span>{" "}
            provas anexadas
          </h2>
          {previas.some((p) => p.estado !== "erro") && (
            <p className="mt-1 text-sm text-ink-soft">
              {previas.filter((p) => p.estado !== "erro").length} sendo corrigidas pela IA.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 xl:grid-cols-4">
          {previas.map((previa) => (
            <motion.div
              key={previa.id}
              layout
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={softSpring}
              className="card relative p-3"
            >
              <div className="relative">
                <img src={previa.foto} alt="Foto da prova enviada" className={cx("aspect-[3/4] w-full rounded-[6px] border border-line object-cover shadow-card", previa.estado !== "erro" && "opacity-80")} />
                {previa.estado === "enviando" && (
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 h-10 bg-gradient-to-b from-transparent via-brand/25 to-transparent"
                    animate={{ top: ["0%", "88%", "0%"] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
              </div>
              <div className="mt-3 flex items-center gap-2.5">
                <span className={cx("grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full", previa.estado === "erro" ? "bg-pen/10 text-pen" : "bg-paper-deep text-ink-soft")}>
                  {previa.estado === "erro" ? <AlertCircle size={16} /> : previa.estado === "enviando" ? <Loader2 size={16} className="animate-spin" /> : <Camera size={15} />}
                </span>
                <div className="min-w-0 leading-tight" role="status">
                  <p className="truncate text-sm font-semibold">
                    {previa.estado === "erro" ? "Envio falhou" : previa.estado === "enviando" ? "Corrigindo com IA…" : "Na fila"}
                  </p>
                  <p className="text-[11px] text-ink-faint">
                    {previa.estado === "erro" ? "Veja o aviso ao lado" : previa.estado === "enviando" ? "Leva cerca de 1 minuto" : "Começa quando a anterior terminar"}
                  </p>
                </div>
              </div>
              {previa.estado === "erro" && previa.erro && (
                <p className="mt-2 rounded-xl bg-amber-soft px-3 py-2 text-xs leading-relaxed text-ink-soft">{previa.erro}</p>
              )}
            </motion.div>
          ))}
          {cards.map((card, i) => {
            const enviado = card.kind === "envio" ? card.envio : null;
            const a = card.kind === "envio" ? card.envio.aluno : card.aluno;
            /** ficha da prova (real ou simulada) para desenhar a miniatura */
            const ficha = card.kind === "envio" ? card.envio.aluno : card.kind === "simulado" ? card.aluno : null;
            const envioId = enviado?.id;
            const statusId = envioId && status[envioId] ? envioId : a.id;
            const s = envioId ? status[statusId] ?? "recebida" : card.kind === "simulado" ? status[a.id] ?? "pronta" : "aguardando";
            const semProva = card.kind === "roster";
            const naoRealizada = semProva && turmaIniciada;
            const isLive = chegou === envioId || chegou === a.id;
            return (
              <motion.div
                key={envioId ?? a.id}
                initial={{ opacity: 0, y: 20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ ...softSpring, delay: 0.05 + i * 0.03 }}
                className={cx("card relative p-3", naoRealizada && "opacity-70")}
              >
                <Link href={enviado ? `/avaliacao/${PROVA.id}/correcao?aluno=${encodeURIComponent(enviado.id)}` : `/avaliacao/${PROVA.id}/correcao?aluno=${encodeURIComponent(a.id)}`} className="relative block">
                  <AnimatePresence mode="popLayout">
                    {semProva ? (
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
                        {enviado?.foto ? (
                          <img src={enviado.foto} alt={`Foto da prova de ${a.nome}`} className="aspect-[3/4] w-full rounded-[6px] border border-line object-cover shadow-card" />
                        ) : ficha ? (
                          <ExamThumb st={ficha} corrigida={s === "pronta"} />
                        ) : null}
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
                      {naoRealizada ? "Não realizada" : enviado?.correcao.pendente ? "Aguardando correção" : statusMeta(s).label}
                    </p>
                  </div>
                </div>
                {enviado?.correcao.pendente && (
                  <p role="status" className="mt-2 rounded-xl bg-amber-soft px-3 py-2 text-xs leading-relaxed text-ink-soft">
                    A correção automática não ficou disponível agora. A foto foi salva na fila.
                  </p>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* toast: a prova ao vivo chegou */}
      <AnimatePresence>
        {liveEnvio && !turmaIniciada && (
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={spring}
            className="fixed inset-x-4 bottom-24 z-50 flex items-center gap-4 rounded-[20px] border border-line bg-surface p-4 shadow-lift md:inset-x-auto md:right-8 md:w-[360px]"
          >
            <StatusRing status={status[liveEnvio.id] ?? status[liveEnvio.aluno.id]} size={46}>
              <Avatar st={liveEnvio.aluno} size={36} />
            </StatusRing>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Prova de {liveEnvio.aluno.nome} chegou</p>
              <p className="text-xs text-ink-faint">
                {liveEnvio.correcao.pendente
                  ? "A correção automática está aguardando; a foto foi salva."
                  : "Envio preparado para iniciar a correção na próxima tela"}
              </p>
            </div>
            <Link
              href={`/avaliacao/${PROVA.id}/correcao?aluno=${encodeURIComponent(liveEnvio.aluno.id)}`}
              className="flex min-h-11 items-center gap-1 rounded-full bg-ink px-3 py-2 text-sm font-semibold text-white"
            >
              Ir para correção <ArrowRight size={15} />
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
