"use client";

/* Tela do celular: o professor fotografa cada página da prova e envia tudo de uma vez.
   O backend responde logo e o agente segue corrigindo; o computador mostra ao vivo.
   O aviso ao desktop usa BroadcastChannel, que funciona no mesmo navegador. */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Image as ImageIcon, Send, X, Zap } from "lucide-react";
import { AVALIACAO_DEMO, CAPTURE_CHANNEL, novoEnvioId, type MensagemCaptura } from "@/lib/demo-store";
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
  /** páginas fotografadas desta prova, ainda não enviadas */
  const [paginas, setPaginas] = useState<{ blob: Blob; url: string }[]>([]);
  const [flash, setFlash] = useState(0);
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

  const guardarPagina = (blob: Blob) => {
    setPaginas((p) => [...p, { blob, url: URL.createObjectURL(blob) }]);
    setFlash((f) => f + 1);
  };
  const tirarPagina = (i: number) =>
    setPaginas((p) => {
      URL.revokeObjectURL(p[i].url);
      return p.filter((_, j) => j !== i);
    });
  const recomecar = () => {
    paginas.forEach((p) => URL.revokeObjectURL(p.url));
    setPaginas([]);
    setFoto(null);
    setFase("mirando");
  };

  const enviar = async () => {
    if (enviandoRef.current || fase === "processando" || !paginas.length) return;
    enviandoRef.current = true;
    const envioId = novoEnvioId();
    setFoto(paginas[0].url);
    setFase("processando");
    setErro("");
    postar({ tipo: "enviando", aluno: slot, envioId });
    try {
      // com o vínculo do QR a prova entra na mesma avaliação que o desktop está olhando
      const vinculo = qr.vinculo ?? (await garantirVinculo(AVALIACAO_DEMO));
      const correcao = await enviarProva(paginas.map((p) => p.blob), { vinculo, aluno: qr.aluno ? aluno.nome : undefined });
      postar({ tipo: "pronta", aluno: slot, envioId, correcao });
      setFase("enviada");
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : "Não foi possível enviar a prova.";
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
      c.toBlob((b) => b && guardarPagina(b), "image/jpeg", 0.85);
    } else {
      file.current?.click();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0f1220] text-white">
      {/* topo */}
      <div className="relative z-10 flex items-center justify-between px-5 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/50">Fatto · Captura</p>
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
        {/* clarão a cada página fotografada */}
        <AnimatePresence>
          {flash > 0 && (
            <motion.div key={flash} className="pointer-events-none absolute inset-0 bg-white" initial={{ opacity: 0.7 }} animate={{ opacity: 0 }} transition={{ duration: 0.35 }} />
          )}
        </AnimatePresence>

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
              {paginas.length ? `Página ${paginas.length + 1}: encaixe os 4 cantos da folha` : "Encaixe os 4 cantos pretos da prova"}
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
                    <p className="text-sm font-semibold">Não deu para enviar</p>
                    <p className="text-xs text-ink-faint">{erro}</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold">Enviada{qr.aluno ? ` · ${aluno.nome}` : ""}{paginas.length > 1 ? ` · ${paginas.length} páginas` : ""}</p>
                    <p className="text-xs text-ink-faint">O agente já está corrigindo. Pode levar uns 5 minutos; acompanhe no computador.</p>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* páginas desta prova */}
      {paginas.length > 0 && fase !== "enviada" && (
        <div className="scroll-thin flex gap-2 overflow-x-auto px-5 pt-4">
          {paginas.map((p, i) => (
            <motion.div key={p.url} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="relative shrink-0">
              <img src={p.url} alt={`Página ${i + 1}`} className="h-16 w-12 rounded-md border border-white/20 object-cover" />
              <span className="absolute bottom-0.5 left-0.5 rounded bg-black/60 px-1 text-[10px] font-semibold">{i + 1}</span>
              {fase !== "processando" && (
                <button type="button" onClick={() => tirarPagina(i)} aria-label={`Tirar página ${i + 1}`} className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white text-ink shadow">
                  <X size={13} />
                </button>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* controles */}
      <div className="flex items-center justify-between px-8 pb-[max(env(safe-area-inset-bottom),24px)] pt-5">
        <button disabled={fase === "processando"} onClick={() => file.current?.click()} aria-label="Escolher fotos" className={`grid h-12 w-12 place-items-center rounded-2xl bg-white/10 ${fase === "processando" ? "opacity-50" : ""}`}>
          <ImageIcon size={20} />
        </button>
        <motion.button
          disabled={fase === "processando"}
          whileTap={{ scale: 0.9 }}
          onClick={() => (["enviada", "erro"].includes(fase) ? (fase === "erro" ? (setFase("mirando"), setFoto(null)) : recomecar()) : disparar())}
          aria-label={fase === "enviada" ? "Próxima prova" : "Fotografar página"}
          className={`grid h-[76px] w-[76px] place-items-center rounded-full border-4 border-white/90 ${fase === "processando" ? "opacity-50" : ""}`}
        >
          <span className={`h-[60px] w-[60px] rounded-full ${fase === "enviada" ? "bg-sage" : fase === "erro" ? "bg-pen" : "bg-white"}`} />
        </motion.button>
        {paginas.length > 0 && (fase === "mirando" || fase === "erro") ? (
          <button type="button" onClick={() => void enviar()} className="flex min-h-12 items-center gap-1.5 rounded-full bg-sage px-4 text-sm font-semibold text-white">
            <Send size={15} /> Enviar{paginas.length > 1 ? ` (${paginas.length})` : ""}
          </button>
        ) : (
          <span className="w-12 text-center text-xs text-white/60">{fase === "enviada" ? "próxima" : `${paginas.length} pág.`}</span>
        )}
      </div>

      <input
        ref={file}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const fotos = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
          e.target.value = "";
          if (fase === "enviada") recomecar();
          fotos.forEach(guardarPagina);
        }}
      />
    </div>
  );
}
