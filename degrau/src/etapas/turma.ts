/** Etapa 2c – juntar a turma (código). */
import { DEGRAUS, tituloDegrau, type DegrauId } from "../escada.ts";
import type { CorrecaoProva, Turma } from "../schemas.ts";

export function montarTurma(nome: string, provas: CorrecaoProva[]): Turma {
  const alunos = provas.map((p) => ({ id: p.id, nome: p.aluno, degrau: p.degrau }));
  const contagem: Record<string, number> = {};
  for (const a of alunos) contagem[a.degrau ?? "avancar"] = (contagem[a.degrau ?? "avancar"] ?? 0) + 1;

  const grupos: Turma["grupos"] = DEGRAUS.filter((d) => contagem[d.id])
    .map((d) => ({ degrau: d.id, alunos: alunos.filter((a) => a.degrau === d.id).map((a) => a.nome) }))
    .sort((a, b) => b.alunos.length - a.alunos.length);
  if (contagem.avancar) grupos.push({ degrau: "avancar", alunos: alunos.filter((a) => !a.degrau).map((a) => a.nome) });

  const travados = Object.entries(contagem).filter(([k]) => k !== "avancar");
  let destaque = "";
  if (travados.length) {
    const [top, qtd] = travados.sort((a, b) => b[1] - a[1])[0];
    const d = tituloDegrau(top as DegrauId);
    destaque = `${qtd} de ${alunos.length} alunos travaram em ${d.titulo} (${d.ano})`;
  }
  return { nome, alunos, contagem, grupos, destaque };
}
