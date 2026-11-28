/** Junta as etapas: foto → CorrecaoProva (salva em data/resultados/<id>.json). */
import fs from "node:fs/promises";
import path from "node:path";
import { PASTA_RESULTADOS } from "./config.ts";
import { maisBaixo, tituloDegrau, type DegrauId } from "./escada.ts";
import { conferir } from "./etapas/conferirConta.ts";
import { diagnosticar } from "./etapas/diagnosticar.ts";
import { ler } from "./etapas/ler.ts";
import { preparar } from "./etapas/preparar.ts";
import { diagnosticoDa, montarRoteiro } from "./etapas/roteiro.ts";
import { CorrecaoProva, type Conferencia, type Diagnostico, type Imagem, type Leitura } from "./schemas.ts";

export type Progresso = (etapa: string, detalhe?: string) => void;

export async function comLimpeza<T>(caminho: string, passo: () => Promise<T>): Promise<T> {
  try {
    return await passo();
  } catch (e) {
    await fs.rm(caminho, { force: true });
    throw e;
  }
}

export function resumir(diagnosticos: Diagnostico[]): { degrau: DegrauId | null; resumo: string } {
  const degrau = maisBaixo(diagnosticos.map((d) => d.degrau));
  const erradas = diagnosticos.filter((d) => d.resultado === "errada");
  const quantidade = `${erradas.length} ${erradas.length === 1 ? "questão" : "questões"}`;
  const resumo = degrau
    ? `Errou ${quantidade}. O degrau que quebrou é ${tituloDegrau(degrau).titulo}, do ${tituloDegrau(degrau).ano}.`
    : erradas.length > 0
      ? `Errou ${quantidade}, mas não deu para apontar o degrau com certeza.`
      : "Acertou tudo. Pode avançar.";
  return { degrau, resumo };
}

/** Etapas 2 a 4, a partir de uma leitura (útil para testar sem o modelo de visão). */
export async function analisarLeitura(id: string, leitura: Leitura, imagem: CorrecaoProva["imagem"], aluno?: string, progresso: Progresso = () => {}) {
  if (leitura.questoes.length === 0) {
    throw new Error("Não achei nenhuma questão nesta foto. Tire outra foto com a prova inteira, reta e bem iluminada.");
  }

  const conferencias = leitura.questoes.map(conferir);
  progresso("conferir", conferencias.map((c) => `Q${c.n}: ${c.status}`).join(", "));

  const diagnosticos: Diagnostico[] = [];
  for (const [i, q] of leitura.questoes.entries()) {
    progresso("diagnosticar", `questão ${q.n}`);
    diagnosticos.push(await diagnosticar(q, conferencias[i]));
  }

  const { degrau, resumo } = resumir(diagnosticos);

  return CorrecaoProva.parse({
    id,
    aluno: aluno ?? leitura.aluno ?? id,
    imagem,
    leitura,
    conferencias,
    diagnosticos,
    degrau,
    resumo,
    roteiro: montarRoteiro(leitura, diagnosticos, resumo),
  });
}

/** Pipeline completo: foto → etapas 0 a 4 → JSON salvo. */
export async function corrigirProva(foto: string | Buffer, id: string, aluno?: string, progresso: Progresso = () => {}) {
  progresso("preparar");
  const { caminho, imagem } = await preparar(foto, PASTA_RESULTADOS, id);

  return comLimpeza(caminho, async () => {
    progresso("ler");
    const leitura = await ler(caminho, imagem.largura, imagem.altura);

    const correcao = await analisarLeitura(id, leitura, imagem, aluno, progresso);
    await fs.writeFile(path.join(PASTA_RESULTADOS, `${id}.json`), JSON.stringify(correcao, null, 2));
    progresso("pronto");
    return correcao;
  });
}

/**
 * Quando a correção falha (ex.: sem OPENROUTER_API_KEY), a foto ainda entra na plataforma:
 * salva a imagem preparada e uma prova vazia marcada como pendente, para corrigir depois.
 */
export async function provaPendente(foto: string | Buffer, id: string, aluno: string | undefined, motivo: string) {
  const { imagem } = await preparar(foto, PASTA_RESULTADOS, id);
  return CorrecaoProva.parse({
    id,
    aluno: aluno ?? id,
    imagem,
    leitura: { aluno: null, questoes: [], modelo: "" },
    conferencias: [],
    diagnosticos: [],
    degrau: null,
    resumo: "Foto recebida. A correção ainda não rodou.",
    roteiro: [],
    pendente: motivo,
  });
}

