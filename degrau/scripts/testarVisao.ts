/**
 * Teste dos modelos de visão: roda cada candidato nas fotos de data/provas
 * e gera uma página com as caixas desenhadas por cima da foto + o texto lido.
 *
 *   npm run testar-visao                         # todos os candidatos, todas as fotos
 *   npm run testar-visao -- ana.jpg              # só uma foto
 *
 * Abra data/resultados/teste-visao.html no navegador e compare:
 *   1. o texto está certo? (principalmente sinais de menos e os erros plantados)
 *   2. as caixas caem em cima da linha certa?
 */
import fs from "node:fs/promises";
import path from "node:path";
import { CANDIDATOS_VISAO, PASTA_PROVAS, PASTA_RESULTADOS } from "../src/config.ts";
import { ler } from "../src/etapas/ler.ts";
import { preparar } from "../src/etapas/preparar.ts";

const pedidos = process.argv.slice(2);
const fotos = (await fs.readdir(PASTA_PROVAS)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).filter((f) => !pedidos.length || pedidos.includes(f));
if (!fotos.length) {
  console.log(`Coloque fotos em ${PASTA_PROVAS} primeiro.`);
  process.exit(0);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const blocos: string[] = [];

for (const f of fotos) {
  const id = `teste-${path.parse(f).name}`;
  const { caminho, imagem } = await preparar(path.join(PASTA_PROVAS, f), PASTA_RESULTADOS, id);
  for (const modelo of CANDIDATOS_VISAO) {
    process.stdout.write(`${f} · ${modelo} … `);
    const inicio = Date.now();
    try {
      const leitura = await ler(caminho, imagem.largura, imagem.altura, modelo);
      const seg = ((Date.now() - inicio) / 1000).toFixed(1);
      console.log(`ok (${seg}s)`);
      const caixas = leitura.questoes.flatMap((q) =>
        q.linhas.map((l) => {
          const [x0, y0, x1, y1] = l.caixa;
          return `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"><title>${esc(l.texto)}</title></rect>`;
        }),
      );
      const textos = leitura.questoes
        .map((q) => `<h4>Questão ${q.n}: ${esc(q.enunciado)}</h4><ol start="0">${q.linhas.map((l) => `<li>${esc(l.texto)} <small>(${l.confianca})</small></li>`).join("")}</ol>`)
        .join("");
      blocos.push(`<section><h3>${esc(f)} · ${esc(modelo)} · ${seg}s</h3><div class="par">
        <div class="foto"><img src="${imagem.arquivo}"><svg viewBox="0 0 1 1" preserveAspectRatio="none">${caixas.join("")}</svg></div>
        <div>${textos}</div></div></section>`);
    } catch (e) {
      console.log(`ERRO: ${(e as Error).message}`);
      blocos.push(`<section><h3>${esc(f)} · ${esc(modelo)}</h3><p class="erro">${esc((e as Error).message)}</p></section>`);
    }
  }
}

const html = `<!doctype html><meta charset="utf-8"><title>Teste de visão</title>
<style>body{font:15px system-ui;margin:24px;background:#f4f6f8}section{background:#fff;padding:16px;border-radius:12px;margin-bottom:20px}
.par{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:20px}.foto{position:relative}.foto img{width:100%;display:block}
.foto svg{position:absolute;inset:0;width:100%;height:100%}rect{fill:rgba(255,225,77,.25);stroke:#d7352a;stroke-width:.002}
li{font-family:ui-monospace,monospace;margin:2px 0}small{color:#888}.erro{color:#d7352a}</style>
<h1>Teste dos modelos de visão</h1>${blocos.join("")}`;
const saida = path.join(PASTA_RESULTADOS, "teste-visao.html");
await fs.writeFile(saida, html);
console.log(`\nAbra: ${saida}`);
