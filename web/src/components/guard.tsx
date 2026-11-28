"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useConta } from "@/lib/conta";

/** só deixa entrar no app quem fez login */
export function Guard({ children }: { children: React.ReactNode }) {
  const { conta, pronto } = useConta();
  const router = useRouter();
  const ok = pronto && !!conta;

  useEffect(() => {
    if (!pronto) return;
    if (!conta) router.replace("/login");
  }, [pronto, conta, router]);

  return ok ? <>{children}</> : null;
}
