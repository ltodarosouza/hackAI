"use client";

import { useEffect, useState } from "react";
import { garantirVinculo } from "./api";
import { AVALIACAO_DEMO } from "./demo-store";

/** celular/tablet com toque: aqui a câmera abre direto em vez do QR */
const QUERY = "(max-width: 767px), (pointer: coarse) and (max-width: 1024px)";

export function useIsMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const on = () => setMobile(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return mobile;
}

/** Origem que o celular consegue abrir: em localhost, troca pelo IP da máquina na rede. */
function origemParaCelular() {
  if (process.env.NEXT_PUBLIC_CAPTURE_ORIGIN) return process.env.NEXT_PUBLIC_CAPTURE_ORIGIN;
  const { protocol, hostname, port, origin } = window.location;
  const local = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
  const ip = process.env.NEXT_PUBLIC_LAN_IP;
  return local && ip ? `${protocol}//${ip}${port ? `:${port}` : ""}` : origin;
}

/** URL que o celular abre para fotografar as provas (leva a avaliação do backend e, se houver, o aluno) */
export function useCaptureUrl(provaId: string, aluno?: string) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let vivo = true;
    const base = `${origemParaCelular()}/capturar/${provaId}`;
    setUrl(base + (aluno ? `?aluno=${encodeURIComponent(aluno)}` : ""));
    void garantirVinculo(AVALIACAO_DEMO).then((v) => {
      if (!vivo) return;
      const q = new URLSearchParams();
      if (v) {
        q.set("av", v.avaliacaoId);
        q.set("turma", v.turmaId);
      }
      if (aluno) q.set("aluno", aluno);
      const qs = q.toString();
      setUrl(base + (qs ? `?${qs}` : ""));
    });
    return () => {
      vivo = false;
    };
  }, [provaId, aluno]);
  return url;
}
