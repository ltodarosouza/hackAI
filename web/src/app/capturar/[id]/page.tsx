"use client";

/* Tela do celular: o professor fotografa a prova.
   Hoje só simula o envio (BroadcastChannel funciona entre abas do mesmo navegador).
   Com backend: POST da foto → servidor → SSE para o desktop. */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Image as ImageIcon, Zap } from "lucide-react";
import { CAPTURE_CHANNEL } from "@/lib/demo-store";
import { LIVE_STUDENT_ID, PROVA, STUDENT } from "@/lib/data";

type Fase = "mirando" | "processando" | "enviada";

export default function Capturar() {
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [cam, setCam] = useState(false);
  const [fase, setFase] = useState<Fase>("mirando");
  const [foto, setFoto] = useState<string | null>(null);
  const aluno = STUDENT[LIVE_STUDENT_ID];

  useEffect(() => {
    let stream: MediaStream | undefined;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          setCam(true);
        }
      })
      .catch(() => setCam(false));
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, []);

  const enviar = (url: string | null) => {
    setFoto(url);
    setFase("processando");
    setTimeout(() => {
      setFase("enviada");
      try {
        const ch = new BroadcastChannel(CAPTURE_CHANNEL);
        ch.postMessage({ aluno: LIVE_STUDENT_ID });
        ch.close();
      } catch {}
    }, 1600);
  };

  const disparar = () => {
    if (cam && video.current) {
      const v = video.current;
      const c = document.createElement("canvas");
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext("2d")?.drawImage(v, 0, 0);
      enviar(c.toDataURL("image/jpeg", 0.8));
    } else {
      file.current?.click();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0f1220] text-white">
      {/* topo */}
      <div className="relative z-10 flex items-center justify-between px-5 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/50">Raiz · Captura</p>
          <p className="text-sm font-semibold">
            {PROVA.titulo.split(" — ")[0]} · {PROVA.turma}
          </p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs">
          <Zap size={13} /> Auto
        </span>
      </div>

      {/* visor */}
      <div className="relative mx-4 flex-1 overflow-hidden rounded-[28px] bg-gradient-to-b from-[#1c2136] to-[#11141f]">
        <video ref={video} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {foto && <img src={foto} alt="" className="absolute inset-0 h-full w-full object-cover" />}

        {/* guia da folha */}
        <motion.div
          className="absolute inset-x-[9%] inset-y-[8%] rounded-[10px]"
          animate={{
            boxShadow:
              fase === "mirando"
                ? "0 0 0 2000px rgba(15,18,32,.45), inset 0 0 0 2px rgba(255,255,255,.55)"
                : "0 0 0 2000px rgba(15,18,32,.6), inset 0 0 0 3px #4f9474",
          }}
        >
          {["left-0 top-0", "right-0 top-0", "left-0 bottom-0", "right-0 bottom-0"].map((p, i) => (
            <motion.span
              key={p}
              className={`absolute ${p} m-2 h-5 w-5 rounded-[3px] border-2`}
              animate={{
                borderColor: fase === "mirando" ? "rgba(255,255,255,.8)" : "#4f9474",
                backgroundColor: fase === "mirando" ? "rgba(255,255,255,0)" : "#4f9474",
                scale: fase === "processando" ? [1, 1.3, 1] : 1,
              }}
              transition={{ delay: i * 0.12 }}
            />
          ))}
          {fase === "processando" && (
            <motion.div
              className="absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-white/25 to-transparent"
              animate={{ top: ["0%", "90%", "0%"] }}
              transition={{ duration: 1.4, repeat: Infinity }}
            />
          )}
        </motion.div>

        <AnimatePresence>
          {fase === "mirando" && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-x-0 top-[calc(8%-36px)] text-center text-xs text-white/75"
            >
              Encaixe os 4 cantos pretos da prova
            </motion.p>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {fase === "enviada" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="absolute inset-x-6 bottom-6 flex items-center gap-3 rounded-2xl bg-white p-4 text-ink"
            >
              <span className="grid h-10 w-10 place-items-center rounded-full bg-sage text-white">
                <Check size={20} />
              </span>
              <div className="flex-1">
                <p className="text-sm font-semibold">Enviada · {aluno.nome}</p>
                <p className="text-xs text-ink-faint">Identificada pelo QR · 16/16 da turma</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* controles */}
      <div className="flex items-center justify-between px-10 pb-[max(env(safe-area-inset-bottom),24px)] pt-6">
        <button onClick={() => file.current?.click()} className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10">
          <ImageIcon size={20} />
        </button>
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => (fase === "enviada" ? (setFase("mirando"), setFoto(null)) : disparar())}
          className="grid h-[76px] w-[76px] place-items-center rounded-full border-4 border-white/90"
        >
          <span className={`h-[60px] w-[60px] rounded-full ${fase === "enviada" ? "bg-sage" : "bg-white"}`} />
        </motion.button>
        <span className="w-12 text-center text-xs text-white/60">16/16</span>
      </div>

      <input
        ref={file}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) enviar(URL.createObjectURL(f));
        }}
      />
    </div>
  );
}
