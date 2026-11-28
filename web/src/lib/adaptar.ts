import type { Answer, Student } from "./data";
import type { CorrecaoProva, DegrauId } from "./api";

export const SKILL_DO_DEGRAU: Record<DegrauId, string | null> = {
  fracoes: "fracoes",
  sinais: "int_mult",
  distrib: "distributiva",
  equacoes: "eq1",
  funcoes: null,
};

export function paraAluno(c: CorrecaoProva, base: Student): Student {
  const nome = c.leitura.aluno?.trim() || base.nome;
  const partes = nome.split(" ");
  const respostas: Answer[] = c.leitura.questoes.map((q) => {
    const d = c.diagnosticos.find((x) => x.n === q.n && (x.pagina ?? 0) === (q.pagina ?? 0));
    const linhas = q.linhas.map((l) => l.texto);
    const status: Answer["status"] = linhas.every((linha) => !linha.trim())
      ? "branco"
      : d?.resultado === "errada"
        ? "errada"
        : "certa";
    if (status !== "errada" || !d) return { q: q.n, enunciado: q.enunciado, questaoSkill: null, linhas, status };

    const skill = d.degrau ? SKILL_DO_DEGRAU[d.degrau] ?? undefined : undefined;
    const resposta: Answer = {
      q: q.n,
      enunciado: q.enunciado,
      questaoSkill: null,
      linhas,
      status,
      skill,
      path: skill ? ["atual", skill] : ["atual"],
      misconception: d.tipo ?? d.explicacao,
      citacao: d.escreveu ?? undefined,
    };
    if (Number.isInteger(d.erroLinha) && d.erroLinha! >= 0 && d.erroLinha! < linhas.length) {
      resposta.erroLinha = d.erroLinha!;
    }
    return resposta;
  });

  const total = respostas.length;
  const certas = respostas.filter((r) => r.status === "certa").length;
  const raiz = c.degrau ? SKILL_DO_DEGRAU[c.degrau] : null;
  return {
    ...base,
    nome,
    iniciais: (partes[0]?.[0] ?? "").concat(partes[1]?.[0] ?? "").toUpperCase(),
    respostas,
    nota: total ? Math.round((certas / total) * 100) / 10 : 0,
    raiz,
    tipo: raiz ? "lacuna" : respostas.some((r) => r.status === "errada") ? "lapso" : "domina",
    evidencia: undefined,
  };
}
