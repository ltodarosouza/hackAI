// Mede onde a letra de cada aluno caiu na folha (caixas de 0 a 1) a partir das próprias imagens.
//   src/lib/caixas-provas.json  → { "<aluno>": { "<questão>": [caixa | null, ...] } }
// A correção pronta (src/lib/provas-roteiros.ts) usa essas caixas para a caneta marcar cada linha.
// Uso: node demo-prova/medir-provas.mjs
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const ALUNOS = ["henrique-alves", "joao-pedro", "lucas-ferreira", "mateus-ribeiro", "sofia-andrade"];
const PRIMEIRA_LINHA = { 1: 418, 2: 656, 3: 844, 4: 1146, 5: 1394 };
const PASSO = 54;
// quantas linhas cada aluno escreveu em cada questão (confere com gerar-provas.mjs)
const LINHAS = {
  "henrique-alves": [3, 2, 4, 3, 3],
  "joao-pedro": [2, 2, 4, 3, 3],
  "lucas-ferreira": [3, 2, 4, 3, 3],
  "mateus-ribeiro": [3, 2, 4, 2, 3],
  "sofia-andrade": [3, 2, 4, 3, 3],
};
const W = 1240, H = 1754;

const saida = {};
for (const id of ALUNOS) {
  const { data } = await sharp(path.join(aqui, "..", "public", "demo", "provas", `prova-${id}.jpg`)).greyscale().raw().toBuffer({ resolveWithObject: true });
  const escuro = (x, y) => data[y * W + x] < 130;
  saida[id] = {};
  for (const n of [1, 2, 3, 4, 5]) {
    saida[id][n] = [];
    for (let i = 0; i < LINHAS[id][n - 1]; i++) {
      const topo = PRIMEIRA_LINHA[n] + i * PASSO - 5;
      const fim = topo + PASSO - 1;
      // um quadro de ~1/2 da folha de largura basta: a letra fica à esquerda
      const colunas = new Array(700).fill(0);
      for (let y = topo; y < fim; y++) for (let x = 90; x < 790; x++) if (escuro(x, y)) colunas[x - 90]++;
      const xs = colunas.map((c, k) => (c >= 1 ? k + 90 : -1)).filter((k) => k >= 0);
      if (xs.length < 12) { saida[id][n].push(null); continue; }
      let y0 = fim, y1 = topo;
      for (let y = topo; y < fim; y++) {
        let c = 0;
        for (let x = xs[0]; x <= xs[xs.length - 1]; x++) if (escuro(x, y)) c++;
        if (c >= 2) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      const r = (v, d) => Math.round((v / d) * 10000) / 10000;
      saida[id][n].push([r(xs[0] - 3, W), r(y0 - 3, H), r(xs[xs.length - 1] + 3, W), r(y1 + 3, H)]);
    }
  }
}
writeFileSync(path.join(aqui, "..", "src", "lib", "caixas-provas.json"), JSON.stringify(saida, null, 1) + "\n");
console.log("ok: src/lib/caixas-provas.json");
for (const id of ALUNOS) console.log(id, Object.entries(saida[id]).map(([n, l]) => `${n}:${l.filter(Boolean).length}`).join(" "));
