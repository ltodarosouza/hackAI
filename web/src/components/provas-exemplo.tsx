"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Modal } from "@/components/modal";
import { marcarProvaExemplo } from "@/lib/correcao-mocada";
import { cx } from "@/components/ui";

/** As provas respondidas da demo (geradas por demo-prova/gerar-provas.mjs). O id é o do aluno na turma. */
export const PROVAS_EXEMPLO = [
  { id: "henrique-alves", nome: "Henrique Alves", nota: "6,0", resumo: "Distributiva incompleta e erro de conta no vértice" },
  { id: "joao-pedro", nome: "João Pedro", nota: "4,0", resumo: "Troca de membro, fórmula de Bhaskara e mmc" },
  { id: "lucas-ferreira", nome: "Lucas Ferreira", nota: "8,0", resumo: "Produto nulo com lado direito diferente de zero" },
  { id: "mateus-ribeiro", nome: "Mateus Ribeiro", nota: "6,0", resumo: "Questão 4 em branco e soma de frações errada" },
  { id: "sofia-andrade", nome: "Sofia Andrade", nota: "2,0", resumo: "Regra de sinais em quase toda a prova" },
] as const;

const arquivo = (id: string) => `/demo/provas/prova-${id}.jpg`;

/** O aluno tem uma prova de exemplo pronta? */
export const temProvaExemplo = (alunoId: string | null | undefined) => PROVAS_EXEMPLO.some((p) => p.id === alunoId);

/** Baixa a foto da prova de exemplo do aluno, pronta para enviar como se viesse do computador. */
export async function fotoDeExemplo(id: string): Promise<File> {
  const resp = await fetch(arquivo(id));
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const blob = await resp.blob();
  const foto = new File([blob], `prova-${id}.jpg`, { type: blob.type || "image/jpeg" });
  marcarProvaExemplo(foto, id); // corrige pelo roteiro pronto, sem chamar o agente
  return foto;
}

/** Lista de provas prontas: um clique envia a foto para o aluno, como se fosse do computador. */
export function ProvasExemplo({
  open,
  onClose,
  enviados,
  onEnviar,
  somente,
}: {
  open: boolean;
  onClose: () => void;
  /** ids de aluno que já têm prova enviada */
  enviados: Set<string>;
  onEnviar: (fotos: Blob, alunoId: string) => void | Promise<void>;
  /** com um aluno escolhido na captura, só a prova dele aparece */
  somente?: string | null;
}) {
  const [carregando, setCarregando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const enviar = async (id: string) => {
    setCarregando(id);
    setErro(null);
    try {
      const foto = await fotoDeExemplo(id);
      onClose();
      void onEnviar(foto, id);
    } catch {
      setErro("Não consegui abrir essa prova. Tente de novo.");
    } finally {
      setCarregando(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} width={560}>
      <h2 className="font-display text-[26px] font-medium tracking-tight">Provas de exemplo</h2>
      <p className="mt-1 text-sm text-ink-soft">Escolha uma. A foto vai para o aluno e o agente corrige ao vivo.</p>
      <div className="mt-5 flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
        {PROVAS_EXEMPLO.filter((p) => !somente || !temProvaExemplo(somente) || p.id === somente).map((p) => (
          <button
            key={p.id}
            disabled={carregando !== null}
            onClick={() => void enviar(p.id)}
            className={cx(
              "flex min-h-11 items-center gap-4 rounded-xl border border-line bg-surface px-4 py-3 text-left transition-colors hover:bg-paper-deep disabled:opacity-60",
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={arquivo(p.id)} alt="" className="h-[60px] w-[44px] shrink-0 rounded-[3px] border border-line object-cover object-top shadow-card" />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl font-medium tracking-tight">{p.nome}</span>
              <span className="block text-sm text-ink-soft">{p.resumo}</span>
            </span>
            <span className="shrink-0 text-right text-sm">
              {enviados.has(p.id) ? (
                <span className="inline-flex items-center gap-1 text-sage">
                  <Check size={14} strokeWidth={3} /> enviada
                </span>
              ) : carregando === p.id ? (
                <span className="text-ink-soft">enviando…</span>
              ) : (
                <span className="text-ink-faint">nota {p.nota}</span>
              )}
            </span>
          </button>
        ))}
      </div>
      {erro && <p className="mt-3 text-sm text-pen">{erro}</p>}
    </Modal>
  );
}
