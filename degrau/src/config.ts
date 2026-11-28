/**
 * Configuração central: modelos, chaves e caminhos.
 * Para trocar um modelo, mude só aqui (ou defina a variável de ambiente no .env).
 */
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(RAIZ, ".env"), quiet: true });

// ---------------------------------------------------------------------------
// Featherless (API no formato da OpenAI)
// ---------------------------------------------------------------------------
export const FEATHERLESS_BASE_URL = process.env.FEATHERLESS_BASE_URL ?? "https://api.featherless.ai/v1";
export const FEATHERLESS_API_KEY = process.env.FEATHERLESS_API_KEY ?? "";

// ---------------------------------------------------------------------------
// Modelos (todos na Featherless)
// ---------------------------------------------------------------------------
/** Etapa 1 – ler a prova: transcrição literal + caixa de cada linha.
 *  Maior e mais novo multimodal da Featherless (features.image_input = true). */
export const MODELO_VISAO = process.env.DEGRAU_MODELO_VISAO ?? "moonshotai/Kimi-K3.1-Pro";

/** Etapa 2b – explicar o erro e escolher o degrau. Maior modelo de texto da Featherless. */
export const MODELO_RACIOCINIO = process.env.DEGRAU_MODELO_RACIOCINIO ?? "Qwen/Qwen3.8-2.4T-A95B";

/** Plano de aulas – escreve o roteiro de cada aula da cascata. Mesmo modelo de raciocínio por padrão. */
export const MODELO_PLANO = process.env.DEGRAU_MODELO_PLANO ?? MODELO_RACIOCINIO;

/**
 * Esforço de raciocínio dos agentes de texto (plano e diagnóstico). O Qwen não deixa desligar o
 * raciocínio, e ele conta no limite de tokens: no padrão, chegou a gastar os 12 mil tokens só
 * pensando e o JSON do plano saiu cortado. Com "low" o plano sai inteiro em ~30 s.
 */
export const RACIOCINIO_TEXTO = (["low", "medium", "high"] as const).find((v) => v === process.env.DEGRAU_RACIOCINIO_TEXTO) ?? "low";

/** Diagnóstico da turma – lê os padrões de erro da turma inteira. Mesmo modelo de raciocínio por padrão. */
export const MODELO_DIAGNOSTICO = process.env.DEGRAU_MODELO_DIAGNOSTICO ?? MODELO_RACIOCINIO;

/** Opcional – narração em voz. */
export const MODELO_VOZ = process.env.DEGRAU_MODELO_VOZ ?? "hexgrad/Kokoro-82M";

/** Alternativas para comparar no teste de visão (npm run testar-visao). */
export const CANDIDATOS_VISAO = [
  "moonshotai/Kimi-K3.1-Pro",
  "moonshotai/Kimi-K3",
  "Qwen/Qwen3.8-27B",
  "google/gemma-4-31B-it",
];

// ---------------------------------------------------------------------------
// Imagem e pastas
// ---------------------------------------------------------------------------
/** Etapa 0: tamanho da imagem usada pelo modelo E pela tela. */
export const LADO_MAIOR_PX = 2000;
export const PASTA_PROVAS = path.join(RAIZ, "data", "provas"); //       fotos originais
/** Raiz dos dados salvos (local). Na Vercel sem Blob, cai em /tmp. Os testes trocam com DEGRAU_PASTA_DADOS. */
export const PASTA_DADOS = process.env.DEGRAU_PASTA_DADOS
  ?? (process.env.VERCEL ? path.join(os.tmpdir(), "degrau-dados") : path.join(RAIZ, "data"));
export const PASTA_RESULTADOS = path.join(PASTA_DADOS, "resultados"); // imagens tratadas + JSON das provas
// Cadastro (turmas, alunos, avaliações) fica em PASTA_DADOS/cadastro, ou no Blob com o mesmo caminho.
export const PASTA_EXEMPLOS = path.join(RAIZ, "data", "exemplos"); //     JSON de exemplo para o front
export const PORTA = Number(process.env.PORT ?? 8787);