// ===========================================================================
// Correção ao vivo: a prova é salva logo que chega, e cada avanço do agente
// (página lida, questão conferida) é publicado para a tela desenhar na hora.
// ===========================================================================

export type Pagina = { caminho: string; imagem: Imagem };

/** Nome do arquivo da página k: a primeira mantém o nome antigo (<id>.jpg). */
export const idDaPagina = (id: string, k: number) => (k === 0 ? id : `${id}-p${k + 1}`);

/** Etapa 0 para todas as fotos da prova (rápido, sem IA). */
export function prepararPaginas(fotos: Buffer[], id: string): Promise<Pagina[]> {
  return Promise.all(fotos.map((f, k) => preparar(f, PASTA_RESULTADOS, idDaPagina(id, k))));
}

/** A prova como ela fica no instante em que chega: fotos prontas, nada corrigido ainda. */
export function provaEmCorrecao(id: string, paginas: Pagina[], aluno?: string): CorrecaoProva {
  return CorrecaoProva.parse({
    id,
    aluno: aluno ?? id,
    imagem: paginas[0].imagem,
    paginas: paginas.map((p) => p.imagem),
    leitura: { aluno: null, questoes: [], modelo: "" },
    conferencias: [],
    diagnosticos: [],
    degrau: null,
    resumo: "",
    roteiro: [],
    estado: "corrigindo",
    andamento: "Preparando a correção",
  });
}

/** Só os campos que a correção preenche; o vínculo (aluno, turma) não é tocado. */
export type AvancoCorrecao = Pick<CorrecaoProva, "leitura" | "conferencias" | "diagnosticos" | "degrau" | "resumo" | "roteiro"> &
  Partial<Pick<CorrecaoProva, "estado" | "andamento" | "pendente">>;

/**
 * Etapas 1 a 4, publicando cada avanço. As páginas são lidas em sequência; os diagnósticos das
 * questões de uma página rodam em paralelo (o OpenRouter aguenta) e cada um aparece assim que fica pronto.
 */
export async function corrigirAoVivo(paginas: Pagina[], publicar: (a: AvancoCorrecao) => Promise<void>, progresso: Progresso = () => {}) {
  const leitura: Leitura = { aluno: null, questoes: [], modelo: "" };
  const conferencias: Conferencia[] = [];
  const diagnosticos: Diagnostico[] = [];
  const agora = (andamento: string, extra: Partial<AvancoCorrecao> = {}): AvancoCorrecao => ({
    leitura: { ...leitura, questoes: [...leitura.questoes] },
    conferencias: [...conferencias],
    diagnosticos: [...diagnosticos],
    degrau: null,
    resumo: "",
    roteiro: montarRoteiro(leitura, diagnosticos, ""),
    estado: "corrigindo",
    andamento,
    ...extra,
  });
  const nomePagina = (k: number) => (paginas.length > 1 ? `a página ${k + 1}` : "a prova");

  for (const [k, p] of paginas.entries()) {
    progresso("ler", `página ${k + 1}`);
    await publicar(agora(`Lendo ${nomePagina(k)}`));
    const lida = await ler(p.caminho, p.imagem.largura, p.imagem.altura);
    leitura.modelo ||= lida.modelo;
    leitura.aluno ??= lida.aluno;
    const questoes = lida.questoes.map((q) => ({ ...q, pagina: k }));
    leitura.questoes.push(...questoes);

    const confs = questoes.map((q) => conferir(q));
    conferencias.push(...confs);
    await publicar(agora(questoes.length > 1 ? `Conferindo ${questoes.length} questões` : `Conferindo a questão ${questoes[0]?.n ?? ""}`));
    await Promise.all(questoes.map(async (q, i) => {
      progresso("diagnosticar", `página ${k + 1}, questão ${q.n}`);
      diagnosticos.push({ ...(await diagnosticar(q, confs[i])), pagina: k });
      await publicar(agora(`Questão ${q.n} conferida`));
    }));
  }

  if (leitura.questoes.length === 0) {
    throw new Error("Não achei nenhuma questão nestas fotos. Tire outra foto com a prova inteira, reta e bem iluminada.");
  }
  // um diagnóstico por questão, na ordem da leitura
  const ordenados = leitura.questoes.map((q) => diagnosticoDa(q, diagnosticos)).filter((d): d is Diagnostico => !!d);
  const { degrau, resumo } = resumir(ordenados);
  await publicar({
    ...agora("Correção pronta"),
    diagnosticos: ordenados,
    degrau,
    resumo,
    roteiro: montarRoteiro(leitura, ordenados, resumo),
    estado: "pronta",
  });
  progresso("pronto");
}
