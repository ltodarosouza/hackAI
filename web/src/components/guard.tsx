"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useConta } from "@/lib/conta";

/** só deixa entrar no app quem fez login e já criou as turmas */
export function Guard({ children }: { children: React.ReactNode }) {
  const { conta, pronto } = useConta();
  const router = useRouter();
  const ok = pronto && conta && conta.turmas.length > 0;

  useEffect(() => {
    if (!pronto) return;
    if (!conta) router.replace("/login");
    else if (!conta.turmas.length) router.replace("/bem-vindo");
  }, [pronto, conta, router]);

  return ok ? <>{children}</> : null;
}
