"use client";

/* ==================================================================
   Navegação centrada na turma.
   Tudo mora dentro de uma turma: /t/<turma>/...
     /t/2b                          provas da turma
     /t/2b/diagnostico              onde a turma travou (relatório da prova)
     /t/2b/grupos                   grupos atuais da turma
     /t/2b/plano                    plano de aulas (mapa de aulas)
     /t/2b/alunos                   alunos da turma
     /t/2b/provas/prova-3/<etapa>   uma prova (fotos → correção → resultado)
   ================================================================== */

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { PROVA } from "./data";
import { turmaId, useConta, type Turma } from "./conta";

export type EtapaProva = "captura" | "correcao" | "mapa" | "grupos" | "relatorio";

/** os 3 passos da prova; "Resultado" agrupa mapa, grupos e relatório */
export const PASSOS: { id: "fotos" | "correcao" | "resultado"; label: string; etapas: EtapaProva[] }[] = [
  { id: "fotos", label: "Fotos", etapas: ["captura"] },
  { id: "correcao", label: "Correção", etapas: ["correcao"] },
  { id: "resultado", label: "Resultado", etapas: ["relatorio", "grupos", "mapa"] },
];
export const ABAS_RESULTADO: { etapa: EtapaProva; label: string }[] = [
  { etapa: "relatorio", label: "Diagnóstico" },
  { etapa: "grupos", label: "Grupos" },
  { etapa: "mapa", label: "Plano de aulas" },
];

export const rotaTurma = (turma: string) => `/t/${turma}`;
export const rotaGrupos = (turma: string) => `/t/${turma}/grupos`;
export const rotaAlunos = (turma: string) => `/t/${turma}/alunos`;
export const rotaDiagnostico = (turma: string) => `/t/${turma}/diagnostico`;
export const rotaPlano = (turma: string) => `/t/${turma}/plano`;
export const rotaProva = (turma: string, prova: string, etapa: EtapaProva = "captura") => `/t/${turma}/provas/${prova}/${etapa}`;

/** a única prova com dados na demo mora nesta turma */
export const TURMA_DA_PROVA = turmaId(PROVA.turma);
/** atalho para uma etapa da prova da demo, já dentro da turma certa */
export const rotaProvaDemo = (etapa: EtapaProva = "captura") => rotaProva(TURMA_DA_PROVA, PROVA.id, etapa);
/** a prova da demo pertence a esta turma? */
export const temProvaDemo = (turma: string) => turma === TURMA_DA_PROVA;

/** cor fixa de cada turma (tons dos post-its), para o professor reconhecer a turma de relance */
const CORES = ["#86a6ef", "#f0967a", "#ebbf3c", "#6fbf93", "#b79cf0", "#f08fb8"];
export function corDaTurma(id: string) {
  // pela ordem da turma na conta: turmas diferentes nunca repetem cor (até 6)
  try {
    const turmas: { id: string }[] = JSON.parse(localStorage.getItem("raiz-conta") ?? "{}").turmas ?? [];
    const i = turmas.findIndex((t) => t.id === id);
    if (i >= 0) return CORES[i % CORES.length];
  } catch {}
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CORES[h % CORES.length];
}

const ULTIMA_KEY = "raiz:ultima-turma";

/**
 * Turma em que o professor está. Vem da URL (/t/<turma>); fora dela,
 * é a última turma aberta, ou a primeira da conta.
 */
export function useTurmaAtual(): { turma: Turma | null; daUrl: boolean } {
  const params = useParams<{ turma?: string }>();
  const turmas = useConta().conta?.turmas ?? [];
  const daUrl = params?.turma ? turmas.find((t) => t.id === params.turma) ?? null : null;

  useEffect(() => {
    if (daUrl) {
      try {
        localStorage.setItem(ULTIMA_KEY, daUrl.id);
      } catch {}
    }
  }, [daUrl]);

  if (daUrl) return { turma: daUrl, daUrl: true };
  let ultima: string | null = null;
  try {
    ultima = typeof window !== "undefined" ? localStorage.getItem(ULTIMA_KEY) : null;
  } catch {}
  return { turma: turmas.find((t) => t.id === ultima) ?? turmas[0] ?? null, daUrl: false };
}
