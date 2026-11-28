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
import { Loader2 } from "lucide-react";
import { estadoDa, paginasDa, type Caixa, type CorrecaoProva } from "@/lib/api";

/** Nome que aparece ao lado da caneta enquanto ela corrige. */
export const NOME_DO_AGENTE = "Raiz";

const VERMELHO = "#d9412f";
const MARCA_TEXTO = "rgba(255, 208, 0, 0.34)";

type Base = { k: string; q: number; pagina: number; pos?: Posicao };
type Marca =
  | (Base & { tipo: "leitura"; caixa: Caixa })
  | (Base & { tipo: "circulo"; caixa: Caixa })
  | (Base & { tipo: "xis"; caixa: Caixa })
  | (Base & { tipo: "certo"; caixa: Caixa })
  | (Base & { tipo: "bilhete"; linha: Caixa; alvo: Caixa; texto: string })
  | (Base & { tipo: "anotacao"; em: [number, number]; texto: string; sublinha?: Caixa })
  | (Base & { tipo: "nota"; texto: string })
  | (Base & { tipo: "final"; em: [number, number]; texto: string });

/** Pausa entre uma marcação e a próxima (ms). Textos à mão esperam a própria escrita terminar (ver `esperar`). */
const RITMO: Record<Exclude<Marca["tipo"], "bilhete" | "anotacao" | "final">, number> = { leitura: 170, circulo: 1000, xis: 650, certo: 650, nota: 1100 };
/** A caneta viaja até o ponto antes de começar o traço (s). */
const ATRASO = 0.28;
/** Tamanho da letra (cqw) e largura média de um caractere (fração da folha). */
const LETRA = { bilhete: 3.6, anotacao: 3.2, final: 3.3 } as const;
const larguraDoTexto = (texto: string, cqw: number) => texto.length * cqw * 0.0042;
/** O que o agente está fazendo, escrito ao lado do nome dele. */
const ACAO: Record<Marca["tipo"], string> = {
  leitura: "lendo", circulo: "achou um erro", xis: "marcando", certo: "conferindo",
  bilhete: "anotando", anotacao: "comentando", nota: "dando a nota", final: "deixando um recado",
};

/** Pausa entre o fim de uma linha escrita e o começo da próxima, com a caneta descendo (s). */
const RETORNO = 0.12;
/** Seta da linha errada até o bilhete e sublinhado da anotação (s). */
const SETA_TEMPO = 0.3;
const SUBLINHA_TEMPO = 0.4;

/** Tempo para escrever um texto inteiro (s). Única fonte: a caneta e as letras usam esta conta. */
function tempoDeEscrita(texto: string, tipo: "final" | "curto") {
  return tipo === "final" ? 2 : Math.min(1.1, 0.35 + texto.length * 0.022);
}

