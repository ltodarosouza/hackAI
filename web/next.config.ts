// A API do Degrau (../degrau) roda dentro do Next: src/app/api/[...rota] e src/app/resultados.
// Só em dev local, com DEGRAU_API_URL definido, /api é encaminhado para um backend separado.
import os from "node:os";
import path from "node:path";
import type { NextConfig } from "next";

const API = process.env.VERCEL ? undefined : process.env.DEGRAU_API_URL;

// IPs desta máquina na rede local: o QR da captura aponta para cá quando o desktop está em localhost.
const IPS_LAN = Object.values(os.networkInterfaces())
  .flat()
  .filter((i) => i && i.family === "IPv4" && !i.internal)
  .map((i) => i!.address);

const nextConfig: NextConfig = {
  // Vários `next dev` na mesma pasta brigam pelo cache em .next; NEXT_DIST_DIR dá uma pasta própria a cada um.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  env: { NEXT_PUBLIC_LAN_IP: process.env.NEXT_PUBLIC_LAN_IP ?? IPS_LAN[0] ?? "" },
  // o celular abre o `next dev` pelo IP da rede; sem isso o Next recusa os recursos de dev
  allowedDevOrigins: IPS_LAN,
  // o código do degrau fica fora de web/: rastreia a partir da raiz do repo e leva os prompts
  outputFileTracingRoot: path.join(__dirname, ".."),
  outputFileTracingIncludes: { "/api/[...rota]": ["../degrau/src/prompts/**"] },
  serverExternalPackages: ["sharp"],
  // o sharp é importado pelo código do degrau (fora de web/), e aí o serverExternalPackages não pega:
  // sem isto o webpack embute o sharp no bundle e o binário nativo não carrega no Linux da Vercel
  webpack(config, { isServer }) {
    if (isServer) config.externals = [...(Array.isArray(config.externals) ? config.externals : [config.externals]), { sharp: "commonjs sharp" }];
    return config;
  },
  async redirects() {
    // rotas antigas da prova de demonstração: vão para a turma 2b
    return [
      { source: "/avaliacao/:id", destination: "/t/2b/provas/:id/captura", permanent: false },
      { source: "/avaliacao/:id/:etapa", destination: "/t/2b/provas/:id/:etapa", permanent: false },
    ];
  },
  async rewrites() {
    if (!API) return [];
    return [
      { source: "/api/:path*", destination: `${API}/api/:path*` },
      { source: "/resultados/:path*", destination: `${API}/resultados/:path*` },
    ];
  },
  experimental: {
    // A correção leva ~30 s; o plano de aulas pode passar de 2 min. Mesmo limite da Vercel (degrau/vercel.json).
    proxyTimeout: 300_000,
    // O backend aceita fotos de até 15 MB; 16 MB cobre o envelope multipart.
    middlewareClientMaxBodySize: "16mb",
  },
};

export default nextConfig;
