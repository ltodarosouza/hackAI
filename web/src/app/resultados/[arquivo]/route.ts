// Imagens tratadas das provas, servidas pela API do Degrau.
import app from "../../../../../degrau/src/app.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = (req: Request) => app.fetch(req);