/** Quebra o texto em linhas pela largura (fração da folha), com a mesma conta de caracteres da escrita. */
function quebrarLinhas(texto: string, largura: number, tam: number) {
  const cabe = Math.max(1, Math.floor(largura / larguraDoTexto("a", tam)));
  const linhas: string[] = [];
  let atual = "";
  for (const palavra of texto.trim().split(/\s+/)) {
    const candidata = atual ? `${atual} ${palavra}` : palavra;
    if (atual && candidata.length > cabe) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = candidata;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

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
function marcasDa(c: CorrecaoProva, replay = false): Marca[] {
  const marcas: Marca[] = [];
  for (const q of c.leitura.questoes) {
    const pagina = q.pagina ?? 0;
    const base = { q: q.n, pagina };
    const id = `${pagina}-${q.n}`;
    const d = c.diagnosticos.find((x) => x.n === q.n && (x.pagina ?? 0) === pagina);
    const linhas = q.linhas.filter((l) => l.texto.trim());
    if (replay) linhas.forEach((l) => marcas.push({ ...base, k: `leitura-${id}-${l.i}`, tipo: "leitura", caixa: l.caixa }));
    if (!d) {
      // lida, ainda não conferida: o agente está passando o marca-texto
      if (!replay) linhas.forEach((l) => marcas.push({ ...base, k: `leitura-${id}-${l.i}`, tipo: "leitura", caixa: l.caixa }));
      continue;
    }
    const ultima = linhas[linhas.length - 1];
    const anotacoes = () =>
      (d.anotacoes ?? []).forEach((a, j) => marcas.push({ ...base, k: `anot-${id}-${j}`, tipo: "anotacao", em: a.em, texto: a.texto, sublinha: a.sublinha }));
    if (d.resultado === "certa") {
      if (ultima) marcas.push({ ...base, k: `certo-${id}`, tipo: "certo", caixa: ultima.caixa });
      anotacoes();
      continue;
    }
    const errada = q.linhas.find((l) => l.i === d.erroLinha) ?? null;
    if (errada) {
      const alvo = d.caixaTrecho ?? caixaDoTrecho(errada.texto, d.trecho, errada.caixa);
      marcas.push({ ...base, k: `circulo-${id}`, tipo: "circulo", caixa: alvo });
      if (d.bilhete) marcas.push({ ...base, k: `bilhete-${id}`, tipo: "bilhete", linha: errada.caixa, alvo, texto: d.bilhete });
    } else if (ultima) {
      marcas.push({ ...base, k: `xis-${id}`, tipo: "xis", caixa: ultima.caixa });
      if (d.bilhete) marcas.push({ ...base, k: `bilhete-${id}`, tipo: "bilhete", linha: ultima.caixa, alvo: ultima.caixa, texto: d.bilhete });
    }
    anotacoes();
  }
  if (estadoDa(c) === "pronta" && c.leitura.questoes.length) {
    const certas = c.diagnosticos.filter((d) => d.resultado === "certa").length;
    marcas.push({ k: "nota", q: -1, pagina: 0, tipo: "nota", texto: c.notaTexto ?? `${certas}/${c.leitura.questoes.length}` });
    if (c.comentarioFinal) marcas.push({ k: "final", q: -1, pagina: 0, tipo: "final", ...c.comentarioFinal });
  }
  return marcas;
}

/** Onde o bilhete fica: à direita da linha errada ou, sem espaço, logo abaixo. */
function lugarDoBilhete(m: { linha: Caixa; alvo: Caixa }) {
  const naDireita = m.linha[2] < 0.66;
  const left = naDireita ? m.linha[2] + 0.025 : Math.min(m.alvo[0], 0.6);
  const top = naDireita ? m.linha[1] - 0.005 : m.linha[3] + 0.006;
  return { left, top, largura: naDireita ? 0.97 - left : 0.38 };
}

/** Posição de um texto do agente na folha (fração) e a largura máxima dele. */
type Posicao = { left: number; top: number; largura: number };
type Retangulo = { left: number; top: number; w: number; h: number };

/** Margem do papelzinho branco em volta do texto do agente (cqw). */
const MARGEM_DO_PAPEL = 0.8;
/** Folga mínima entre dois textos empilhados (fração da folha). */
const FOLGA = 0.006;
/** O texto não desce além de 97% da altura da folha. */
const LIMITE_INFERIOR = 0.97;

/** Onde o texto ficaria sem ajuste de colisão. */
function posicaoBase(m: Extract<Marca, { tipo: "bilhete" | "anotacao" | "final" }>): Posicao {
  if (m.tipo === "bilhete") return lugarDoBilhete(m);
  if (m.tipo === "final") return { left: m.em[0], top: m.em[1], largura: 0.82 };
  return { left: m.em[0], top: m.em[1], largura: 0.97 - m.em[0] };
}

const sobrepoe = (a: Retangulo, b: Retangulo) =>
  a.left < b.left + b.w + FOLGA && b.left < a.left + a.w + FOLGA && a.top < b.top + b.h + FOLGA && b.top < a.top + a.h + FOLGA;

/**
 * Caixa de cada texto do agente (bilhete, anotacao, final), na ordem de aparição.
 * Se colide com um texto já posicionado na mesma página, desce até achar espaço;
 * se não couber embaixo, sobe. Função pura: a mesma lista dá sempre as mesmas posições.
 */
function posicoesDosTextos(marcas: Marca[], proporcoes: number[]): Map<string, Posicao> {
  const mapa = new Map<string, Posicao>();
  const ocupadas = new Map<number, Retangulo[]>();
  for (const m of marcas) {
    if (m.tipo !== "bilhete" && m.tipo !== "anotacao" && m.tipo !== "final") continue;
    const prop = proporcoes[m.pagina] ?? 1;
    const base = posicaoBase(m);
    const tam = LETRA[m.tipo];
    const margem = MARGEM_DO_PAPEL * 0.01;
    // mesmas contas da escrita (quebrarLinhas e altura da linha), mais a margem do papel
    const quebradas = quebrarLinhas(m.texto, base.largura - 2 * margem, tam);
    const maior = Math.max(...quebradas.map((l) => larguraDoTexto(l, tam)), 0.02);
    const w = Math.min(base.largura, maior + 2 * margem);
    const h = quebradas.length * ((1.15 * tam) / 100) * prop + 2 * margem * prop;
    const lista = ocupadas.get(m.pagina) ?? [];
    ocupadas.set(m.pagina, lista);
    const livre = (t: number) =>
      t >= 0 && t + h <= LIMITE_INFERIOR && !lista.some((r) => sobrepoe({ left: base.left, top: t, w, h }, r));
    let top = Math.max(0, Math.min(base.top, LIMITE_INFERIOR - h));
    if (!livre(top)) {
      const embaixo = [top, ...lista.map((r) => r.top + r.h + FOLGA)].filter((t) => t >= top && livre(t)).sort((a, b) => a - b);
      const emcima = [top, ...lista.map((r) => r.top - h - FOLGA)].filter((t) => t <= top && livre(t)).sort((a, b) => b - a);
      top = embaixo[0] ?? emcima[0] ?? top;
    }
    lista.push({ left: base.left, top, w, h });
    mapa.set(m.k, { left: base.left, top, largura: base.largura });
  }
  return mapa;
}

/** Caminho da ponta: pontos de 0 a 1, o instante de cada um (s, contado a partir do primeiro) e a duração. */
type Trajeto = { pontos: [number, number][]; tempos: number[]; duracao: number };
type Linha = { texto: string; x0: number; x1: number; y: number; inicio: number; duracao: number };
type Escrita = Extract<Marca, { tipo: "bilhete" | "anotacao" | "final" }>;
const ehEscrita = (m: Marca): m is Escrita => m.tipo === "bilhete" || m.tipo === "anotacao" || m.tipo === "final";

/** Caixa onde o texto à mão começa e até onde pode ir (fração da folha). */
function caixaDoTexto(m: Escrita, proporcao: number) {
  const p = m.pos ?? posicaoBase(m);
  // o texto começa dentro do papelzinho branco, depois da margem
  const margem = MARGEM_DO_PAPEL * 0.01;
  return { left: p.left + margem, top: p.top + margem * proporcao, largura: p.largura - 2 * margem };
}

/**
 * Escrita à mão, linha a linha: antes, a seta ou o sublinhado (se houver); depois cada linha
 * da esquerda para a direita, no tempo em que as letras dela aparecem. A caneta e o `Letra`
 * usam este mesmo plano, então a ponta sempre está onde a letra está sendo escrita.
 */
function escritaDa(m: Escrita, proporcao: number): { linhas: Linha[]; trajeto: Trajeto } {
  const b = caixaDoTexto(m, proporcao);
  const tam = LETRA[m.tipo];
  const quebradas = quebrarLinhas(m.texto, b.largura, tam);
  if (!quebradas.length) return { linhas: [], trajeto: { pontos: [[b.left, b.top]], tempos: [0], duracao: 0.3 } };
  const altura = ((1.15 * tam) / 100) * proporcao; // uma linha, em fração da altura da folha
  const total = tempoDeEscrita(m.texto, m.tipo === "final" ? "final" : "curto");
  const caracteres = quebradas.reduce((s, l) => s + l.length, 0);
  const pontos: [number, number][] = [];
  const tempos: number[] = [];
  let t = 0;
  if (m.tipo === "bilhete" && m.alvo !== m.linha) {
    pontos.push([m.alvo[2], m.alvo[1]]);
    tempos.push(0);
    t = SETA_TEMPO;
  } else if (m.tipo === "anotacao" && m.sublinha) {
    const [x0, , x1, y1] = m.sublinha;
    pontos.push([x0, y1], [x1, y1]);
    tempos.push(0, SUBLINHA_TEMPO);
    t = SUBLINHA_TEMPO + RETORNO;
  }
  const linhas: Linha[] = quebradas.map((texto, i) => {
    const y = b.top + altura * (i + 0.55);
    const duracao = (total * texto.length) / caracteres;
    const x1 = b.left + larguraDoTexto(texto, tam);
    const linha: Linha = { texto, x0: b.left, x1, y, inicio: t, duracao };
    pontos.push([linha.x0, y], [x1, y]);
    tempos.push(t, t + duracao);
    t += duracao + RETORNO;
    return linha;
  });
  return { linhas, trajeto: { pontos, tempos, duracao: t - RETORNO } };
}

/** Caminho da ponta da caneta enquanto faz a marcação. `proporcao` = largura/altura da folha. */
function trajetoDa(m: Marca, proporcao: number): Trajeto {
  if (ehEscrita(m)) return escritaDa(m, proporcao).trajeto;
  const uniforme = (pontos: [number, number][], duracao: number): Trajeto => ({
    pontos,
    tempos: pontos.length > 1 ? pontos.map((_, i) => (duracao * i) / (pontos.length - 1)) : [duracao],
    duracao,
  });
  if (m.tipo === "nota") {
    return uniforme(
      [0, 1, 2, 3, 4, 5, 6].map((i) => {
        const t = -Math.PI * 0.75 + (i / 6) * Math.PI * 2.1;
        return [0.89 + 0.065 * Math.cos(t), 0.06 + 0.032 * Math.sin(t)];
      }),
      0.95,
    );
  }
  const [x0, y0, x1, y1] = m.caixa;
  const meioY = (y0 + y1) / 2;
  if (m.tipo === "leitura") return uniforme([[x0, meioY], [x1, meioY]], 0.17);
  if (m.tipo === "circulo") {
    const cx = (x0 + x1) / 2;
    const rx = (x1 - x0) / 2 + 0.012;
    const ry = (y1 - y0) / 2 + 0.008;
    return uniforme(
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const t = -Math.PI * 0.75 + (i / 7) * Math.PI * 2.1;
        return [cx + rx * Math.cos(t), meioY + ry * Math.sin(t)];
      }),
      0.75,
    );
  }
  // ✓ ou ✗ logo depois da última linha
  const s = Math.max(0.022, (y1 - y0) * 1.1);
  const x = Math.min(0.97, x1 + 0.02);
  const sx = s / proporcao;
  return uniforme(
    m.tipo === "certo"
      ? [[x, meioY], [x + sx * 0.35, meioY + s * 0.4], [x + sx, meioY - s * 0.55]]
      : [[x, meioY - s * 0.45], [x + sx * 0.8, meioY + s * 0.45], [x + sx * 0.8, meioY - s * 0.45], [x, meioY + s * 0.45]],
    0.42,
  );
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

/** Sublinhado ondulado de caneta embaixo da caixa. */
function ondulado(x0: number, x1: number, y: number, amp: number, semente: string) {
  const r = sorteio(semente);
  const n = Math.max(6, Math.round((x1 - x0) / (amp * 3)));
  const pontos: [number, number][] = [];
  for (let i = 0; i <= n; i++) pontos.push([x0 + ((x1 - x0) * i) / n, y + (i % 2 ? amp : -amp) * (0.7 + r() * 0.5)]);
  return curva(pontos);
}

/** Seta curva do erro circulado até o bilhete. */
function seta(de: [number, number], para: [number, number]) {
  const meio: [number, number] = [(de[0] + para[0]) / 2, Math.min(de[1], para[1]) - Math.abs(para[0] - de[0]) * 0.25];
  const ang = Math.atan2(para[1] - meio[1], para[0] - meio[0]);
  const a = 14;
  const ponta = (d: number) => `${(para[0] - a * Math.cos(ang + d)).toFixed(1)},${(para[1] - a * Math.sin(ang + d)).toFixed(1)}`;
  return `M${de[0].toFixed(1)},${de[1].toFixed(1)} Q${meio[0].toFixed(1)},${meio[1].toFixed(1)} ${para[0].toFixed(1)},${para[1].toFixed(1)} M${ponta(0.45)} L${para[0].toFixed(1)},${para[1].toFixed(1)} L${ponta(-0.45)}`;
}

/** Letra de professor: cada caractere um pouco torto, palavras sem quebrar no meio. */
function Letra({ texto, semente }: { texto: string; semente: string }) {
  const r = sorteio(semente);
  return (
    <>
      {texto.split(" ").map((palavra, i) => (
        <span key={i} className="inline-block whitespace-nowrap">
          {[...palavra].map((ch, j) => (
            <span
              key={j}
              className="inline-block"
              style={{ transform: `translateY(${((r() - 0.5) * 0.12).toFixed(3)}em) rotate(${((r() - 0.5) * 7).toFixed(1)}deg)` }}
            >
              {ch}
            </span>
          ))}
          {"\u00a0"}
        </span>
      ))}
    </>
  );
}

/** Caneta moderna (ponta embaixo à esquerda). */
function IconeCaneta() {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible" aria-hidden>
      <g transform="translate(4 96) rotate(-45)">
        <ellipse cx="62" cy="13" rx="52" ry="5" fill="rgba(0,0,0,.18)" />
        <path d="M0,0 L13,-4.5 L13,4.5 Z" fill={VERMELHO} />
        <path d="M13,-4.5 L27,-8.5 L27,8.5 L13,4.5 Z" fill="#cfd5df" />
        <path d="M13,-4.5 L27,-8.5 L27,-3 L13,-1 Z" fill="#eef1f6" />
        <rect x="27" y="-9" width="78" height="18" rx="4" fill="#1b2030" />
        <rect x="31" y="-6.5" width="70" height="3.2" rx="1.6" fill="#fff" opacity=".22" />
        <rect x="92" y="-9" width="6" height="18" fill={VERMELHO} />
        <rect x="62" y="-12.5" width="34" height="4.5" rx="2.2" fill="#a3acbd" />
        <rect x="103" y="-9" width="16" height="18" rx="8" fill="#1b2030" />
      </g>
    </svg>
  );
}

