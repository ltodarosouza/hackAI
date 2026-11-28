// Encaminha as rotas da API e das imagens tratadas para o backend Degrau.
// Configure DEGRAU_API_URL para apontar a outro endereço; o padrão é localhost:8787.
import type { NextConfig } from "next";

const API = process.env.DEGRAU_API_URL ?? "http://localhost:8787";

const nextConfig: NextConfig = {
  // Vários `next dev` na mesma pasta brigam pelo cache em .next; NEXT_DIST_DIR dá uma pasta própria a cada um.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${API}/api/:path*` },
      { source: "/resultados/:path*", destination: `${API}/resultados/:path*` },
    ];
  },
  experimental: {
    // A correção pode levar cerca de 30 segundos.
    proxyTimeout: 120_000,
    // O backend aceita fotos de até 15 MB; 16 MB cobre o envelope multipart.
    middlewareClientMaxBodySize: "16mb",
  },
};

export default nextConfig;
