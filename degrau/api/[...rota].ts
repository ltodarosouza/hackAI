/**
 * Entrada única da API na Vercel: toda rota /api/* cai nesta função e o app
 * Hono decide o resto pelo caminho. Uma função só, em vez de um arquivo por
 * rota, para não passar do limite de funções por deploy.
 * Rota nova no app.ts não precisa de arquivo novo aqui.
 */
import app from "../src/app.ts";

export default app;
