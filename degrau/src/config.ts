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
// OpenRouter (API no formato da OpenAI)
// ---------------------------------------------------------------------------
export const OPENROUTER_BASE_URL = process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";
export const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY ?? "";
/** Como o OpenRouter escolhe o provedor de cada modelo: "throughput" (o mais rápido), "latency" ou "price". */
export const OPENROUTER_ORDENAR = process.env.DEGRAU_PROVEDOR_ORDEM ?? "throughput";

// ---------------------------------------------------------------------------
// Modelos (todos no OpenRouter — os mesmos que rodavam na Featherless)
// ---------------------------------------------------------------------------
/** Etapa 1 – ler a prova: transcrição literal + caixa de cada linha.
 *  Multimodal (aceita imagem). */
export const MODELO_VISAO = process.env.DEGRAU_MODELO_VISAO ?? "moonshotai/kimi-k3.1-pro";

/** Etapa 2b – explicar o erro e escolher o degrau. Para algo mais rápido, teste DEGRAU_MODELO_RACIOCINIO=z-ai/glm-5.3. */
export const MODELO_RACIOCINIO = process.env.DEGRAU_MODELO_RACIOCINIO ?? "qwen/qwen3.8-2.4t-a95b";

/** Plano de aulas – escreve o roteiro de cada aula da cascata. Mesmo modelo de raciocínio por padrão. */
export const MODELO_PLANO = process.env.DEGRAU_MODELO_PLANO ?? MODELO_RACIOCINIO;

/**
 * Esforço de raciocínio dos agentes de texto (plano e diagnóstico). O Qwen não deixa desligar o
 * raciocínio, e ele conta no limite de tokens: no padrão, chegou a gastar os 12 mil tokens só
 * pensando e o JSON do plano saiu cortado. Com "low" o plano sai inteiro em ~30 s.
 */
export const RACIOCINIO_TEXTO = (["low", "medium", "high"] as const).find((v) => v === process.env.DEGRAU_RACIOCINIO_TEXTO) ?? "low";

/** Esforço de raciocínio do modelo de visão na leitura. Transcrever não pede muito raciocínio, e é a etapa mais lenta. */
export const RACIOCINIO_VISAO = (["low", "medium", "high"] as const).find((v) => v === process.env.DEGRAU_RACIOCINIO_VISAO) ?? "low";

/** Diagnóstico da turma – lê os padrões de erro da turma inteira. Mesmo modelo de raciocínio por padrão. */
export const MODELO_DIAGNOSTICO = process.env.DEGRAU_MODELO_DIAGNOSTICO ?? MODELO_RACIOCINIO;

/** Opcional – narração em voz. */
export const MODELO_VOZ = process.env.DEGRAU_MODELO_VOZ ?? "hexgrad/Kokoro-82M";

/** Alternativas para comparar no teste de visão (npm run testar-visao). */
export const CANDIDATOS_VISAO = [
  "moonshotai/kimi-k3.1-pro",
  "google/gemini-3.8-flash",
  "z-ai/glm-5.3-flashx",
  "qwen/qwen3.8-27b",
];

// ---------------------------------------------------------------------------
// Imagem e pastas
// ---------------------------------------------------------------------------
/** Etapa 0: tamanho da imagem usada pelo modelo E pela tela. */
export const LADO_MAIOR_PX = 2000;
export const PASTA_PROVAS = path.join(RAIZ, "data", "provas"); //       fotos originais
/** Raiz dos dados salvos (local). Na Vercel, cai em /tmp. Os testes trocam com DEGRAU_PASTA_DADOS. */
export const PASTA_DADOS = process.env.DEGRAU_PASTA_DADOS
  ?? (process.env.VERCEL ? path.join(os.tmpdir(), "degrau-dados") : path.join(RAIZ, "data"));
export const PASTA_RESULTADOS = path.join(PASTA_DADOS, "resultados"); // imagens tratadas + JSON das provas
// Cadastro (turmas, alunos, avaliações) fica em PASTA_DADOS/cadastro.
export const PASTA_EXEMPLOS = path.join(RAIZ, "data", "exemplos"); //     JSON de exemplo para o front
export const PORTA = Number(process.env.PORT ?? 8787);
