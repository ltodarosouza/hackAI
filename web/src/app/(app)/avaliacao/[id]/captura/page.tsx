"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, Camera, Smartphone, Sparkles } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { PROVA, STUDENT, STUDENTS } from "@/lib/data";
import { ExamThumb } from "@/components/exam-paper";
import { Avatar, Button, StatusRing, softSpring, spring, statusMeta } from "@/components/ui";

export default function Captura() {
  const { status, chegou, corrigirTurma, receber, turmaIniciada } = useDemo();
  const router = useRouter();
  const [url, setUrl] = useState("");

  useEffect(() => {
    // para o celular alcançar o desktop, defina NEXT_PUBLIC_CAPTURE_ORIGIN=http://<ip-da-máquina>:3000
    const origin = process.env.NEXT_PUBLIC_CAPTURE_ORIGIN || window.location.origin;
    setUrl(`${origin}/capturar/${PROVA.id}`);
  }, []);

  const recebidas = STUDENTS.filter((s) => status[s.id] !== "aguardando").length;
  const live = chegou ? STUDENT[chegou] : null;
  const liveReady = live && status[live.id] === "pronta";

  return (
    <div className="mx-auto grid max-w-[1320px] grid-cols-[360px_1fr] gap-8 px-10 py-8 pb-28">
      {/* QR / celular */}
      <div className="flex flex-col gap-4">
        <div className="card sticky top-[150px] overflow-hidden p-7">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
            <Smartphone size={13} /> Captura pelo celular
          </span>
          <h2 className="mt-4 font-display text-[26px] font-medium leading-tight tracking-tight">
            Aponte a câmera para o código
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
            Fotografe cada prova. Ela é endireitada, identificada pelo QR do cabeçalho e aparece aqui na hora.
          </p>

          <div className="relative mx-auto mt-6 grid aspect-square w-full place-items-center rounded-[20px] bg-paper-deep">
            {/* cantos de mira animados */}
            {["left-3 top-3 border-l-[3px] border-t-[3px] rounded-tl-xl", "right-3 top-3 border-r-[3px] border-t-[3px] rounded-tr-xl", "left-3 bottom-3 border-l-[3px] border-b-[3px] rounded-bl-xl", "right-3 bottom-3 border-r-[3px] border-b-[3px] rounded-br-xl"].map((c, i) => (
              <motion.span
                key={i}
                className={`absolute h-7 w-7 border-ink ${c}`}
                animate={{ scale: [1, 0.9, 1] }}
                transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.05 }}
              />
            ))}
            <div className="rounded-2xl bg-white p-4 shadow-card">
              {url ? <QRCodeSVG value={url} size={190} fgColor="#1b2340" level="M" /> : <div className="h-[190px] w-[190px]" />}
            </div>
            <motion.span
              className="pointer-events-none absolute inset-x-8 h-[2px] rounded-full bg-pen/60 shadow-[0_0_12px_#d9412f]"
              animate={{ top: ["18%", "82%", "18%"] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            />
          </div>
          <p className="mt-3 truncate text-center font-mono text-[11px] text-ink-faint">{url}</p>

          <button
            onClick={() => receber()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-dashed border-line-strong py-2 text-xs text-ink-faint hover:border-ink-faint hover:text-ink-soft"
          >
            <Camera size={13} /> simular foto do celular <kbd className="rounded bg-paper-deep px-1 font-mono">N</kbd>
          </button>
        </div>
      </div>

      {/* grade de provas */}
      <div>
        <div className="mb-5 flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Provas da turma</p>
            <h2 className="font-display text-[30px] font-medium tracking-tight">
              <motion.span key={recebidas} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="inline-block tabular-nums">
                {recebidas}
              </motion.span>{" "}
              de {STUDENTS.length} recebidas
            </h2>
          </div>
          <Button
            disabled={turmaIniciada}
            onClick={() => {
              corrigirTurma();
              router.push(`/avaliacao/${PROVA.id}/mapa`);
            }}
            className="disabled:opacity-50"
          >
            <Sparkles size={16} /> {turmaIniciada ? "Corrigindo turma…" : "Corrigir turma"}
          </Button>
        </div>

        <div className="grid grid-cols-4 gap-4">
          {STUDENTS.map((st, i) => {
            const s = status[st.id];
            const isLive = chegou === st.id;
            return (
              <motion.div
                key={st.id}
                initial={{ opacity: 0, y: 20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ ...softSpring, delay: 0.05 + i * 0.035 }}
                className="card relative p-3"
              >
                <div className="relative">
                  <AnimatePresence mode="popLayout">
                    {s === "aguardando" ? (
                      <motion.div
                        key="vazio"
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="grid aspect-[3/4] w-full place-items-center rounded-[6px] border-2 border-dashed border-line-strong bg-paper"
                      >
                        <div className="flex flex-col items-center gap-2 text-ink-faint">
                          <motion.span animate={{ scale: [1, 1.12, 1] }} transition={{ duration: 1.6, repeat: Infinity }}>
                            <Camera size={22} />
                          </motion.span>
                          <span className="text-xs">aguardando foto</span>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="foto"
                        initial={isLive ? { x: -520, y: -60, rotate: -14, scale: 1.5, opacity: 0 } : false}
                        animate={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 120, damping: 16 }}
                      >
                        <ExamThumb st={st} corrigida={s === "pronta"} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {isLive && s !== "aguardando" && (
                    <motion.span
                      initial={{ opacity: 0.9, scale: 1 }}
                      animate={{ opacity: 0, scale: 1.25 }}
                      transition={{ delay: 0.6, duration: 0.9 }}
                      className="pointer-events-none absolute inset-0 rounded-[8px] ring-4 ring-brand"
                    />
                  )}
                </div>
                <div className="mt-3 flex items-center gap-2.5">
                  <StatusRing status={s} size={30}>
                    <Avatar st={st} size={22} />
                  </StatusRing>
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-sm font-semibold">{st.nome}</p>
                    <p className="text-[11px] text-ink-faint">{statusMeta(s).label}</p>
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
            className="fixed bottom-24 right-8 z-50 flex w-[360px] items-center gap-4 rounded-[20px] border border-line bg-surface p-4 shadow-lift"
          >
            <StatusRing status={status[live.id]} size={46}>
              <Avatar st={live} size={36} />
            </StatusRing>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Prova de {live.nome} chegou</p>
              <p className="text-xs text-ink-faint">
                {liveReady ? "Diagnóstico pronto" : `${statusMeta(status[live.id]).label}…`}
              </p>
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
