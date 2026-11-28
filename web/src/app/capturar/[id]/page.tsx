"use client";

/* Tela do celular: o professor fotografa a prova e envia ao backend.
   O aviso ao desktop usa BroadcastChannel, que funciona no mesmo navegador. */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Image as ImageIcon, X, Zap } from "lucide-react";
import { AVALIACAO_DEMO, CAPTURE_CHANNEL, alunoPeloNome, novoEnvioId, type MensagemCaptura } from "@/lib/demo-store";
import { LIVE_STUDENT_ID, PROVA, STUDENT, TURMA_ROSTER } from "@/lib/data";
import { enviarProva, garantirVinculo, type Vinculo } from "@/lib/api";

/** O QR do desktop traz a avaliação do backend (?av=&turma=) e, às vezes, o aluno (?aluno=). */
function lerQr(): { vinculo: Vinculo | null; aluno: string | null } {
  if (typeof window === "undefined") return { vinculo: null, aluno: null };
  const q = new URLSearchParams(window.location.search);
  const av = q.get("av");
  const turma = q.get("turma");
  const aluno = q.get("aluno");
  return {
    vinculo: av && turma ? { avaliacaoId: av, turmaId: turma } : null,
    aluno: aluno && TURMA_ROSTER.some((a) => a.id === aluno) ? aluno : null,
  };
}

type Fase = "mirando" | "processando" | "enviada" | "erro";

export default function Capturar() {
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const enviandoRef = useRef(false);
  const [cam, setCam] = useState(false);
  const [fase, setFase] = useState<Fase>("mirando");
  const [foto, setFoto] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [nomeLido, setNomeLido] = useState<string | null>(null);
  const [pendente, setPendente] = useState(false);
  const [qr, setQr] = useState<ReturnType<typeof lerQr>>({ vinculo: null, aluno: null });
  useEffect(() => setQr(lerQr()), []);
  const slot = qr.aluno ?? LIVE_STUDENT_ID;
  const aluno = STUDENT[slot] ?? TURMA_ROSTER.find((a) => a.id === slot)!;

  const postar = (m: MensagemCaptura) => {
    try {
      if (typeof BroadcastChannel === "undefined") return;
      const ch = new BroadcastChannel(CAPTURE_CHANNEL);
      ch.postMessage(m);
      ch.close();
    } catch {}
  };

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

  const enviar = async (blob: Blob) => {
    if (enviandoRef.current || fase === "processando") return;
    enviandoRef.current = true;
    const envioId = novoEnvioId();
    setFoto(URL.createObjectURL(blob));
    setFase("processando");
    setErro("");
    postar({ tipo: "enviando", aluno: slot, envioId });
    try {
      // com o vínculo do QR a prova entra na mesma avaliação que o desktop está olhando
      const vinculo = qr.vinculo ?? (await garantirVinculo(AVALIACAO_DEMO));
      const correcao = await enviarProva(blob, { vinculo, aluno: qr.aluno ? aluno.nome : undefined });
      postar({ tipo: "pronta", aluno: slot, envioId, correcao });
      const id = alunoPeloNome(correcao.leitura.aluno);
      setNomeLido((id && STUDENT[id]?.nome) || correcao.leitura.aluno?.trim() || null);
      setPendente(Boolean(correcao.pendente));
      setFase("enviada");
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Não foi possível corrigir a prova.";
      postar({ tipo: "erro", aluno: slot, envioId, erro: mensagem });
      setErro(mensagem);
      setFase("erro");
    } finally {
      enviandoRef.current = false;
    }
  };

  const disparar = () => {
    if (cam && video.current) {
      const v = video.current;
      const c = document.createElement("canvas");
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext("2d")?.drawImage(v, 0, 0);
      c.toBlob((b) => b && enviar(b), "image/jpeg", 0.85);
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
      <div className="relative mx-4 flex-1 overflow-hidden rounded-2xl bg-gradient-to-b from-[#1c2136] to-[#11141f]">
        <video ref={video} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {foto && <img src={foto} alt="" className="absolute inset-0 h-full w-full object-cover" />}

        {/* guia da folha */}
        <motion.div
          className="absolute inset-x-[9%] inset-y-[8%] rounded-[10px]"
          animate={{
            boxShadow:
              fase === "mirando"
                ? "0 0 0 2000px rgba(15,18,32,.45), inset 0 0 0 2px rgba(255,255,255,.55)"
                : "0 0 0 2000px rgba(15,18,32,.6), inset 0 0 0 3px #2f9e63",
          }}
        >
          {["left-0 top-0", "right-0 top-0", "left-0 bottom-0", "right-0 bottom-0"].map((p, i) => (
            <motion.span
              key={p}
              className={`absolute ${p} m-2 h-5 w-5 rounded-[3px] border-2`}
              animate={{
                borderColor: fase === "mirando" ? "rgba(255,255,255,.8)" : "#2f9e63",
                backgroundColor: fase === "mirando" ? "rgba(255,255,255,0)" : "#2f9e63",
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
          {(fase === "enviada" || fase === "erro") && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="absolute inset-x-6 bottom-6 flex items-center gap-3 rounded-2xl bg-white p-4 text-ink"
            >
              <span className={`grid h-10 w-10 place-items-center rounded-full ${fase === "erro" ? "bg-pen" : "bg-sage"} text-white`}>
                {fase === "erro" ? <X size={20} /> : <Check size={20} />}
              </span>
              <div className="flex-1">
                {fase === "erro" ? (
                  <>
                    <p className="text-sm font-semibold">Não deu para corrigir</p>
                    <p className="text-xs text-ink-faint">{erro}</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold">Enviada · {nomeLido ?? aluno.nome}</p>
                    <p className="text-xs text-ink-faint">{pendente ? "Foto salva, aguardando correção" : nomeLido ? "Nome lido no cabeçalho da prova" : "Sem nome legível no cabeçalho"}</p>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* controles */}
      <div className="flex items-center justify-between px-10 pb-[max(env(safe-area-inset-bottom),24px)] pt-6">
        <button disabled={fase === "processando"} onClick={() => file.current?.click()} className={`grid h-12 w-12 place-items-center rounded-2xl bg-white/10 ${fase === "processando" ? "opacity-50" : ""}`}>
          <ImageIcon size={20} />
        </button>
        <motion.button
          disabled={fase === "processando"}
          whileTap={{ scale: 0.9 }}
          onClick={() => (["enviada", "erro"].includes(fase) ? (setFase("mirando"), setFoto(null)) : disparar())}
          className={`grid h-[76px] w-[76px] place-items-center rounded-full border-4 border-white/90 ${fase === "processando" ? "opacity-50" : ""}`}
        >
          <span className={`h-[60px] w-[60px] rounded-full ${fase === "enviada" ? "bg-sage" : fase === "erro" ? "bg-pen" : "bg-white"}`} />
        </motion.button>
        <span className="w-12 text-center text-xs text-white/60">{TURMA_ROSTER.length}/{TURMA_ROSTER.length}</span>
      </div>

      <input
        ref={file}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) enviar(f);
        }}
      />
    </div>
  );
}
