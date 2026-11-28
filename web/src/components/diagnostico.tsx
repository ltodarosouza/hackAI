"use client";

import { motion } from "motion/react";
import { serieLabel, type Serie } from "@/lib/data";
import type { DiagnosticoTurma, PadraoTurma, PedidoDiagnostico } from "@/lib/api";
import type { EstadoAgente } from "@/lib/use-agente";
import { Bncc, Button, SegmentedBar, cx, spring } from "./ui";

const COR = { lacuna: "#d9412f", lapso: "#e6b012", domina: "#2f9e63" } as const;

const qs = (ns: number[]) => ns.map((n) => `Q${n}`).join(", ").replace(/, (Q\d+)$/, " e $1");

/**
 * Painel do diagnóstico da turma: o quadro geral e os principais padrões de
 * erro, com a origem de cada um e o trecho real da prova como evidência.
 */
export function PainelDiagnostico({
  diagnostico,
  pedido,
  agente,
  onVerNoMapa,
}: {
  diagnostico: DiagnosticoTurma;
  pedido: PedidoDiagnostico;
  agente: EstadoAgente<unknown>;
  /** opcional: sem ele, o cartão não mostra o botão "Ver no mapa" */
  onVerNoMapa?: (skill: string) => void;
}) {
  const { lacuna, lapso, domina } = pedido.perfis;
  const perfis = [
    { nome: "Travaram numa habilidade", n: lacuna, cor: COR.lacuna },
    { nome: "Erraram por descuido", n: lapso, cor: COR.lapso },
    { nome: "Acertaram tudo", n: domina, cor: COR.domina },
  ];

  return (
    <section className="mt-8" aria-labelledby="diagnostico-titulo">
      <div className="mb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Só para você</p>
        <h2 id="diagnostico-titulo" className="mt-0.5 font-display text-xl font-medium tracking-tight">
          Diagnóstico da turma
        </h2>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-faint" aria-live="polite">
          {agente.estado === "escrevendo" && (
            <>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber" /> Lendo os padrões da turma…
            </>
          )}
          {agente.estado === "parado" && "Contagens ao vivo. O diagnóstico completo sai quando as provas terminarem de ser corrigidas."}
          {agente.estado === "pronto" && `Escrito a partir de ${pedido.corrigidos} provas corrigidas desta turma.`}
          {agente.estado === "falhou" && "Não consegui escrever o diagnóstico agora. Mostrando só as contagens."}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-[340px_1fr]">
        {/* quadro geral */}
        <div className="card grid self-start gap-x-8 p-5 md:grid-cols-[1fr_260px] 2xl:grid-cols-1">
          <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Quadro geral</p>
          <h3 className="mt-1 font-display text-xl font-medium leading-tight">{diagnostico.manchete}</h3>
          <p className="mt-2 text-sm text-ink-soft">{diagnostico.resumo}</p>
          </div>

          <div className="mt-4 md:mt-1 2xl:mt-4">
            <SegmentedBar
              total={pedido.corrigidos}
              segments={perfis.map((p) => ({ value: p.n, color: p.cor }))}
              label={perfis.map((p) => `${p.nome}: ${p.n}`).join(", ")}
            />
            <ul className="mt-2.5 flex flex-col gap-1 text-sm">
              {perfis.map((p) => (
                <li key={p.nome} className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: p.cor }} />
                  <span className="flex-1 text-ink-soft">{p.nome}</span>
                  <span className="font-display tabular-nums">{p.n}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-4 border-t border-line pt-3 md:col-span-2 2xl:col-span-1">
            <p className="text-xs font-semibold text-ink-soft">Por onde começar</p>
            <p className="mt-0.5 text-sm">{diagnostico.prioridade}</p>
          </div>
        </div>

        {/* padrões */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {diagnostico.padroes.map((p, i) => (
            <CartaoPadrao key={p.skill} padrao={p} ordem={i + 1} corrigidos={pedido.corrigidos} onVerNoMapa={onVerNoMapa} />
          ))}
        </div>
      </div>
    </section>
  );
}

function CartaoPadrao({
  padrao: p,
  ordem,
  corrigidos,
  onVerNoMapa,
}: {
  padrao: PadraoTurma;
  ordem: number;
  corrigidos: number;
  onVerNoMapa?: (skill: string) => void;
}) {
  const quantos = p.alunos || p.tocaram;
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...spring, delay: ordem * 0.05 }}
      className="card flex flex-col p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            <span className={cx("h-1.5 w-1.5 rounded-full", p.atual ? "bg-brand" : "bg-pen")} />
            {p.atual ? "Conteúdo atual" : serieLabel(p.serie as Serie)}
          </p>
          <h3 className="mt-1 font-display text-xl font-medium leading-tight">{p.titulo}</h3>
        </div>
        <Bncc code={p.bncc} className="mt-0.5 shrink-0" />
      </div>

      <p className="mt-2 text-sm text-ink-soft">
        <span className="font-display text-lg tabular-nums text-ink">{quantos}</span> de {corrigidos} alunos{" "}
        {p.alunos ? "travaram aqui" : "erraram por causa disso"}
        {p.questoes.length > 0 && <> · {qs(p.questoes)}</>}
      </p>

      <dl className="mt-3 flex flex-col gap-2.5 text-sm">
        <div>
          <dt className="text-xs font-semibold text-ink-soft">O que erram</dt>
          <dd className="mt-0.5">{p.oQueErram}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink-soft">De onde vem</dt>
          <dd className="mt-0.5">{p.deOndeVem}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink-soft">O que isso trava</dt>
          <dd className="mt-0.5">{p.impacto}</dd>
        </div>
      </dl>

      {p.evidencias.length > 0 && (
        <div className="mt-3 rounded-xl bg-pen-soft/60 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-pen">Escrito na prova</p>
          <ul className="mt-0.5">
            {p.evidencias.map((e) => (
              <li key={e} className="font-hand text-[22px] leading-tight text-ink">
                “{e}”
              </li>
            ))}
          </ul>
        </div>
      )}

      {onVerNoMapa && (
        <div className="mt-auto pt-4">
          <Button variant="soft" className="min-h-11" onClick={() => onVerNoMapa(p.skill)}>
            Ver no mapa
          </Button>
        </div>
      )}
    </motion.article>
  );
}
