// Gera as 5 provas respondidas da demo (uma por aluno), no mesmo estilo da prova do João Pedro.
//   public/demo/provas/prova-<aluno>.jpg
// Os jurados enviam essas imagens na captura e veem o agente corrigir ao vivo.
// Uso: node demo-prova/gerar-provas.mjs [id-do-aluno ...]
//
// Cada aluno tem letra, caneta e conjunto de erros próprios. O gabarito esperado
// (o que o agente deveria encontrar) está em demo-prova/PROVAS.md.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const destino = path.join(aqui, "..", "public", "demo", "provas");
const tmp = mkdtempSync(path.join(tmpdir(), "provas-"));

/* Posição vertical de cada questão na folha (igual à prova do João). */
const TOPO_Q = { 1: 372, 2: 610, 3: 798, 4: 1100, 5: 1348 };
const ENUNCIADO = {
  1: "Resolva a equação: 3x − 7 = −2x + 8",
  2: "Simplifique a expressão: −2(x − 3) + 4x",
  3: "Resolva: x² + 5x − 6 = 0",
  4: "Encontre o vértice da parábola f(x) = x² − 4x + 3",
  5: "Resolva: x/2 + 1/3 = 5/6",
};
const PRIMEIRA_LINHA = { 1: 418, 2: 656, 3: 844, 4: 1146, 5: 1394 };
const PASSO = 54;
// Marcações: [[...]] = símbolo (Δ ± →), {{...}} = trecho riscado pelo aluno.

/* ----------------------------- os cinco alunos ----------------------------- */
const ALUNOS = [
  {
    id: "henrique-alves",
    nome: "Henrique Alves",
    numero: "3",
    data: "26/11/26",
    fonte: "Caveat",
    tamanho: 46,
    tinta: "#1b2a6b",
    semente: 4101,
    questoes: {
      1: ["3x + 2x = 8 + 7", "5x = 15", "x = 3"],
      // distributiva só no primeiro termo
      2: ["-2x - 3 + 4x", "= 2x - 3"],
      3: ["[[Δ]] = 25 - 4 · 1 · (-6)", "[[Δ]] = 25 + 24 = 49", "x = (-5 [[±]] 7) / 2", "x' = 1 &nbsp;&nbsp; x'' = -6"],
      // fórmula do vértice certa, conta do y errada (lapso)
      4: ["xv = -(-4) / 2 = 2", "yv = 4 - 8 + 3 = 1", "V = (2, 1)"],
      5: ["mmc = 6", "3x + 2 = 5", "3x = 3 [[→]] x = 1"],
    },
  },
  {
    id: "joao-pedro",
    nome: "João Pedro",
    numero: "7",
    data: "26/11/26",
    fonte: "Kalam",
    tamanho: 36,
    tinta: "#3a3a3a", // lápis
    semente: 7733,
    questoes: {
      // troca de membro sem trocar o sinal
      1: ["3x - 2x = 8 - 7", "x = 1"],
      2: ["-2x + 6 + 4x", "= 2x + 6"],
      // usou +b em vez de -b na fórmula
      3: ["[[Δ]] = 25 - 4 · 1 · (-6)", "[[Δ]] = 25 + 24 = 49", "x = (5 [[±]] 7) / 2", "x' = 6 &nbsp;&nbsp; x'' = -1"],
      4: ["xv = -(-4) / 2 = 2", "yv = 4 - 8 + 3 = -1", "V = (2, -1)"],
      // esqueceu de multiplicar o 1/3 por 2
      5: ["mmc = 6", "3x + 1 = 5", "3x = 4 [[→]] x = 4/3"],
    },
  },
  {
    id: "lucas-ferreira",
    nome: "Lucas Ferreira",
    numero: "9",
    data: "26/11/26",
    fonte: "Indie Flower",
    tamanho: 34,
    tinta: "#14142b",
    semente: 1209,
    questoes: {
      1: ["3x + 2x = 8 + 7", "5x = 15", "x = 3"],
      2: ["-2x + 6 + 4x", "= 2x + 6"],
      // produto nulo com o lado direito diferente de zero
      3: ["x<sup>2</sup> + 5x = 6", "x(x + 5) = 6", "x = 6 &nbsp; ou &nbsp; x + 5 = 6", "x = 6 &nbsp; ou &nbsp; x = 1"],
      4: ["xv = -(-4) / 2 = 2", "yv = 4 - 8 + 3 = -1", "V = (2, -1)"],
      5: ["mmc = 6", "3x + 2 = 5", "3x = 3 [[→]] x = 1"],
    },
  },
  {
    id: "mateus-ribeiro",
    nome: "Mateus Ribeiro",
    numero: "11",
    data: "26/11/26",
    fonte: "Patrick Hand",
    tamanho: 36,
    tinta: "#2b2f8f",
    semente: 5521,
    questoes: {
      1: ["3x + 2x = 8 + 7", "5x = 15", "x = 3"],
      2: ["-2x + 6 + 4x", "= 2x + 6"],
      3: ["[[Δ]] = 25 - 4 · 1 · (-6)", "[[Δ]] = 25 + 24 = 49", "x = (-5 [[±]] 7) / 2", "x' = 1 &nbsp;&nbsp; x'' = -6"],
      // começou e desistiu: fica quase em branco
      4: ["{{xv = -b / 2a}}", "não lembro como faz"],
      // somou numeradores e denominadores
      5: ["(x + 1) / (2 + 3) = 5/6", "(x + 1) / 5 = 5/6", "x = 19/6"],
    },
  },
  {
    id: "sofia-andrade",
    nome: "Sofia Andrade",
    numero: "14",
    data: "26/11/26",
    fonte: "Nanum Pen Script",
    tamanho: 48,
    tinta: "#102a43",
    semente: 8890,
    questoes: {
      // troca de membro errando o sinal do 7
      1: ["3x + 2x = 8 - 7", "5x = 1", "x = 1/5"],
      2: ["-2x - 6 + 4x", "= 2x - 6"],
      3: ["[[Δ]] = 25 - 4 · 1 · (-6)", "[[Δ]] = 25 - 24 = 1", "x = (-5 [[±]] 1) / 2", "x' = -2 &nbsp;&nbsp; x'' = -3"],
      4: ["xv = -(-4) / 2 = -2", "yv = 4 + 8 + 3 = 15", "V = (-2, 15)"],
      // única certa, com um rabisco no começo
      5: ["{{x + 1/5}} &nbsp; mmc = 6", "3x + 2 = 5", "3x = 3 [[→]] x = 1"],
    },
  },
];

