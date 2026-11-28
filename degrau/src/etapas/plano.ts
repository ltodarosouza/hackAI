/** Plano de aulas – escreve o roteiro de cada aula da cascata (modelo de raciocínio). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MODELO_PLANO, RACIOCINIO_TEXTO } from "../config.ts";
import { conversar, ErroRespostaIA, pedirJson } from "../featherless.ts";
import { ConteudoAula, type PedidoPlano } from "../schemas.ts";

const PROMPT = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../prompts/plano.md"), "utf8");

type Chamar = (sistema: string, usuario: string) => Promise<string>;

// Sem { json: true }: o Qwen da Featherless recusa response_format com 400. O JSON sai do texto (pedirJson).
// O limite inclui o raciocínio do modelo; 16 mil dá folga ao plano de 4 a 8 aulas (~6 mil tokens).
const chamarModelo: Chamar = (sistema, usuario) => conversar(MODELO_PLANO, sistema, usuario, 16000, { raciocinio: RACIOCINIO_TEXTO });

const textos = (v: unknown) =>
  (Array.isArray(v) ? v : [])
    .map((x) => String(x ?? "").trim())
    .filter(Boolean);

/**
 * Confere a resposta do modelo contra o pedido: uma entrada por aula, na
 * mesma ordem, retomadas só das lacunas daquela aula, formato de ConteudoAula.
 */
export function normalizarPlano(bruto: any, pedido: PedidoPlano): Record<string, ConteudoAula> {
  const lista: any[] = Array.isArray(bruto?.aulas) ? bruto.aulas : Array.isArray(bruto) ? bruto : [];
  const saida: Record<string, ConteudoAula> = {};

  for (const a of pedido.aulas) {
    const b = lista.find((x) => x?.aula === a.aula) ?? lista[a.ordem - 1];
    if (!b) throw new ErroRespostaIA(`faltou a aula ${a.aula}`, JSON.stringify(bruto).slice(0, 4000));

    const lacunas = new Set(a.retomadas.map((r) => r.skill));
    const assuntos = new Set([...lacunas, a.aula]);

    const momentos = (Array.isArray(b.momentos) ? b.momentos : [])
      .map((m: any) => ({
        nome: String(m?.nome ?? "").trim(),
        minutos: Math.round(Number(m?.minutos)),
        descricao: String(m?.descricao ?? "").trim(),
        // só aceita retomada de uma lacuna desta aula
        ...(lacunas.has(m?.retomada) ? { retomada: m.retomada as string } : {}),
      }))
      .filter((m: { nome: string; minutos: number; descricao: string }) => m.nome && m.descricao && m.minutos > 0);

    const errosEsperados = (Array.isArray(b.errosEsperados) ? b.errosEsperados : [])
      .map((e: any) => ({ skill: String(e?.skill ?? ""), erro: String(e?.erro ?? "").trim() }))
      .filter((e: { skill: string; erro: string }) => assuntos.has(e.skill) && e.erro)
      .slice(0, 4);

    const conteudo = ConteudoAula.safeParse({
      aula: a.aula,
      titulo: String(b.titulo ?? a.nome).trim() || a.nome,
      porQue: String(b.porQue ?? b.por_que ?? "").trim(),
      objetivo: String(b.objetivo ?? "").trim(),
      momentos,
      errosEsperados,
      checagem: textos(b.checagem).slice(0, 4),
      preparo: textos(b.preparo).slice(0, 4),
    });
    if (!conteudo.success) {
      throw new ErroRespostaIA(`aula ${a.aula} fora do formato: ${conteudo.error.issues[0]?.message ?? ""}`, JSON.stringify(b).slice(0, 4000));
    }
    saida[a.aula] = conteudo.data;
  }
  return saida;
}

/** De onde vem cada erro, segundo o diagnóstico da turma: uma linha por lacuna, só as que o plano retoma. */
function origens(pedido: PedidoPlano) {
  const d = pedido.diagnostico;
  if (!d) return "";
  const noPlano = new Set(pedido.aulas.flatMap((a) => [...a.retomadas.map((r) => r.skill), a.aula]));
  const linhas = d.padroes
    .filter((p) => noPlano.has(p.skill) && (p.deOndeVem || p.oQueErram))
    .map((p) => `- ${p.skill}: ${[p.oQueErram, p.deOndeVem].filter(Boolean).join(" ")}`);
  const resumo = d.resumo ? `${d.resumo}\n` : "";
  return resumo || linhas.length ? "\n\nDiagnóstico da turma (de onde vem cada erro):\n" + resumo + linhas.join("\n") : "";
}

/** Pede o roteiro das aulas ao modelo; repete uma vez se a resposta vier fora do formato. */
export async function montarPlano(pedido: PedidoPlano, chamar: Chamar = chamarModelo, tentativas = 2) {
  const usuario =
    `Turma ${pedido.turma} · ${pedido.prova} · ${pedido.corrigidos} de ${pedido.totalAlunos} provas corrigidas.\n` +
    `Cada aula tem ${pedido.minutosPorAula} minutos.\n\n` +
    "Aulas, já na ordem:\n" +
    JSON.stringify(pedido.aulas, null, 2) +
    origens(pedido);

  for (let i = 1; i <= tentativas; i++) {
    try {
      const bruto = await pedirJson("plano", () => chamar(PROMPT, usuario));
      return normalizarPlano(bruto, pedido);
    } catch (erro) {
      if (!(erro instanceof ErroRespostaIA) || i === tentativas) throw erro;
      console.error(`[plano] resposta fora do formato (tentativa ${i}/${tentativas}): ${erro.motivo}`);
    }
  }
  throw new Error("Nenhuma tentativa configurada para o plano.");
}
