/** Diagnóstico da turma – lê os padrões de erro da turma inteira (modelo de raciocínio). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MODELO_DIAGNOSTICO, RACIOCINIO_TEXTO } from "../config.ts";
import { conversar, ErroRespostaIA, pedirJson } from "../featherless.ts";
import { DiagnosticoTurma, type PadraoTurma, type PedidoDiagnostico } from "../schemas.ts";

const PROMPT = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../prompts/diagnostico-turma.md"), "utf8");

type Chamar = (sistema: string, usuario: string) => Promise<string>;

// Sem { json: true }: o Qwen da Featherless recusa response_format com 400. O JSON sai do texto (pedirJson).
// O limite inclui o raciocínio do modelo (veja RACIOCINIO_TEXTO em config.ts).
const chamarModelo: Chamar = (sistema, usuario) => conversar(MODELO_DIAGNOSTICO, sistema, usuario, 10000, { raciocinio: RACIOCINIO_TEXTO });

const txt = (v: unknown) => String(v ?? "").trim();
/** compara trechos ignorando espaços e o tipo de sinal de menos */
const comparavel = (s: string) => s.replace(/[−–]/g, "-").replace(/\s+/g, "");

/**
 * Confere a resposta do modelo contra o pedido: só habilidades que vieram no
 * pedido, números copiados do pedido (nunca do modelo) e evidências que são
 * trechos reais da prova.
 */
export function normalizarDiagnostico(bruto: any, pedido: PedidoDiagnostico): DiagnosticoTurma {
  const lista: any[] = Array.isArray(bruto?.padroes) ? bruto.padroes : [];
  const porSkill = new Map(pedido.lacunas.map((l) => [l.skill, l]));
  const vistos = new Set<string>();
  const padroes: PadraoTurma[] = [];

  for (const b of lista) {
    const l = porSkill.get(txt(b?.skill));
    if (!l || vistos.has(l.skill)) continue;
    vistos.add(l.skill);

    const reais = new Map(l.erros.map((e) => [comparavel(e), e]));
    const evidencias = [
      ...new Set(
        (Array.isArray(b.evidencias) ? b.evidencias : [])
          .map((e: unknown) => reais.get(comparavel(txt(e))))
          .filter((e: string | undefined): e is string => !!e),
      ),
    ] as string[];

    padroes.push({
      skill: l.skill,
      nome: l.nome,
      bncc: l.bncc,
      serie: l.serie,
      atual: l.atual,
      alunos: l.alunos,
      tocaram: l.tocaram,
      questoes: l.questoes,
      titulo: txt(b.titulo) || l.nome,
      oQueErram: txt(b.oQueErram ?? b.o_que_erram),
      deOndeVem: txt(b.deOndeVem ?? b.de_onde_vem),
      impacto: txt(b.impacto),
      // o modelo parafraseou: mostra os trechos reais mesmo assim
      evidencias: (evidencias.length ? evidencias : l.erros).slice(0, 3),
    });
    if (padroes.length === 4) break;
  }
  if (!padroes.length) throw new ErroRespostaIA("nenhum padrão com habilidade do pedido", JSON.stringify(bruto).slice(0, 4000));

  const diagnostico = DiagnosticoTurma.safeParse({
    manchete: txt(bruto?.manchete),
    resumo: txt(bruto?.resumo),
    prioridade: txt(bruto?.prioridade),
    padroes,
  });
  if (!diagnostico.success) {
    const p = diagnostico.error.issues[0];
    throw new ErroRespostaIA(`diagnóstico fora do formato: ${p?.path.join(".")} ${p?.message ?? ""}`, JSON.stringify(bruto).slice(0, 4000));
  }
  return diagnostico.data;
}

/** Pede o diagnóstico da turma ao modelo; repete uma vez se a resposta vier fora do formato. */
export async function montarDiagnostico(pedido: PedidoDiagnostico, chamar: Chamar = chamarModelo, tentativas = 2) {
  const { lacuna, lapso, domina } = pedido.perfis;
  const usuario =
    `Turma ${pedido.turma} · ${pedido.prova} · ${pedido.corrigidos} de ${pedido.totalAlunos} provas corrigidas.\n` +
    `${lacuna} alunos travaram numa habilidade, ${lapso} erraram sem um padrão que se repete, ${domina} acertaram tudo.\n\n` +
    "Resultado por questão:\n" +
    JSON.stringify(pedido.questoes, null, 2) +
    "\n\nHabilidades em que a turma errou (da que mais trava para a que menos trava):\n" +
    JSON.stringify(pedido.lacunas, null, 2);

  for (let i = 1; i <= tentativas; i++) {
    try {
      const bruto = await pedirJson("diagnostico-turma", () => chamar(PROMPT, usuario));
      return normalizarDiagnostico(bruto, pedido);
    } catch (erro) {
      if (!(erro instanceof ErroRespostaIA) || i === tentativas) throw erro;
      console.error(`[diagnostico-turma] resposta fora do formato (tentativa ${i}/${tentativas}): ${erro.motivo}`);
    }
  }
  throw new Error("Nenhuma tentativa configurada para o diagnóstico.");
}
