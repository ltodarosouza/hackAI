"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

/* A lista de avaliações saiu: as provas agora ficam dentro de cada turma.
   Esta rota só encaminha quem chegou por aqui (links antigos, ?turma=<id>). */

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Redireciona />
    </Suspense>
  );
}

function Redireciona() {
  const params = useSearchParams();
  const router = useRouter();
  const turma = params.get("turma");

  useEffect(() => {
    router.replace(turma ? `/t/${encodeURIComponent(turma)}` : "/");
  }, [turma, router]);

  return null;
}
