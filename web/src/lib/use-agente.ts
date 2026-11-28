"use client";

import { useEffect, useMemo, useState } from "react";
import { pedirDiagnostico, pedirPlano, type PedidoDiagnostico, type PedidoPlano, type RespostaDiagnostico, type RespostaPlano } from "./api";

export type EstadoAgente<R> =
  | { estado: "parado" }
  | { estado: "escrevendo" }
  | { estado: "pronto"; resposta: R }
  | { estado: "falhou"; erro: string };

/**
 * Cria o hook de um agente do backend. Cada agente guarda as respostas já
 * recebidas nesta aba, por pedido (não chama o modelo duas vezes para a mesma
 * turma), espera o pedido parar de mudar (1,5 s) e cancela o pedido anterior.
 */
function criarAgente<P, R>(pedir: (pedido: P, signal: AbortSignal) => Promise<R>) {
  const recebidos = new Map<string, R>();

  return function useAgente(pedido: P | null): EstadoAgente<R> {
    const chave = useMemo(() => (pedido ? JSON.stringify(pedido) : null), [pedido]);
    const [resultado, setResultado] = useState<{ chave: string; estado: EstadoAgente<R> } | null>(null);

    useEffect(() => {
      if (!chave || recebidos.has(chave)) return;
      const controle = new AbortController();
      const t = setTimeout(async () => {
        try {
          const resposta = await pedir(JSON.parse(chave) as P, controle.signal);
          recebidos.set(chave, resposta);
          setResultado({ chave, estado: { estado: "pronto", resposta } });
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
          setResultado({ chave, estado: { estado: "falhou", erro: (e as Error).message } });
        }
      }, 1500);
      return () => {
        clearTimeout(t);
        controle.abort();
      };
    }, [chave]);

    if (!chave) return { estado: "parado" };
    const pronto = recebidos.get(chave);
    if (pronto) return { estado: "pronto", resposta: pronto };
    if (resultado?.chave === chave) return resultado.estado;
    return { estado: "escrevendo" };
  };
}

/** roteiro de cada aula do plano */
export const usePlanoAgente = criarAgente<PedidoPlano, RespostaPlano>(pedirPlano);

/** diagnóstico geral da turma: padrões de erro e de onde vem cada um */
export const useDiagnosticoAgente = criarAgente<PedidoDiagnostico, RespostaDiagnostico>(pedirDiagnostico);
