/**
 * Etapa 4 – montar o roteiro da reprodução na tela (código).
 *
 * O front só executa estes passos. O comportamento "humano" (pausas, releituras,
 * hesitação antes de circular) mora aqui: ajuste os tempos em TEMPO.
 */
import type { Caixa, Diagnostico, Leitura, Passo, QuestaoLida } from "../schemas.ts";

/** O diagnóstico desta questão (o número pode repetir em páginas diferentes). */
export const diagnosticoDa = (q: QuestaoLida, diagnosticos: Diagnostico[]) =>
  diagnosticos.find((d) => d.n === q.n && (d.pagina ?? 0) === (q.pagina ?? 0));

export const TEMPO = {
  irAteLinha: 0.5,
  marcarLinha: 0.55,
  entreLinhas: 0.15,
  hesitarNoErro: 0.9,
  reler: 0.7,
  circular: 0.8,
  escrever: 1.1,
  narrar: 1.4,
};

/**
 * Estima a caixa de um trecho dentro da linha pela proporção de caracteres.
 * Ex.: "− 15" entre o caractere 7 e o 11 de uma linha de 16 → de 44% a 69% da largura.
 */
export function caixaDoTrecho(texto: string, trecho: string | null, caixa: Caixa): Caixa {
  const limpa = (s: string) => s.replace(/\s+/g, "");
  if (!trecho) return caixa;
  const t = limpa(texto);
  const i = t.indexOf(limpa(trecho));
  if (i < 0 || !t.length) return caixa;
  const [x0, y0, x1, y1] = caixa;
  const w = x1 - x0;
  const folga = 0.01;
  return [
    Math.max(0, x0 + (w * i) / t.length - folga),
    y0,
    Math.min(1, x0 + (w * (i + limpa(trecho).length)) / t.length + folga),
    y1,
  ];
}

export function montarRoteiro(leitura: Leitura, diagnosticos: Diagnostico[], resumo: string): Passo[] {
  const passos: Passo[] = [];
  let t = 0;
  const add = (p: Omit<Passo, "t">) => {
    passos.push({ t: +t.toFixed(2), ...p });
    t += p.duracao;
  };

  add({ acao: "narrar", duracao: TEMPO.narrar, tom: "passo", texto: "Vou ler o raciocínio linha por linha, não só a resposta final." });

  for (const q of leitura.questoes) {
    const d = diagnosticoDa(q, diagnosticos);
    const pagina = q.pagina ?? 0;
    add({ acao: "nota", duracao: 0.3, questao: q.n, pagina, texto: `Lendo a questão ${q.n}…` });

    for (const l of q.linhas) {
      add({ acao: "cursor_ir", duracao: TEMPO.irAteLinha, questao: q.n, pagina, linha: l.i, para: [l.caixa[0], (l.caixa[1] + l.caixa[3]) / 2] });
      add({ acao: "marcar", duracao: TEMPO.marcarLinha, questao: q.n, pagina, linha: l.i, caixa: l.caixa });

      if (d?.resultado === "errada" && d.erroLinha === l.i) {
        const alvo = caixaDoTrecho(l.texto, d.trecho, l.caixa);
        add({ acao: "pausar", duracao: TEMPO.hesitarNoErro, questao: q.n, linha: l.i });
        add({ acao: "reler", duracao: TEMPO.reler, questao: q.n, pagina, linha: l.i, caixa: l.caixa });
        add({ acao: "circular", duracao: TEMPO.circular, questao: q.n, pagina, linha: l.i, caixa: alvo });
        if (d.bilhete) add({ acao: "escrever", duracao: TEMPO.escrever, questao: q.n, pagina, linha: l.i, caixa: alvo, texto: d.bilhete });
        add({ acao: "narrar", duracao: TEMPO.narrar, tom: "erro", questao: q.n, pagina, texto: d.explicacao });
      } else {
        t += TEMPO.entreLinhas;
      }
    }

    if (d?.resultado === "certa" && q.linhas.length) {
      const ultima = q.linhas[q.linhas.length - 1];
      add({ acao: "certo", duracao: 0.5, questao: q.n, pagina, linha: ultima.i, caixa: ultima.caixa });
      add({ acao: "narrar", duracao: TEMPO.narrar, tom: "ok", questao: q.n, pagina, texto: d.explicacao || `Questão ${q.n} está certa.` });
    }
  }

  if (resumo) add({ acao: "narrar", duracao: TEMPO.narrar, tom: "insight", texto: resumo });
  return passos;
}
