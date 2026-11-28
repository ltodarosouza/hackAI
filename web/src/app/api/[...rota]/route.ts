// A API do Degrau (Hono, em ../degrau) roda aqui mesmo: /api/* no mesmo domínio do site.
import { after } from "next/server";
import app, { definirAgendador } from "../../../../../degrau/src/app.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

// A correção da prova continua depois da resposta (202): o `after` mantém a função viva até maxDuration.
definirAgendador((tarefa) => after(tarefa));

const handler = (req: Request) => app.fetch(req);
export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE, handler as OPTIONS };
