# Degrau

Backend do pipeline de correção de provas: preparar → ler (Kimi) → conferir → diagnosticar (Qwen).

## Rodar

```sh
cd degrau
npm install
cp .env.example .env
```

Defina `FEATHERLESS_API_KEY` em `.env` e inicie com `npm run dev` (porta 8787).
Execute os testes com `npm test`.

A rota `POST /api/provas` recebe uma prova para correção.
Turmas, alunos, avaliações e o mapa de desempenho estão em [docs/api.md](docs/api.md).
O `web/` conversa com o backend por meio de `DEGRAU_API_URL`.

## Deploy na Vercel

Crie um projeto Vercel com root directory `degrau/`, defina `FEATHERLESS_API_KEY` e conecte um Blob store ao projeto.
Toda rota `/api/*` entra por uma função só, `api/[...rota].ts`, que repassa para o app Hono: rota nova no `src/app.ts` não precisa de arquivo novo em `api/` (um arquivo por rota passava do limite de funções por deploy). No projeto Vercel do `web/`, defina `DEGRAU_API_URL` como a URL do backend.

Na Vercel, cada caminho da API precisa de um arquivo em `api/` que reexporta o `app` (ex.: `api/turmas/[id]/alunos.ts` para `/api/turmas/:id/alunos`). Ao criar uma rota nova em `src/app.ts`, crie também o arquivo dela.
