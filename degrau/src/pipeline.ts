/** Junta as etapas: foto → CorrecaoProva (salva em data/resultados/<id>.json). */
import fs from "node:fs/promises";
import path from "node:path";
import { PASTA_RESULTADOS } from "./config.ts";
import { maisBaixo, tituloDegrau, type DegrauId } from "./escada.ts";
import { conferir } from "./etapas/conferirConta.ts";
import { diagnosticar } from "./etapas/diagnosticar.ts";
import { ler } from "./etapas/ler.ts";
import { preparar } from "./etapas/preparar.ts";
import { montarRoteiro } from "./etapas/roteiro.ts";
import { CorrecaoProva, type Diagnostico, type Imagem, type Leitura } from "./schemas.ts";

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

/**
 * Etapas 1 a 4 a partir da imagem já preparada (etapa 0) em `caminho`.
 * Se falhar, apaga o arquivo local (a imagem continua no armazém, se houver).
 */
export async function corrigirImagem(caminho: string, imagem: Imagem, id: string, aluno?: string, progresso: Progresso = () => {}) {
  return comLimpeza(caminho, async () => {
    progresso("ler");
    const leitura = await ler(caminho, imagem.largura, imagem.altura);

    const correcao = await analisarLeitura(id, leitura, imagem, aluno, progresso);
    await fs.writeFile(path.join(PASTA_RESULTADOS, `${id}.json`), JSON.stringify(correcao, null, 2));
    progresso("pronto");
    return correcao;
  });
}

/** Pipeline completo: foto → etapas 0 a 4 → JSON salvo. */
export async function corrigirProva(foto: string | Buffer, id: string, aluno?: string, progresso: Progresso = () => {}) {
  progresso("preparar");
  const { caminho, imagem } = await preparar(foto, PASTA_RESULTADOS, id);
  return corrigirImagem(caminho, imagem, id, aluno, progresso);
}

const base = (imagem: Imagem, id: string, aluno: string | undefined) => ({
  id,
  aluno: aluno ?? id,
  imagem,
  leitura: { aluno: null, questoes: [], modelo: "" },
  conferencias: [],
  diagnosticos: [],
  degrau: null,
  roteiro: [],
});

/** Prova recém-recebida, enquanto a IA ainda corrige. Sem `pendente`: não é erro. */
export function provaProcessando(imagem: Imagem, id: string, aluno: string | undefined) {
  return CorrecaoProva.parse({ ...base(imagem, id, aluno), resumo: "A IA está corrigindo esta prova.", processando: true });
}

/**
 * Quando a correção falha (ex.: sem FEATHERLESS_API_KEY), a foto ainda entra na plataforma:
 * uma prova vazia marcada como pendente, para corrigir depois.
 */
export function provaPendente(imagem: Imagem, id: string, aluno: string | undefined, motivo: string) {
  return CorrecaoProva.parse({ ...base(imagem, id, aluno), resumo: "Foto recebida. A correção ainda não rodou.", pendente: motivo });
}