/** A caneta que se move pela folha, com o nome do agente e o que ele está fazendo. */
function Caneta({ marca, proporcao, reduzido }: { marca?: Marca; proporcao: number; reduzido: boolean }) {
  const trajeto: Trajeto = marca ? trajetoDa(marca, proporcao) : { pontos: [[0.5, 0.12]], tempos: [0.6], duracao: 0.6 };
  const pontos = trajeto.pontos;
  const chegada = marca && marca.tipo !== "leitura" ? ATRASO : 0;
  const total = chegada + trajeto.duracao;
  // chega ao primeiro ponto e depois percorre cada trecho no tempo que ele leva na tela
  const times = [0, ...trajeto.tempos.map((t) => (chegada + t) / total)];
  times[1] = Math.max(times[1], 0.0001);
  // texto à mão anda na velocidade das letras (linear); as outras marcas suavizam a curva
  const escrevendo = !!marca && ehEscrita(marca);
  const pct = (v: number) => `${(v * 100).toFixed(3)}%`;
  // perto da borda direita o nome vai para o outro lado da caneta
  const aEsquerda = Math.max(...pontos.map((p) => p[0])) > 0.7;
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute z-10 -translate-y-full"
      style={{ width: "5.2cqw", height: "5.2cqw" }}
      initial={false}
      animate={
        reduzido
          ? { left: pct(pontos.at(-1)![0]), top: pct(pontos.at(-1)![1]) }
          : { left: [null, ...pontos.map((p) => pct(p[0]))], top: [null, ...pontos.map((p) => pct(p[1]))] }
      }
      transition={{ duration: reduzido ? 0 : total, times, ease: escrevendo ? "linear" : "easeInOut" }}
    >
      <motion.div
        className="h-full w-full origin-bottom-left drop-shadow-[0_3px_4px_rgba(0,0,0,.28)]"
        animate={marca ? { rotate: [0, -3, 1.5, 0] } : { rotate: [0, -7, 0], y: [0, -4, 0] }}
        transition={{ duration: marca ? 0.45 : 1.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <IconeCaneta />
      </motion.div>
      <div className={`absolute bottom-[78%] ${aEsquerda ? "right-[30%]" : "left-[86%]"} flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1b2030] py-1 pl-2 pr-2.5 text-[11px] font-semibold leading-none text-white shadow-lg sm:text-xs`}>
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ background: VERMELHO }} />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full" style={{ background: VERMELHO }} />
        </span>
        {NOME_DO_AGENTE}
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={marca ? ACAO[marca.tipo] : "lendo"}
            className="font-normal text-white/60"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            {marca ? ACAO[marca.tipo] : "lendo a prova"}
          </motion.span>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

/** Altura (fração da página, de 0 a 1) onde a ponta da caneta está quando desenha esta marca. */
function yDaMarca(m: Marca): number {
  switch (m.tipo) {
    case "nota": return 0.06;
    case "bilhete": case "anotacao": case "final": return (m.pos ?? posicaoBase(m)).top + 0.02;
    default: return (m.caixa[1] + m.caixa[3]) / 2;
  }
}

// ------------------------------------------------------------------ componente

type Props = {
  correcao: CorrecaoProva;
  fotos: string[];
  nome: string;
  highlightQ?: number | null;
  onHoverQ?: (q: number | null) => void;
  onReplay?: (ativo: boolean, andamento?: string) => void;
};

const CHAVE_CORRECOES_VISTAS = "raiz:correcao-vista";

export function CorrecaoAoVivo({ correcao, fotos, nome, highlightQ, onHoverQ, onReplay }: Props) {
  const reduzido = useReducedMotion();
  const estado = estadoDa(correcao);
  const paginas = paginasDa(correcao);
  const [sessao, setSessao] = useState<{ id: string; pronto: boolean; replay: boolean; vistas: string[] }>({ id: correcao.id, pronto: false, replay: false, vistas: [] });
  const marcas = useMemo(() => marcasDa(correcao, sessao.id === correcao.id && sessao.replay), [correcao, sessao.id, sessao.replay]);
  const posicoes = useMemo(
    () => posicoesDosTextos(marcas, paginasDa(correcao).map((p) => p.largura / p.altura)),
    [marcas, correcao],
  );

  const vistas = useMemo(() => sessao.id === correcao.id ? sessao.vistas : [], [sessao.id, sessao.vistas, correcao.id]);
  const replay = sessao.id === correcao.id && sessao.replay;
  const iniciais = useRef(new Set<string>());
  useEffect(() => {
    let assistidas: string[] = [];
    try {
      const valor: unknown = JSON.parse(window.localStorage.getItem(CHAVE_CORRECOES_VISTAS) ?? "[]");
      if (Array.isArray(valor)) assistidas = valor.filter((id): id is string => typeof id === "string");
    } catch { /* armazenamento indisponível ou inválido */ }
    const deveReproduzir = estado === "pronta" && !assistidas.includes(correcao.id);
    const iniciaisDaProva = deveReproduzir || estado === "corrigindo" ? [] : marcasDa(correcao).map((m) => m.k);
    iniciais.current = new Set(iniciaisDaProva); // já vista: aparece pronta, sem animar cada traço
    setSessao({ id: correcao.id, pronto: true, replay: deveReproduzir, vistas: iniciaisDaProva });
    onReplay?.(deveReproduzir, deveReproduzir ? "Lendo a prova" : undefined);
  // Inicializa uma vez por prova; atualizações do polling não reiniciam o replay.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [correcao.id]);
  useEffect(() => {
    if (sessao.id !== correcao.id || !sessao.pronto || !replay) return;
    if (reduzido || marcas.every((m) => vistas.includes(m.k))) {
      try {
        const atuais = JSON.parse(window.localStorage.getItem(CHAVE_CORRECOES_VISTAS) ?? "[]");
        const lista = Array.isArray(atuais) ? atuais.filter((id): id is string => typeof id === "string") : [];
        if (!lista.includes(correcao.id)) window.localStorage.setItem(CHAVE_CORRECOES_VISTAS, JSON.stringify([...lista, correcao.id]));
      } catch { /* armazenamento indisponível */ }
      onReplay?.(false);
      setSessao((s) => ({ ...s, replay: false, vistas: marcas.map((m) => m.k) }));
    }
  }, [correcao.id, marcas, onReplay, reduzido, replay, sessao.id, sessao.pronto, vistas]);
  const naFila = marcas.find((m) => !vistas.includes(m.k));
  const ultimaVista = useMemo(() => {
    for (let i = vistas.length - 1; i >= 0; i--) {
      const m = marcas.find((x) => x.k === vistas[i]);
      if (m) return m;
    }
    return undefined;
  }, [vistas, marcas]);

  // Depende só das chaves: a consulta a cada ~1 s traz objetos novos e não pode reiniciar o relógio.
  const proxima = naFila?.k;
  // texto à mão: a fila espera a caneta terminar de escrever (a duração não depende da proporção da folha)
  const esperar = !ultimaVista
    ? 250
    : ehEscrita(ultimaVista)
      ? (ATRASO + trajetoDa(ultimaVista, 1).duracao) * 1000 + 250
      : RITMO[ultimaVista.tipo];
  const todas = marcas.map((m) => m.k).join("|");
  useEffect(() => {
    if (!sessao.pronto || !proxima) return;
    if (reduzido) {
      setSessao((s) => ({ ...s, vistas: todas.split("|") }));
      return;
    }
    const t = setTimeout(() => setSessao((s) => ({ ...s, vistas: s.vistas.includes(proxima) ? s.vistas : [...s.vistas, proxima] })), esperar);
    return () => clearTimeout(t);
  }, [proxima, esperar, reduzido, todas, sessao.pronto]);

  // Página que o agente está lendo agora ("Lendo a página 2" → 1).
  const lendo = estado === "corrigindo" && /^Lendo/.test(correcao.andamento ?? "")
    ? Math.max(0, Number(/página (\d+)/.exec(correcao.andamento ?? "")?.[1] ?? 1) - 1)
    : null;
  const desenhando = estado === "corrigindo" || (sessao.pronto && !!naFila);
  const canetaSemPosicao = desenhando ? ultimaVista : undefined;
  // a caneta vai ao texto já empurrado para fora de quem colidiu
  const caneta = canetaSemPosicao && { ...canetaSemPosicao, pos: posicoes.get(canetaSemPosicao.k) };
  const paginaDaCaneta = caneta?.pagina ?? lendo ?? 0;

  // A tela acompanha a caneta: a rolagem do usuário tem prioridade por alguns segundos.
  const ultimaRolagemUsuario = useRef(0);
  useEffect(() => {
    const marcar = () => {
      ultimaRolagemUsuario.current = Date.now();
    };
    const teclasDeRolagem = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "];
    const tecla = (e: KeyboardEvent) => {
      if (teclasDeRolagem.includes(e.key)) marcar();
    };
    window.addEventListener("wheel", marcar, { passive: true });
    window.addEventListener("touchmove", marcar, { passive: true });
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("wheel", marcar);
      window.removeEventListener("touchmove", marcar);
      window.removeEventListener("keydown", tecla);
    };
  }, []);

  // Ao passar para a próxima página, rola até ela; dentro da página, rola quando a caneta sai da faixa visível.
  const refsPagina = useRef<(HTMLDivElement | null)[]>([]);
  const paginaAnterior = useRef(paginaDaCaneta);
  const yCaneta = caneta ? yDaMarca(caneta) : null;
  const chaveCaneta = caneta?.k;
  useEffect(() => {
    const mudouPagina = paginaAnterior.current !== paginaDaCaneta;
    paginaAnterior.current = paginaDaCaneta;
    if (!desenhando || yCaneta == null) return;
    const pagina = refsPagina.current[paginaDaCaneta];
    if (!pagina) return;
    const comportamento = reduzido ? "auto" : "smooth";
    if (mudouPagina) {
      pagina.scrollIntoView({ behavior: comportamento, block: "start" });
      return;
    }
    if (Date.now() - ultimaRolagemUsuario.current < 4000) return;
    const rect = pagina.getBoundingClientRect();
    const absoluta = window.scrollY + rect.top + yCaneta * rect.height;
    const naTela = absoluta - window.scrollY;
    const alturaTela = window.innerHeight;
    if (naTela >= alturaTela * 0.25 && naTela <= alturaTela * 0.7) return;
    window.scrollTo({ top: Math.max(0, absoluta - alturaTela * 0.4), behavior: comportamento });
  }, [chaveCaneta, paginaDaCaneta, yCaneta, desenhando, reduzido]);

  const certas = correcao.diagnosticos.filter((d) => d.resultado === "certa").length;
  const legenda = replay
    ? (naFila?.tipo === "leitura" ? "Lendo a prova" : naFila ? `Conferindo a questão ${naFila.q}` : "Corrigindo")
    : estado === "pronta"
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
          // no replay, o marca-texto de uma questão some quando ela começa a ser corrigida (como ao vivo)
          const corrigidas = new Set(marcas.filter((m) => m.tipo !== "leitura" && vistas.includes(m.k)).map((m) => `${m.pagina}-${m.q}`));
          const daPagina = marcas.filter((m) => m.pagina === k && vistas.includes(m.k) && !(replay && m.tipo === "leitura" && corrigidas.has(`${m.pagina}-${m.q}`)));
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
                          transition={{ pathLength: { duration: 0.75, ease: [0.4, 0, 0.3, 1], delay: ATRASO }, opacity: { duration: 0.2 } }}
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
                          transition={{ pathLength: { duration: 0.42, ease: "easeOut", delay: ATRASO }, opacity: { duration: 0.2 } }}
                        />
                      );
                    }
                    if (m.tipo === "bilhete" && m.alvo !== m.linha) {
                      const b = posicoes.get(m.k) ?? lugarDoBilhete(m);
                      return (
                        <motion.path
                          key={`seta-${m.k}`}
                          d={seta([m.alvo[2] * W + W * 0.008, m.alvo[1] * H - H * 0.004], [b.left * W - W * 0.006, (b.top + 0.014) * H])}
                          fill="none" stroke={VERMELHO} strokeWidth={traco * 0.8} strokeLinecap="round" strokeLinejoin="round"
                          initial={anima(m) ? { pathLength: 0 } : false}
                          animate={{ pathLength: 1, opacity: apagada(m.q) ? 0.25 : 1 }}
                          transition={{ pathLength: { duration: 0.35, ease: "easeOut", delay: ATRASO }, opacity: { duration: 0.2 } }}
                        />
                      );
                    }
                    if (m.tipo === "anotacao" && m.sublinha) {
                      const [x0, , x1, y1] = m.sublinha;
                      return (
                        <motion.path
                          key={`sub-${m.k}`}
                          d={ondulado(x0 * W, x1 * W, y1 * H + H * 0.003, H * 0.0035, m.k)}
                          fill="none" stroke={VERMELHO} strokeWidth={traco * 0.75} strokeLinecap="round" strokeLinejoin="round"
                          initial={anima(m) ? { pathLength: 0 } : false}
                          animate={{ pathLength: 1, opacity: apagada(m.q) ? 0.25 : 1 }}
                          transition={{ pathLength: { duration: 0.4, ease: "easeInOut", delay: ATRASO }, opacity: { duration: 0.2 } }}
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
                if (ehEscrita(m)) {
                  // cada linha é revelada da esquerda para a direita no instante em que a caneta passa por ela
                  const b = posicoes.get(m.k) ?? posicaoBase(m);
                  const { linhas } = escritaDa({ ...m, pos: b }, W / H);
                  return (
                    <motion.p
                      key={m.k}
                      className="pointer-events-none absolute font-caneta leading-[1.15]"
                      style={{
                        left: `${b.left * 100}%`, top: `${b.top * 100}%`,
                        fontSize: `${LETRA[m.tipo]}cqw`, color: VERMELHO, rotate: m.tipo === "final" ? "-1deg" : "-2deg",
                        WebkitTextStroke: `0.025em ${VERMELHO}`, letterSpacing: "0.01em",
                        // o papel branco fica em cada linha (abaixo), então só aparece junto com o texto
                        padding: `${MARGEM_DO_PAPEL}cqw 0`,
                      }}
                      animate={{ opacity: apagada(m.q) ? 0.3 : 1 }}
                      transition={{ opacity: { duration: 0.2 } }}
                    >
                      {linhas.map((l, i) => (
                        <motion.span
                          key={i}
                          className="block whitespace-nowrap"
                          style={{
                            width: "max-content", padding: `0 ${MARGEM_DO_PAPEL}cqw`,
                            backgroundColor: "rgba(255, 255, 255, 0.94)", borderRadius: "0.3cqw", boxShadow: "0 1px 3px rgba(0, 0, 0, 0.08)",
                          }}
                          initial={anima(m) ? { clipPath: "inset(0 100% 0 0)" } : false}
                          animate={{ clipPath: "inset(0 0% 0 0)" }}
                          transition={{ clipPath: { duration: l.duracao, ease: "linear", delay: ATRASO + l.inicio } }}
                        >
                          <Letra texto={l.texto} semente={`${m.k}-${i}`} />
                        </motion.span>
                      ))}
                    </motion.p>
                  );
                }
                if (m.tipo === "nota") {
                  return (
                    <motion.div
                      key={m.k}
                      className="pointer-events-none absolute right-[4%] top-[2.5%] grid place-items-center font-caneta"
                      style={{ fontSize: "6.5cqw", color: VERMELHO, rotate: "-8deg", width: "14cqw", height: "10cqw" }}
                      initial={anima(m) ? { opacity: 0, scale: 1.4 } : false}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: "spring", stiffness: 260, damping: 18, delay: ATRASO }}
                    >
                      <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 140 100" aria-hidden>
                        <motion.path
                          d={circuloAMao(70, 50, 64, 40, "nota")}
                          fill="none" stroke={VERMELHO} strokeWidth="3.5" strokeLinecap="round"
                          initial={anima(m) ? { pathLength: 0 } : false}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.7, delay: ATRASO + 0.25 }}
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

              {/* a caneta do agente, com o nome dele ao lado */}
              {desenhando && paginaDaCaneta === k && (
                <Caneta marca={caneta} proporcao={W / H} reduzido={!!reduzido} />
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
          {(estado === "corrigindo" || replay) && <Loader2 size={13} className="animate-spin" />}
          {legenda}
        </span>
      </figcaption>
    </figure>
  );
}
