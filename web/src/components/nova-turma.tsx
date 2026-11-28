"use client";

/* Cadastro de turma pela foto da lista de chamada.
   Hoje a leitura é simulada (CHAMADA_EXEMPLO); com backend: POST da foto →
   OCR → lista de { número, nome } para o professor revisar. */

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Camera, Check, Loader2, ScanLine, UsersRound } from "lucide-react";
import { CHAMADA_EXEMPLO } from "@/lib/data";
import { Modal } from "./modal";
import { Button } from "./ui";

type Etapa = "foto" | "lendo" | "revisar" | "criada";

export function NovaTurmaButton({ variant = "ghost", className }: { variant?: "primary" | "soft" | "ghost"; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)} className={className}>
        <UsersRound size={16} /> Nova turma
      </Button>
      <NovaTurmaModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function NovaTurmaModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [etapa, setEtapa] = useState<Etapa>("foto");
  const [foto, setFoto] = useState<string | null>(null);
  const [nome, setNome] = useState("3º A");
  const [alunos, setAlunos] = useState<string[]>([]);

  const fechar = () => {
    onClose();
    setTimeout(() => {
      setEtapa("foto");
      setFoto(null);
      setAlunos([]);
    }, 250);
  };

  const ler = (url: string | null) => {
    setFoto(url);
    setEtapa("lendo");
    setTimeout(() => {
      setAlunos(CHAMADA_EXEMPLO);
      setEtapa("revisar");
    }, 1800);
  };

  return (
    <Modal open={open} onClose={fechar} width={560}>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Nova turma</p>

      {(etapa === "foto" || etapa === "lendo") && (
        <>
          <h2 className="mt-1 font-display text-[26px] font-medium tracking-tight">Fotografe a lista de chamada</h2>
          <p className="mt-1.5 text-sm text-ink-soft">
            Lemos o número e o nome de cada aluno e montamos a turma para você. Nada de digitar um por um.
          </p>

          <button
            disabled={etapa === "lendo"}
            onClick={() => file.current?.click()}
            className="relative mt-6 grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-[20px] border-2 border-dashed border-line-strong bg-paper hover:border-ink-faint"
          >
            {foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={foto} alt="Lista de chamada" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <ListaFake />
            )}
            {etapa === "lendo" && (
              <>
                <motion.div
                  className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-brand/20 to-transparent"
                  animate={{ top: ["-15%", "100%"] }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
                />
                <span className="absolute left-1/2 top-4 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white shadow-lift">
                  <Loader2 size={14} className="animate-spin" /> Lendo nomes e números…
                </span>
              </>
            )}
            {etapa === "foto" && (
              <span className="absolute bottom-4 flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-semibold shadow-card">
                <Camera size={16} /> Tirar foto ou escolher arquivo
              </span>
            )}
          </button>

          {etapa === "foto" && (
            <button onClick={() => ler(null)} className="mt-3 w-full text-center text-xs text-ink-faint hover:text-ink-soft">
              usar lista de exemplo
            </button>
          )}

          <input
            ref={file}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) ler(URL.createObjectURL(f));
            }}
          />
        </>
      )}

      {etapa === "revisar" && (
        <>
          <h2 className="mt-1 font-display text-[26px] font-medium tracking-tight">
            {alunos.length} alunos encontrados
          </h2>
          <p className="mt-1.5 text-sm text-ink-soft">Confira os nomes. Toque para corrigir algum que saiu errado.</p>

          <label className="mt-5 block text-sm font-medium">
            Nome da turma
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-sm outline-none focus:border-brand"
            />
          </label>

          <div className="scroll-thin mt-4 max-h-[300px] overflow-y-auto rounded-2xl border border-line">
            {alunos.map((a, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03 }}
                className="flex items-center gap-3 border-b border-line px-4 py-1.5 last:border-0"
              >
                <span className="w-6 text-right font-mono text-xs text-ink-faint">{String(i + 1).padStart(2, "0")}</span>
                <input
                  value={a}
                  onChange={(e) => setAlunos((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
                  className="flex-1 rounded-xl bg-transparent px-2 py-1 text-sm outline-none focus:bg-paper"
                />
              </motion.div>
            ))}
          </div>

          <Button variant="primary" onClick={() => setEtapa("criada")} className="mt-6 w-full justify-center py-3">
            <Check size={17} /> Criar turma {nome}
          </Button>
        </>
      )}

      <AnimatePresence>
        {etapa === "criada" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="py-6 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-sage text-white">
              <Check size={26} />
            </span>
            <h2 className="mt-4 font-display text-[26px] font-medium tracking-tight">Turma {nome} criada</h2>
            <p className="mt-1 text-sm text-ink-soft">{alunos.length} alunos, com os números da chamada. Já dá para criar uma avaliação.</p>
            <Button variant="soft" onClick={fechar} className="mx-auto mt-6">
              Pronto
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}

/** ilustração de uma lista de chamada enquanto não há foto */
function ListaFake() {
  return (
    <div className="ruled w-[62%] rotate-[-2deg] rounded-[6px] p-4 text-left" style={{ boxShadow: "var(--shadow-paper)" }}>
      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-soft">
        <ScanLine size={12} /> Lista de chamada
      </p>
      {CHAMADA_EXEMPLO.slice(0, 7).map((n, i) => (
        <p key={n} className="font-hand text-[15px] leading-[20px] text-[#2f3554]">
          {i + 1}. {n}
        </p>
      ))}
    </div>
  );
}
