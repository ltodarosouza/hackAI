"use client";

/* "Nova avaliação": no celular abre a câmera direto; no computador mostra
   o QR para o professor continuar a captura pelo celular. */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, Camera, Plus, Smartphone, Upload } from "lucide-react";
import { PROVA } from "@/lib/data";
import { alunosDaTurma, useConta } from "@/lib/conta";
import { guardarFotosPendentes } from "@/lib/api";
import { corDaTurma, rotaProvaDemo, rotaTurma } from "@/lib/rotas";
import { useCaptureUrl, useIsMobile } from "@/lib/use-mobile";
import { Modal } from "./modal";
import { Button, cx } from "./ui";

export function NovaAvaliacaoButton({
  variant = "soft",
  className,
  label = "Nova avaliação",
  abrirAoCarregar = false,
  turmaId,
}: {
  variant?: "primary" | "soft" | "ghost";
  className?: string;
  label?: string;
  /** abre o modal assim que a tela carrega (vindo do "Nova avaliação" do Início) */
  abrirAoCarregar?: boolean;
  /** turma já escolhida (ex.: dentro de /t/<turma>); se vier, o modal não mostra a grade de turmas */
  turmaId?: string;
}) {
  const [open, setOpen] = useState(abrirAoCarregar);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)} className={className}>
        <Plus size={16} /> {label}
      </Button>
      <NovaAvaliacaoModal open={open} onClose={() => setOpen(false)} turmaId={turmaId} />
    </>
  );
}

function NovaAvaliacaoModal({ open, onClose, turmaId }: { open: boolean; onClose: () => void; turmaId?: string }) {
  const mobile = useIsMobile();
  const router = useRouter();
  const url = useCaptureUrl(PROVA.id);
  const [etapa, setEtapa] = useState<"dados" | "qr">("dados");
  const [titulo, setTitulo] = useState(PROVA.titulo);
  const turmas = useConta().conta?.turmas ?? [];
  const [escolhida, setTurma] = useState<string | null>(null);
  const turma = turmaId ?? escolhida ?? turmas[0]?.id;
  const nomeTurma = turmas.find((t) => t.id === turma)?.nome ?? turma;

  const enviarDoComputador = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fotos = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    if (!fotos.length) return;
    guardarFotosPendentes(fotos);
    fechar();
    router.push(rotaProvaDemo("captura"));
  };

  const fechar = () => {
    onClose();
    setTimeout(() => setEtapa("dados"), 250);
  };

  const continuar = () => {
    // sem turma fixa (veio do Início ou da Captura): leva para as provas da turma escolhida,
    // onde o professor vê os alunos e envia a prova de cada um
    if (!turmaId) {
      if (!turma) return;
      fechar();
      router.push(rotaTurma(turma));
      return;
    }
    if (mobile) {
      fechar();
      router.push(`/capturar/${PROVA.id}`);
    } else setEtapa("qr");
  };

  return (
    <Modal open={open} onClose={fechar}>
      {etapa === "dados" ? (
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Enviar provas dos alunos</p>
          <h2 className="mt-1 font-display text-[26px] font-medium tracking-tight">
            {turmaId ? `Provas da ${nomeTurma}` : "De qual turma são as provas?"}
          </h2>
          <p className="mt-1.5 text-sm text-ink-soft">
            {turmaId
              ? "Você vai fotografar a prova que cada aluno fez. Uma foto por aluno; a gente reconhece o nome na folha."
              : "Escolha a turma. Lá você vê os alunos e envia a prova de cada um."}
          </p>

          {turmaId && (
            <label className="mt-6 block text-sm font-medium">
              Qual prova os alunos fizeram?
              <input
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-line bg-paper px-3.5 py-2.5 text-sm outline-none focus:border-brand"
              />
            </label>
          )}

          <p className="mt-5 text-sm font-medium">Turma</p>
          {turmaId ? (
            <div className="mt-1.5 flex items-center gap-2 rounded-2xl border border-line bg-paper px-3.5 py-2.5">
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: corDaTurma(turmaId) }} />
              <span className="font-display text-lg font-medium leading-none">{nomeTurma}</span>
            </div>
          ) : (
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {turmas.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTurma(t.id)}
                  className={cx(
                    "rounded-2xl border px-3 py-2.5 text-left transition-colors",
                    turma === t.id ? "border-ink bg-ink text-white" : "border-line bg-paper hover:border-line-strong",
                  )}
                >
                  <span className="flex items-center gap-2 font-display text-lg font-medium leading-none">
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: corDaTurma(t.id) }} />
                    {t.nome}
                  </span>
                  <span className={cx("text-[11px]", turma === t.id ? "text-white/70" : "text-ink-faint")}>{alunosDaTurma(t) ? `${alunosDaTurma(t)} alunos` : "sem alunos ainda"}</span>
                </button>
              ))}
            </div>
          )}

          <Button variant="primary" onClick={continuar} className="mt-7 w-full justify-center py-3">
            {!turmaId ? (
              <>
                Ir para as provas da {nomeTurma} <ArrowRight size={17} />
              </>
            ) : mobile ? (
              <>
                <Camera size={17} /> Abrir câmera e fotografar
              </>
            ) : (
              <>
                <Smartphone size={17} /> Continuar no celular
              </>
            )}
          </Button>
        </div>
      ) : (
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Fotografe pelo celular</p>
          <h2 className="mt-1 font-display text-[26px] font-medium tracking-tight">Aponte a câmera para o código</h2>
          <p className="mx-auto mt-1.5 max-w-[340px] text-sm text-ink-soft">
            A câmera abre no celular. Cada foto chega aqui e é corrigida na hora.
          </p>
          <p className="mt-5 text-sm text-ink-soft">Turma {nomeTurma}</p>
          <div className="mx-auto mt-3 w-fit rounded-2xl border border-line bg-white p-4 shadow-card">
            {url ? <QRCodeSVG value={url} size={200} fgColor="#1b2340" level="M" /> : <div className="h-[200px] w-[200px]" />}
          </div>
          <p className="mt-3 truncate font-mono text-[11px] text-ink-faint">{url}</p>
          <div className="mt-6 flex flex-col gap-2">
            <Button
              variant="primary"
              onClick={() => {
                fechar();
                router.push(rotaProvaDemo("captura"));
              }}
              className="w-full justify-center py-3"
            >
              Acompanhar as provas chegando
            </Button>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold text-ink-soft hover:bg-paper-deep hover:text-ink">
              <Upload size={15} /> ou enviar fotos do computador
              <input type="file" accept="image/*" multiple className="hidden" onChange={enviarDoComputador} />
            </label>
          </div>
        </div>
      )}
    </Modal>
  );
}
