"use client";

/* ==================================================================
   A prova na tela enquanto o agente corrige.

   O backend salva cada avanço (página lida, questão conferida) e a tela
   consulta a prova a cada ~1 s. Daqui sai a lista de marcações; cada uma
   nova entra numa fila e é desenhada uma de cada vez, como um professor
   rabiscando: marca-texto na linha lida, círculo à mão no erro, bilhete
   na margem, ✓ na questão certa e a nota no topo quando termina.

   Coordenadas: caixas de 0 a 1, relativas à MESMA imagem que o modelo leu.
   ================================================================== */

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Loader2, PenLine } from "lucide-react";
import { estadoDa, paginasDa, type Caixa, type CorrecaoProva } from "@/lib/api";

const VERMELHO = "#d9412f";
const MARCA_TEXTO = "rgba(255, 208, 0, 0.34)";

type Base = { k: string; q: number; pagina: number };
type Marca =
  | (Base & { tipo: "leitura"; caixa: Caixa })
  | (Base & { tipo: "circulo"; caixa: Caixa })
  | (Base & { tipo: "xis"; caixa: Caixa })
  | (Base & { tipo: "certo"; caixa: Caixa })
  | (Base & { tipo: "bilhete"; linha: Caixa; alvo: Caixa; texto: string })
  | (Base & { tipo: "nota"; texto: string });

/** Quanto a caneta "demora" em cada tipo de marcação antes de passar para a próxima (ms). */
const RITMO: Record<Marca["tipo"], number> = { leitura: 170, circulo: 900, xis: 600, certo: 520, bilhete: 950, nota: 900 };

/** Mesma estimativa do backend (etapas/roteiro.ts): o trecho errado pela proporção de caracteres. */
function caixaDoTrecho(texto: string, trecho: string | null, caixa: Caixa): Caixa {
  const limpa = (s: string) => s.replace(/\s+/g, "");
  if (!trecho) return caixa;
  const t = limpa(texto);
  const i = t.indexOf(limpa(trecho));
  if (i < 0 || !t.length) return caixa;
  const [x0, y0, x1, y1] = caixa;
  const w = x1 - x0;
  return [Math.max(0, x0 + (w * i) / t.length - 0.01), y0, Math.min(1, x0 + (w * (i + limpa(trecho).length)) / t.length + 0.01), y1];
}

/** Tudo o que deve estar desenhado agora, na ordem em que um professor faria. */
function marcasDa(c: CorrecaoProva): Marca[] {
  const marcas: Marca[] = [];
  for (const q of c.leitura.questoes) {
    const pagina = q.pagina ?? 0;
    const base = { q: q.n, pagina };
    const id = `${pagina}-${q.n}`;
    const d = c.diagnosticos.find((x) => x.n === q.n && (x.pagina ?? 0) === pagina);
    const linhas = q.linhas.filter((l) => l.texto.trim());
    if (!d) {
      // lida, ainda não conferida: o agente está passando o marca-texto
      linhas.forEach((l) => marcas.push({ ...base, k: `leitura-${id}-${l.i}`, tipo: "leitura", caixa: l.caixa }));
      continue;
    }
    const ultima = linhas[linhas.length - 1];
    if (d.resultado === "certa") {
      if (ultima) marcas.push({ ...base, k: `certo-${id}`, tipo: "certo", caixa: ultima.caixa });
      continue;
    }
    const errada = q.linhas.find((l) => l.i === d.erroLinha) ?? null;
    if (errada) {
      const alvo = caixaDoTrecho(errada.texto, d.trecho, errada.caixa);
      marcas.push({ ...base, k: `circulo-${id}`, tipo: "circulo", caixa: alvo });
      if (d.bilhete) marcas.push({ ...base, k: `bilhete-${id}`, tipo: "bilhete", linha: errada.caixa, alvo, texto: d.bilhete });
    } else if (ultima) {
      marcas.push({ ...base, k: `xis-${id}`, tipo: "xis", caixa: ultima.caixa });
      if (d.bilhete) marcas.push({ ...base, k: `bilhete-${id}`, tipo: "bilhete", linha: ultima.caixa, alvo: ultima.caixa, texto: d.bilhete });
    }
  }
  if (estadoDa(c) === "pronta" && c.leitura.questoes.length) {
    const certas = c.diagnosticos.filter((d) => d.resultado === "certa").length;
    marcas.push({ k: "nota", q: -1, pagina: 0, tipo: "nota", texto: `${certas}/${c.leitura.questoes.length}` });
  }
  return marcas;
}

