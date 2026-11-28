/**
 * Etapa 0 – preparar a imagem (código, sem IA).
 * Regra de ouro: o modelo e a tela usam ESTA imagem. Se a tela mostrar outra versão,
 * as coordenadas não batem.
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { LADO_MAIOR_PX } from "../config.ts";
import type { Imagem } from "../schemas.ts";

export async function preparar(foto: string | Buffer, pastaDestino: string, provaId: string) {
  await fs.mkdir(pastaDestino, { recursive: true });
  const saida = path.join(pastaDestino, `${provaId}.jpg`);
  const info = await sharp(foto)
    .rotate() // corrige a rotação gravada pelo celular (EXIF)
    .resize(LADO_MAIOR_PX, LADO_MAIOR_PX, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toFile(saida);
  const imagem: Imagem = { arquivo: path.basename(saida), largura: info.width, altura: info.height };
  return { caminho: saida, imagem };
}
