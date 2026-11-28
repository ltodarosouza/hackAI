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

Crie um projeto Vercel com root directory `degrau/`, defina `FEATHERLESS_API_KEY` e conecte um Blob store ao projeto. No projeto Vercel do `web/`, defina `DEGRAU_API_URL` como a URL do backend.

Na Vercel, cada formato de caminho da API precisa de um arquivo em `api/` que reexporta o `app`; o Hono decide a rota dentro dele. `api/[recurso]/[id].ts` cobre `/api/<qualquer>/:id` e `api/[recurso]/[id]/[sub].ts` cobre `/api/<qualquer>/:id/<qualquer>`. O plano Hobby aceita no máximo 12 arquivos (funções), então prefira reaproveitar esses curingas a criar arquivos novos.