/* --------------------------------- HTML --------------------------------- */
function linhaHtml(txt) {
  return txt
    .replace(/\[\[(.+?)\]\]/g, '<span class="sym">$1</span>')
    .replace(/\{\{(.+?)\}\}/g, '<span class="riscado">$1</span>');
}

function html(a) {
  let corpo = "";
  const rot = (k) => (((a.semente + k * 37) % 21) - 10) / 7; // -1.4 a 1.4 graus
  let k = 0;
  for (const n of [1, 2, 3, 4, 5]) {
    corpo += `<div class="q" style="top:${TOPO_Q[n]}px"><div class="enun"><b>${n})</b> ${ENUNCIADO[n]}</div></div>\n`;
    a.questoes[n].forEach((txt, i) => {
      const x = 124 + ((a.semente + k * 13) % 17);
      const y = PRIMEIRA_LINHA[n] + i * PASSO + (((a.semente + k * 7) % 5) - 2);
      corpo += `<div class="mao" data-q="${n}" data-i="${i}" style="left:${x}px; top:${y}px; transform:rotate(${rot(k).toFixed(1)}deg)">${linhaHtml(txt)}</div>\n`;
      k++;
    });
  }
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Reenie+Beanie&family=Gochi+Hand&family=Caveat:wght@500&family=Kalam:wght@400&family=Indie+Flower&family=Patrick+Hand&family=Nanum+Pen+Script&family=Tinos:wght@400;700&display=block" rel="stylesheet">
<style>
  html, body { margin: 0; padding: 0; }
  body { width: 1240px; height: 1754px; overflow: hidden; background: #f7f4ec; }
  .folha { position: relative; width: 1240px; height: 1754px; overflow: hidden;
    background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.55), rgba(0,0,0,0) 70%), linear-gradient(180deg, #f8f5ee 0%, #f3efe5 100%);
    font-family: "Tinos", "Times New Roman", serif; color: #232323; }
  .grao { position: absolute; inset: 0; opacity: .22; mix-blend-mode: multiply; pointer-events: none; }
  .sombra { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, rgba(0,0,0,.05), transparent 6%, transparent 94%, rgba(0,0,0,.06)); }
  .dobra { position: absolute; left: 0; right: 0; top: 52%; height: 2px; background: linear-gradient(180deg, rgba(0,0,0,.035), rgba(255,255,255,.5)); pointer-events: none; }
  .cab { position: absolute; left: 90px; right: 90px; top: 60px; }
  .escola { font-size: 25px; font-weight: 700; letter-spacing: .3px; }
  .sub { font-size: 21px; margin-top: 4px; color: #333; }
  .campos { margin-top: 30px; font-size: 22px; line-height: 64px; }
  .campo { display: inline-block; position: relative; }
  .risco { display: inline-block; border-bottom: 1.5px solid #444; vertical-align: baseline; height: 22px; }
  .nota-caixa { position: absolute; right: 50px; top: 44px; width: 172px; height: 124px; border: 2px solid #333; border-radius: 4px; }
  .nota-caixa span { position: absolute; left: 10px; top: 6px; font-size: 17px; font-weight: 700; letter-spacing: 1px; }
  .instr { position: absolute; left: 90px; right: 90px; top: 300px; font-size: 19px; font-style: italic; color: #444; border-top: 1.5px solid #555; padding-top: 12px; }
  .q { position: absolute; left: 90px; right: 90px; }
  .enun { font-size: 24px; } .enun b { margin-right: 8px; }
  .mao { font-family: "${a.fonte}", "Gochi Hand", cursive; color: ${a.tinta}; font-size: ${a.tamanho}px; line-height: 1;
    position: absolute; white-space: nowrap; text-shadow: 0 0 .6px ${a.tinta}99; }
  .mao.cab-mao { font-size: ${a.tamanho - 2}px; }
  sup { font-size: .62em; line-height: 0; position: relative; top: -.05em; }
  .sym { font-family: "Gochi Hand", cursive; font-size: .8em; }
  .riscado { position: relative; color: ${a.tinta}; }
  .riscado::after { content: ""; position: absolute; left: -6px; right: -8px; top: 52%; height: 3px; background: ${a.tinta}; transform: rotate(-4deg); border-radius: 2px; }
  .riscado::before { content: ""; position: absolute; left: -4px; right: -6px; top: 42%; height: 3px; background: ${a.tinta}; transform: rotate(3deg); border-radius: 2px; }
</style></head>
<body><div class="folha">
  <svg class="grao" width="1240" height="1754" aria-hidden="true"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .4  0 0 0 0 .37  0 0 0 0 .3  0 0 0 .9 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>
  <div class="sombra"></div><div class="dobra"></div>
  <div class="nota-caixa"><span>NOTA</span></div>
  <div class="cab">
    <div class="escola">E.E. PROF.ª MARIA CÂNDIDA</div>
    <div class="sub">Matemática · Prova 3 — Equações e funções · Prof.ª Helena Duarte</div>
    <div class="campos">
      <div class="campo">Nome: <span class="risco" style="width:560px"></span></div><br>
      <div class="campo">Turma: <span class="risco" style="width:150px"></span></div>
      <div class="campo" style="margin-left:40px">Data: <span class="risco" style="width:220px"></span></div>
      <div class="campo" style="margin-left:40px">Nº: <span class="risco" style="width:80px"></span></div>
    </div>
  </div>
  <div class="mao cab-mao" style="left:178px; top:150px; transform:rotate(-1.4deg)">${a.nome}</div>
  <div class="mao cab-mao" style="left:180px; top:214px; transform:rotate(-.8deg)">2<sup>o</sup> B</div>
  <div class="mao cab-mao" style="left:418px; top:213px; transform:rotate(1deg)">${a.data}</div>
  <div class="mao cab-mao" style="left:706px; top:214px; transform:rotate(-2deg)">${a.numero}</div>
  <div class="instr">Mostre todos os cálculos. Cada questão vale 2,0 pontos. Boa prova!</div>
${corpo}</div>
<script>
  // Letra de aluno: cada caractere sai um pouco torto, subindo/descendo e de tamanho diferente.
  let h = ${a.semente};
  const sorte = () => ((h = (h * 16807) % 2147483647) / 2147483647);
  for (const linha of document.querySelectorAll(".mao")) {
    const nos = [];
    const andar = (n) => n.nodeType === 3 ? nos.push(n) : n.classList?.contains("riscado") ? null : n.childNodes.forEach(andar);
    andar(linha);
    let deriva = 0;
    for (const no of nos) {
      const frag = document.createDocumentFragment();
      for (const ch of no.textContent) {
        if (ch === " " || ch === "\\u00a0") { frag.append(ch); continue; }
        deriva += (sorte() - 0.5) * 1.6; deriva *= 0.85;
        const s = document.createElement("span");
        s.textContent = ch; s.style.display = "inline-block";
        s.style.transform = "translateY(" + (deriva + (sorte() - 0.5) * 3).toFixed(1) + "px) rotate(" + ((sorte() - 0.5) * 12).toFixed(1) + "deg) scale(" + (0.9 + sorte() * 0.2).toFixed(2) + ")";
        s.style.marginRight = ((sorte() - 0.6) * 5).toFixed(1) + "px";
        frag.append(s);
      }
      no.replaceWith(frag);
    }
  }
</script></body></html>`;
}

/* --------------------------------- render --------------------------------- */
const so = process.argv.slice(2);
const lista = so.length ? ALUNOS.filter((a) => so.includes(a.id)) : ALUNOS;
mkdirSync(destino, { recursive: true });
for (const a of lista) {
  const arq = path.join(tmp, `${a.id}.html`);
  const png = path.join(tmp, `${a.id}.png`);
  writeFileSync(arq, html(a));
  execFileSync(
    chrome,
    ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=1240,1754", "--virtual-time-budget=10000", `--screenshot=${png}`, "file://" + arq],
    { stdio: "ignore" },
  );
  await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(destino, `prova-${a.id}.jpg`));
  console.log("ok:", `public/demo/provas/prova-${a.id}.jpg`);
}
