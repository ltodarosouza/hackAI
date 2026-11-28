// A API do Degrau (Hono, em ../degrau) roda aqui mesmo: /api/* no mesmo domínio do site.
import app from "../../../../../degrau/src/app.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const handler = (req: Request) => app.fetch(req);
export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE, handler as OPTIONS };
