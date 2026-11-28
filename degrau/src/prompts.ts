/** Lê um prompt de src/prompts, também quando o código roda empacotado pelo Next (web/). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function lerPrompt(nome: string): string {
  const candidatos = [
    path.join(path.dirname(fileURLToPath(import.meta.url)), "prompts", nome),
    path.join(process.cwd(), "..", "degrau", "src", "prompts", nome),
    path.join(process.cwd(), "degrau", "src", "prompts", nome),
    path.join(process.cwd(), "src", "prompts", nome),
  ];
  const achado = candidatos.find((c) => fs.existsSync(c));
  if (!achado) throw new Error(`Prompt ${nome} não encontrado (procurei em ${candidatos.join(", ")})`);
  return fs.readFileSync(achado, "utf8");
}
