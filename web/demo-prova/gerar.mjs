// Gera a prova fictícia da demo com o Chrome headless:
//   public/demo/prova-joao.jpg  (a imagem)
//   demo-prova/caixas.json      (posição de cada linha e trecho, 0 a 1)
// Uso: node demo-prova/gerar.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const html = "file://" + path.join(aqui, "prova.html");
const png = path.join(aqui, "prova.png");
const comum = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=1240,1754", "--virtual-time-budget=8000"];

execFileSync(chrome, [...comum, `--screenshot=${png}`, html], { stdio: "ignore" });
const dom = execFileSync(chrome, [...comum, "--dump-dom", html], { encoding: "utf8" });
const json = /<pre id="caixas"[^>]*>([^<]*)<\/pre>/.exec(dom)?.[1];
if (!json) throw new Error("caixas não encontradas no DOM");
writeFileSync(path.join(aqui, "caixas.json"), JSON.stringify(JSON.parse(json), null, 2) + "\n");

const destino = path.join(aqui, "..", "public", "demo");
mkdirSync(destino, { recursive: true });
await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(destino, "prova-joao.jpg"));
console.log("ok: public/demo/prova-joao.jpg e demo-prova/caixas.json");
