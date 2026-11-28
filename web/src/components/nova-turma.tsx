"use client";

/* Nova turma: só o nome. Os alunos entram conforme as provas chegam. */

import { useState } from "react";
import { Camera, Check, UsersRound } from "lucide-react";
import { useConta } from "@/lib/conta";
import { Modal } from "./modal";
import { Button } from "./ui";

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
  const { adicionarTurma } = useConta();
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  const fechar = () => {
    onClose();
    setTimeout(() => {
      setNome("");
      setErro(null);
    }, 250);
  };

  const criar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return setErro("Dê um nome para a turma");
    if (!adicionarTurma(nome)) return setErro("Você já tem uma turma com esse nome");
    fechar();
  };

  return (
    <Modal open={open} onClose={fechar} width={460}>
      <form onSubmit={criar}>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Nova turma</p>
        <h2 className="mt-1 font-display text-[26px] font-medium tracking-tight">Como a turma se chama?</h2>

        <input
          autoFocus
          value={nome}
          onChange={(e) => {
            setNome(e.target.value);
            setErro(null);
          }}
          placeholder="Ex.: 3º A"
          aria-label="Nome da turma"
          aria-invalid={!!erro}
          className="mt-5 h-12 w-full rounded-xl border border-line bg-paper px-4 text-[15px] outline-none placeholder:text-ink-faint focus:border-brand focus:ring-4 focus:ring-brand-soft"
        />
        {erro && <p className="mt-1.5 text-xs font-medium text-pen">{erro}</p>}

        <div className="mt-5 flex gap-3 rounded-2xl bg-paper-deep/70 p-4 text-sm leading-relaxed text-ink-soft">
          <Camera size={18} className="mt-0.5 shrink-0 text-ink" />
          <p>Não precisa cadastrar alunos. Eles entram na turma quando você fotografar as provas.</p>
        </div>

        <Button type="submit" variant="primary" className="mt-6 w-full justify-center py-3">
          <Check size={17} /> Criar turma
        </Button>
      </form>
    </Modal>
  );
}
