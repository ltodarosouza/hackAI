import { serve } from "@hono/node-server";
import app from "./app.ts";
import { PORTA } from "./config.ts";

serve({ fetch: app.fetch, port: PORTA }, (info) => console.log(`Degrau rodando em http://localhost:${info.port}`));
