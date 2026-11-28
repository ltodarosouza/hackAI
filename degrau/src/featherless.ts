/** Cliente do OpenRouter (API no formato da OpenAI) e utilitários de JSON. */
import fs from "node:fs/promises";
import OpenAI from "openai";
import { jsonrepair } from "jsonrepair";
import { OPENROUTER_API_KEY, OPENROUTER_BASE_URL, OPENROUTER_ORDENAR } from "./config.ts";

let _cliente: OpenAI | null = null;

export function cliente(): OpenAI {
  if (!_cliente) {
    if (!OPENROUTER_API_KEY) throw new Error("Defina OPENROUTER_API_KEY no arquivo .env (veja .env.example).");
    _cliente = new OpenAI({ baseURL: OPENROUTER_BASE_URL, apiKey: OPENROUTER_API_KEY });
  }
  return _cliente;
}

export async function imagemDataUrl(caminho: string): Promise<string> {
  const tipo = caminho.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
  return `data:${tipo};base64,${(await fs.readFile(caminho)).toString("base64")}`;
}

type ParteUsuario = OpenAI.Chat.Completions.ChatCompletionContentPart;
export type Raciocinio = "low" | "medium" | "high";

export class ErroRespostaIA extends Error {
  readonly motivo: string;

  constructor(motivo: string, public bruto: string) {
    super("A IA devolveu uma resposta que não consegui ler. Tente de novo.");
    this.name = "ErroRespostaIA";
    this.motivo = motivo;
  }
}

/** Lê e valida a primeira escolha devolvida pela API. */
export function lerEscolha(resp: unknown): string {
  const escolha = (resp as any)?.choices?.[0];
  const bruto = JSON.stringify(resp);
  if (!escolha) {
    throw new ErroRespostaIA("resposta da API sem choices", bruto ?? "");
  }
  const conteudo = escolha?.message?.content;
  if (escolha?.finish_reason === "length") throw new ErroRespostaIA("resposta cortada (max_tokens)", conteudo ?? "");
  if (conteudo == null || conteudo === "") throw new ErroRespostaIA("resposta vazia", bruto ?? "");
  return conteudo as string;
}

/** Uma chamada simples. `usuario` pode ser texto ou uma lista de partes (texto + imagem). */
export async function conversar(
  modelo: string,
  sistema: string,
  usuario: string | ParteUsuario[],
  maxTokens = 8000,
  opcoes: { json?: boolean; raciocinio?: Raciocinio } = {},
): Promise<string> {
  const resp = await cliente().chat.completions.create({
    model: modelo,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: sistema },
      { role: "user", content: usuario },
    ],
    ...(opcoes.json ? { response_format: { type: "json_object" as const } } : {}),
    // O raciocínio conta dentro de max_tokens: sem limite, ele pode comer a resposta toda.
    ...(opcoes.raciocinio ? { reasoning: { effort: opcoes.raciocinio } } : {}),
    // OpenRouter: o provedor mais rápido do modelo, com fallback automático; só provedores que aceitam os parâmetros enviados.
    provider: { sort: OPENROUTER_ORDENAR, require_parameters: true },
  } as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming);
  return lerEscolha(resp);
}

/** Verifica se o primeiro objeto/lista JSON fecha fora de uma string. */
export function jsonCompleto(texto: string): boolean {
  const inicio = texto.search(/[\[{]/);
  if (inicio === -1) return false;

  let profundidade = 0;
  let emString = false;
  let escape = false;
  for (let i = inicio; i < texto.length; i++) {
    const caractere = texto[i];
    if (emString) {
      if (escape) escape = false;
      else if (caractere === "\\") escape = true;
      else if (caractere === '"') emString = false;
      continue;
    }
    if (caractere === '"') emString = true;
    else if (caractere === "{" || caractere === "[") profundidade++;
    else if (caractere === "}" || caractere === "]") {
      profundidade--;
      if (profundidade < 0) return false;
      if (profundidade === 0) return true;
    }
  }
  return false;
}

/** Heurística de truncamento tolerante a aspas internas sem escape. */
export function pareceCortado(texto: string): boolean {
  const fim = texto.trimEnd();
  if (jsonCompleto(texto)) return false;
  if (!fim || !/[}\]]$/.test(fim)) return true;

  let aspas = 0;
  for (let i = 0; i < texto.length; i++) {
    if (texto[i] !== '"') continue;
    let barras = 0;
    for (let j = i - 1; j >= 0 && texto[j] === "\\"; j--) barras++;
    if (barras % 2 === 0) aspas++;
  }
  return aspas % 2 === 0;
}

/** Pega o primeiro objeto/lista JSON da resposta (tolera ```json ... ``` e texto em volta). */
export function extrairJson(texto: string): any {
  const limpo = texto.replace(/<\|[^|>]*\|>/g, "");
  const blocoCodigo = limpo.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const fonte = blocoCodigo ? blocoCodigo[1] : limpo;
  const inicios = [fonte.indexOf("{"), fonte.indexOf("[")].filter((i) => i !== -1);
  if (!inicios.length) throw new ErroRespostaIA("Nenhum JSON na resposta", texto);
  const inicio = Math.min(...inicios);
  if (pareceCortado(fonte.slice(inicio))) {
    throw new ErroRespostaIA("JSON incompleto (resposta cortada)", texto);
  }
  const fim = Math.max(fonte.lastIndexOf("}"), fonte.lastIndexOf("]"));
  const bloco = fonte.slice(inicio, fim >= inicio ? fim + 1 : undefined);
  try {
    return JSON.parse(bloco);
  } catch (erro) {
    try {
      return JSON.parse(jsonrepair(bloco));
    } catch {
      const motivo = erro instanceof Error ? erro.message : String(erro);
      throw new ErroRespostaIA("JSON inválido: " + motivo, texto);
    }
  }
}

export async function pedirJson<T>(nome: string, chamar: () => Promise<string>, tentativas = 2): Promise<any> {
  for (let i = 1; i <= tentativas; i++) {
    try {
      return extrairJson(await chamar());
    } catch (erro) {
      if (!(erro instanceof ErroRespostaIA)) throw erro;
      console.error(`[${nome}] resposta da IA ilegível (tentativa ${i}/${tentativas}): ${erro.motivo}`);
      // DEGRAU_LOG_RESPOSTAS=1 habilita o log da resposta crua para depuração.
      if (process.env.DEGRAU_LOG_RESPOSTAS === "1") {
        console.error(`--- resposta crua ---\n${erro.bruto.slice(0, 6000)}\n---`);
      }
      if (i === tentativas) throw erro;
    }
  }
  throw new Error("Nenhuma tentativa configurada para pedir JSON.");
}
