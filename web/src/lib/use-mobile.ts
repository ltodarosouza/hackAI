"use client";

import { useEffect, useState } from "react";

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

/** URL que o celular abre para fotografar as provas */
export function useCaptureUrl(provaId: string) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    // para o celular alcançar o desktop, defina NEXT_PUBLIC_CAPTURE_ORIGIN=http://<ip-da-máquina>:3000
    const origin = process.env.NEXT_PUBLIC_CAPTURE_ORIGIN || window.location.origin;
    setUrl(`${origin}/capturar/${provaId}`);
  }, [provaId]);
  return url;
}