/** Onde a ponta da caneta fica para cada marcação (0 a 1). */
function pontaDa(m: Marca): [number, number] {
  if (m.tipo === "nota") return [0.86, 0.07];
  const c = m.tipo === "bilhete" ? m.alvo : m.caixa;
  const meioY = (c[1] + c[3]) / 2;
  if (m.tipo === "leitura") return [c[2], meioY];
  if (m.tipo === "certo" || m.tipo === "xis") return [Math.min(0.97, c[2] + 0.04), meioY];
  return [c[2], c[1]];
}

// ------------------------------------------------------------------ traços à mão

/** Gerador determinístico: o mesmo círculo a cada renderização. */
function sorteio(semente: string) {
  let h = 2166136261;
  for (const ch of semente) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Curva suave passando pelos pontos (Catmull-Rom → Bézier). */
function curva(p: [number, number][]) {
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    const c1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const c2 = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`;
  }
  return d;
}

/** Elipse de caneta: começa torta, dá a volta e passa um pouco do ponto de partida. */
function circuloAMao(cx: number, cy: number, rx: number, ry: number, semente: string) {
  const r = sorteio(semente);
  const inicio = -Math.PI * 0.75 + r() * 0.5;
  const giro = Math.PI * 2 * (1.1 + r() * 0.06);
  const inclinacao = (r() - 0.5) * 0.12;
  const pontos: [number, number][] = [];
  const n = 36;
  for (let i = 0; i <= n; i++) {
    const t = inicio + (giro * i) / n;
    const folga = 1 + (r() - 0.5) * 0.05 + (i / n) * 0.07;
    const x = rx * folga * Math.cos(t);
    const y = ry * folga * Math.sin(t);
    pontos.push([cx + x * Math.cos(inclinacao) - y * Math.sin(inclinacao), cy + x * Math.sin(inclinacao) + y * Math.cos(inclinacao)]);
  }
  return curva(pontos);
}

// ------------------------------------------------------------------ componente

type Props = {
  correcao: CorrecaoProva;
  fotos: string[];
  nome: string;
  highlightQ?: number | null;
  onHoverQ?: (q: number | null) => void;
};

export function CorrecaoAoVivo({ correcao, fotos, nome, highlightQ, onHoverQ }: Props) {
  const reduzido = useReducedMotion();
  const estado = estadoDa(correcao);
  const paginas = paginasDa(correcao);
  const marcas = useMemo(() => marcasDa(correcao), [correcao]);

  // Aberta já pronta: tudo aparece de uma vez, sem animação. Aberta durante a correção: fila.
  const [vistas, setVistas] = useState<string[]>(() => (estado === "corrigindo" ? [] : marcas.map((m) => m.k)));
  const iniciais = useRef(new Set(vistas));
  const naFila = marcas.find((m) => !vistas.includes(m.k));
  const ultimaVista = useMemo(() => {
    for (let i = vistas.length - 1; i >= 0; i--) {
      const m = marcas.find((x) => x.k === vistas[i]);
      if (m) return m;
    }
    return undefined;
  }, [vistas, marcas]);

  useEffect(() => {
    if (!naFila) return;
    if (reduzido) {
      setVistas(marcas.map((m) => m.k));
      return;
    }
    const anterior = ultimaVista ? RITMO[ultimaVista.tipo] : 250;
    const t = setTimeout(() => setVistas((v) => (v.includes(naFila.k) ? v : [...v, naFila.k])), anterior);
    return () => clearTimeout(t);
  }, [naFila, ultimaVista, marcas, reduzido]);

  // Página que o agente está lendo agora ("Lendo a página 2" → 1).
  const lendo = estado === "corrigindo" && /^Lendo/.test(correcao.andamento ?? "")
    ? Math.max(0, Number(/página (\d+)/.exec(correcao.andamento ?? "")?.[1] ?? 1) - 1)
    : null;
  const desenhando = estado === "corrigindo" || !!naFila;
  const caneta = desenhando ? ultimaVista : undefined;
  const paginaDaCaneta = caneta?.pagina ?? lendo ?? 0;

  // Ao passar para a próxima página, rola até ela (só durante a correção).
  const refsPagina = useRef<(HTMLDivElement | null)[]>([]);
  const paginaAnterior = useRef(paginaDaCaneta);
  useEffect(() => {
    if (!desenhando || paginaAnterior.current === paginaDaCaneta) return;
    paginaAnterior.current = paginaDaCaneta;
    refsPagina.current[paginaDaCaneta]?.scrollIntoView({ behavior: reduzido ? "auto" : "smooth", block: "start" });
  }, [paginaDaCaneta, desenhando, reduzido]);

  const certas = correcao.diagnosticos.filter((d) => d.resultado === "certa").length;
  const legenda = estado === "pronta"
    ? `Correção pronta · ${certas} de ${correcao.leitura.questoes.length} certas`
    : estado === "erro"
      ? "A correção parou"
      : correcao.andamento ?? "Corrigindo";

  return (
    <figure className="relative mx-auto w-full max-w-[900px] overflow-hidden rounded-2xl border border-line bg-surface shadow-paper">
      <div className="flex flex-col gap-px bg-line">
        {paginas.map((img, k) => {
          const W = img.largura;
          const H = img.altura;
          const traco = Math.max(3, W * 0.0036);
          const daPagina = marcas.filter((m) => m.pagina === k && vistas.includes(m.k));
          const anima = (m: Marca) => !reduzido && !iniciais.current.has(m.k);
          const apagada = (q: number) => highlightQ != null && q !== highlightQ && q !== -1;
          return (
            <div
              key={img.arquivo}
              ref={(el) => {
                refsPagina.current[k] = el;
              }}
              className="relative w-full scroll-mt-24 bg-surface"
              style={{ containerType: "inline-size" }}
            >
              <img src={fotos[k] ?? fotos[0]} alt={`Prova de ${nome}${paginas.length > 1 ? `, página ${k + 1}` : ""}`} className="block h-auto w-full select-none" draggable={false} />

              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
                <AnimatePresence>
                  {daPagina.map((m) => {
                    if (m.tipo === "leitura") {
                      const [x0, y0, x1, y1] = m.caixa;
                      return (
                        <motion.rect
                          key={m.k}
                          x={x0 * W - traco} y={y0 * H} height={(y1 - y0) * H} rx={traco}
                          fill={MARCA_TEXTO}
                          initial={anima(m) ? { width: 0 } : false}
                          animate={{ width: (x1 - x0) * W + traco * 2 }}
                          exit={{ opacity: 0, transition: { duration: 0.5 } }}
                          transition={{ duration: 0.32, ease: "easeOut" }}
                        />
                      );
                    }
                    if (m.tipo === "circulo") {
                      const [x0, y0, x1, y1] = m.caixa;
                      const rx = Math.max(W * 0.03, ((x1 - x0) * W) / 2 + W * 0.012);
                      const ry = Math.max(H * 0.014, ((y1 - y0) * H) / 2 + H * 0.008);
                      return (
                        <motion.path
                          key={m.k}
                          d={circuloAMao(((x0 + x1) / 2) * W, ((y0 + y1) / 2) * H, rx, ry, m.k)}
                          fill="none" stroke={VERMELHO} strokeWidth={traco} strokeLinecap="round" strokeLinejoin="round"
                          initial={anima(m) ? { pathLength: 0 } : false}
                          animate={{ pathLength: 1, opacity: apagada(m.q) ? 0.25 : 1 }}
                          transition={{ pathLength: { duration: 0.75, ease: [0.4, 0, 0.3, 1] }, opacity: { duration: 0.2 } }}
                        />
                      );
                    }
                    if (m.tipo === "certo" || m.tipo === "xis") {
                      const [, y0, x1, y1] = m.caixa;
                      const s = Math.max(H * 0.022, (y1 - y0) * H * 1.1);
                      const x = Math.min(W - s, x1 * W + W * 0.02);
                      const y = ((y0 + y1) / 2) * H;
                      const d = m.tipo === "certo"
                        ? `M${x},${y} L${x + s * 0.35},${y + s * 0.4} L${x + s},${y - s * 0.55}`
                        : `M${x},${y - s * 0.45} L${x + s * 0.8},${y + s * 0.45} M${x + s * 0.8},${y - s * 0.45} L${x},${y + s * 0.45}`;
                      return (
                        <motion.path
                          key={m.k}
                          d={d} fill="none" stroke={m.tipo === "certo" ? "#2f9e63" : VERMELHO} strokeWidth={traco * 1.15} strokeLinecap="round" strokeLinejoin="round"
                          initial={anima(m) ? { pathLength: 0 } : false}
                          animate={{ pathLength: 1, opacity: apagada(m.q) ? 0.25 : 1 }}
                          transition={{ pathLength: { duration: 0.42, ease: "easeOut" }, opacity: { duration: 0.2 } }}
                        />
                      );
                    }
                    return null;
                  })}
                </AnimatePresence>
              </svg>

              {/* alvo invisível para passar o mouse em cada questão marcada */}
              {onHoverQ && daPagina.filter((m) => m.tipo === "circulo" || m.tipo === "certo" || m.tipo === "xis").map((m) => {
                const c = (m as { caixa: Caixa }).caixa;
                return (
                  <button
                    key={`alvo-${m.k}`}
                    type="button"
                    aria-label={`Questão ${m.q}`}
                    className="absolute cursor-pointer rounded-full"
                    style={{ left: `${c[0] * 100 - 2}%`, top: `${c[1] * 100 - 1}%`, width: `${(c[2] - c[0]) * 100 + 8}%`, height: `${(c[3] - c[1]) * 100 + 2}%` }}
                    onMouseEnter={() => onHoverQ(m.q)}
                    onMouseLeave={() => onHoverQ(null)}
                    onFocus={() => onHoverQ(m.q)}
                    onBlur={() => onHoverQ(null)}
                  />
                );
              })}

              {/* bilhetes e nota: texto à mão, escrito da esquerda para a direita */}
              {daPagina.map((m) => {
                if (m.tipo === "bilhete") {
                  const naDireita = m.linha[2] < 0.66;
                  const left = naDireita ? m.linha[2] + 0.025 : Math.min(m.alvo[0], 0.6);
                  const top = naDireita ? m.linha[1] - 0.005 : m.linha[3] + 0.006;
                  return (
                    <motion.p
                      key={m.k}
                      className="pointer-events-none absolute font-hand leading-[1.05]"
                      style={{ left: `${left * 100}%`, top: `${top * 100}%`, maxWidth: `${(naDireita ? 0.97 - left : 0.38) * 100}%`, fontSize: "3.1cqw", color: VERMELHO, rotate: "-2deg" }}
                      initial={anima(m) ? { clipPath: "inset(0 100% 0 0)" } : false}
                      animate={{ clipPath: "inset(0 0% 0 0)", opacity: apagada(m.q) ? 0.3 : 1 }}
                      transition={{ clipPath: { duration: 0.85, ease: "linear" }, opacity: { duration: 0.2 } }}
                    >
                      {m.texto}
                    </motion.p>
                  );
                }
                if (m.tipo === "nota") {
                  return (
                    <motion.div
                      key={m.k}
                      className="pointer-events-none absolute right-[4%] top-[2.5%] grid place-items-center font-hand font-bold"
                      style={{ fontSize: "6.5cqw", color: VERMELHO, rotate: "-8deg", width: "14cqw", height: "10cqw" }}
                      initial={anima(m) ? { opacity: 0, scale: 1.4 } : false}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: "spring", stiffness: 260, damping: 18 }}
                    >
                      <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 140 100" aria-hidden>
                        <motion.path
                          d={circuloAMao(70, 50, 64, 40, "nota")}
                          fill="none" stroke={VERMELHO} strokeWidth="3.5" strokeLinecap="round"
                          initial={anima(m) ? { pathLength: 0 } : false}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.7, delay: 0.25 }}
                        />
                      </svg>
                      <span className="relative">{m.texto}</span>
                    </motion.div>
                  );
                }
                return null;
              })}

              {/* lendo a página: uma faixa passa pela folha */}
              {lendo === k && !reduzido && (
                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 h-[12%] bg-gradient-to-b from-transparent via-brand/15 to-transparent"
                  initial={{ top: "-12%" }}
                  animate={{ top: ["-12%", "100%"] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                />
              )}

              {/* a caneta do agente */}
              {desenhando && paginaDaCaneta === k && (
                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute z-10 -translate-y-full text-ink drop-shadow-[0_2px_3px_rgba(0,0,0,.25)]"
                  style={{ width: "4.2cqw", height: "4.2cqw" }}
                  initial={false}
                  animate={{
                    left: `${(caneta ? pontaDa(caneta)[0] : 0.5) * 100}%`,
                    top: `${(caneta ? pontaDa(caneta)[1] : 0.12) * 100}%`,
                    rotate: caneta ? 0 : [0, -8, 0],
                  }}
                  transition={{ left: { type: "spring", stiffness: 140, damping: 20 }, top: { type: "spring", stiffness: 140, damping: 20 }, rotate: { duration: 1.2, repeat: Infinity } }}
                >
                  <PenLine className="h-full w-full" strokeWidth={2.2} />
                </motion.div>
              )}
            </div>
          );
        })}
      </div>
      <figcaption className="flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3 text-sm">
        <span className="min-w-0 truncate font-medium text-ink">
          {nome}
          {paginas.length > 1 && <span className="font-normal text-ink-faint"> · {paginas.length} páginas</span>}
        </span>
        <span role="status" className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 ${estado === "erro" ? "bg-amber-soft text-ink" : "bg-paper-deep text-ink-soft"}`}>
          {estado === "corrigindo" && <Loader2 size={13} className="animate-spin" />}
          {legenda}
        </span>
      </figcaption>
    </figure>
  );
}
