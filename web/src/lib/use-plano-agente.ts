"use client";

import { useEffect, useMemo, useState } from "react";
import { pedirPlano, type PedidoPlano, type RespostaPlano } from "./api";

/** planos já recebidos nesta aba, por pedido (não chama o agente duas vezes para a mesma turma) */
const recebidos = new Map<string, RespostaPlano>();

export type EstadoAgente =
  | { estado: "parado" }
  | { estado: "escrevendo" }
  | { estado: "pronto"; resposta: RespostaPlano }
  | { estado: "falhou"; erro: string };

/**
 * Pede ao backend o roteiro das aulas. Espera a correção parar de mudar
 * (1,5 s sem alteração) antes de pedir, e cancela o pedido anterior.
 */
export function usePlanoAgente(pedido: PedidoPlano | null): EstadoAgente {
  const chave = useMemo(() => (pedido ? JSON.stringify(pedido) : null), [pedido]);
  const [resultado, setResultado] = useState<{ chave: string; estado: EstadoAgente } | null>(null);

  useEffect(() => {
    if (!chave || recebidos.has(chave)) return;
    const controle = new AbortController();
    const t = setTimeout(async () => {
      try {
        const resposta = await pedirPlano(JSON.parse(chave) as PedidoPlano, controle.signal);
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
}
