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
O `web/` conversa com o backend por meio de `DEGRAU_API_URL`.
