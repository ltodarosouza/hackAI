# API do Degrau: turmas, alunos e desempenho

Base: `http://localhost:8787` (local) ou `DEGRAU_API_URL`. O `web/` já repassa `/api/*` para o backend, então no front basta `fetch("/api/...")`.
Os erros sempre vêm como `{ "erro": "mensagem para mostrar ao professor" }`, com status 400, 404 ou 500.

## Modelo

```
Turma ──┬── Alunos        (nascem sozinhos quando a 1ª prova deles chega; não há lista de chamada)
        └── Avaliações ── Provas corrigidas (cada uma ligada a 1 aluno, ou "sem aluno")
```

| Entidade | id | Exemplo |
|---|---|---|
| Turma | nome sem acento nem espaço (igual ao `turmaId()` de `web/src/lib/conta.tsx`) | `2b` |
| Aluno | `<turmaId>--<nome-em-slug>` | `2b--joao-pedro` |
| Avaliação | `<turmaId>--<titulo>-<carimbo>` | `2b--prova-3-mx0k60lh` |
| Prova | `prova-<timestamp>` | `prova-1764340900123` |

Regras:
- **Mesmo nome na mesma turma = mesmo aluno.** "João Pedro" e "joao  pedro" caem no mesmo id.
- Nome do aluno: o que o front mandar em `aluno` ou `alunoId` > o que o modelo de visão leu na folha > nenhum (a prova fica em `semAluno` até alguém atribuir).
- Se o mesmo aluno tiver duas provas na mesma avaliação, **vale a mais recente**.
- Degrau final do aluno = o mais baixo da escada em que ele errou (`fracoes` < `sinais` < `distrib` < `equacoes` < `funcoes`). `null` = pode avançar.
- `tipo`: `lacuna` (travou num degrau), `lapso` (errou ou deixou em branco, mas sem degrau apontado), `domina` (acertou tudo).

## Rotas

### Turmas
| Método | Rota | Corpo / resposta |
|---|---|---|
| `GET` | `/api/turmas` | Lista, com `alunos`, `avaliacoes` (quantidades) e `ultimaAvaliacao` |
| `POST` | `/api/turmas` | `{ "nome": "2º B" }` → 201 (criou) ou 200 (já existia, devolve a mesma) |
| `GET` | `/api/turmas/:id` | Turma + `alunos[]` + `avaliacoes[]` |
| `GET` | `/api/turmas/:id/alunos` | Alunos em ordem alfabética |
| `GET` | `/api/turmas/:id/avaliacoes` | Da mais recente para a mais antiga |
| `POST` | `/api/turmas/:id/avaliacoes` | `{ "titulo": "Prova 3", "data": "2026-11-26", "questoes": [{ "n": 1, "enunciado": "...", "degrau": "equacoes" }] }`. `data` e `questoes` são opcionais |
| `GET` | `/api/turmas/:id/desempenho` | Evolução da turma: resumo de cada avaliação + cada aluno com `degrauAtual`, `mediaNota`, `errosPorDegrau` |

### Avaliações
| Método | Rota | |
|---|---|---|
| `GET` | `/api/avaliacoes/:id` | Avaliação + lista curta das provas |
| `GET` | `/api/avaliacoes/:id/mapa` | **O que o mapa da turma usa** (abaixo) |

### Alunos
| Método | Rota | |
|---|---|---|
| `GET` | `/api/alunos/:id` | Histórico: `degrauAtual`, `mediaNota`, `errosPorDegrau` e o desempenho em cada avaliação, da mais antiga para a mais nova |

### Provas
| Método | Rota | |
|---|---|---|
| `POST` | `/api/provas` | `multipart/form-data`: `foto` (obrigatório; **repita o campo** para mandar várias páginas da mesma prova, na ordem, até 8 e 4 MB no total) + `avaliacaoId` e, opcionalmente, `alunoId` ou `aluno` (nome). **Responde na hora (202)** com a prova em `estado: "corrigindo"` e as `paginas` já preparadas; o agente corrige em segundo plano (uma prova por vez) e salva cada avanço. O vínculo é conferido **antes** |
| `POST` | `/api/provas/:id/corrigir` | Corrige de novo uma prova que parou (`estado: "erro"`). 202 com a prova reiniciada |
| `GET` | `/api/provas?turmaId=&avaliacaoId=&alunoId=&semAluno=1` | Lista curta, com filtros opcionais |
| `GET` | `/api/provas/:id` | `CorrecaoProva` completa (leitura, diagnósticos, roteiro). Durante a correção, consulte a cada ~1 s: `leitura` e `diagnosticos` crescem conforme o agente avança, `andamento` diz o que ele está fazendo ("Lendo a página 2", "Conferindo a questão 3") e `estado` vira `"pronta"` ou `"erro"` no fim. Só provas prontas entram no mapa e no desempenho |
| `GET` | `/api/provas/:id/desempenho` | Só o desempenho dessa prova (mesmo formato de `mapa.alunos[i]`) |
| `PATCH` | `/api/provas/:id` | Corrige o vínculo: `{ "alunoId": "2b--ana" }`, ou `{ "aluno": "Ana Beatriz" }` (cria o aluno se precisar), e/ou `{ "avaliacaoId": "..." }` |
| `DELETE` | `/api/provas/:id` | Apaga a prova e a imagem. 204 |

`GET /api/turma` (singular) continua existindo para a demo antiga, mas junta **todas** as provas. Use o mapa da avaliação.

## `GET /api/avaliacoes/:id/mapa`

```jsonc
{
  "avaliacao": { "id": "2b--prova-3-mx0k60lh", "turmaId": "2b", "titulo": "Prova 3", "data": "2026-11-26", "questoes": [], "criadaEm": "..." },
  "turma": { "id": "2b", "nome": "2º B", "criadaEm": "..." },
  "totais": {
    "alunosNaTurma": 17,       // alunos já conhecidos da turma
    "provasCorrigidas": 16,
    "semAluno": 0,             // provas sem dono, para o professor atribuir
    "mediaNota": 5.8,          // 0 a 10
    "contagem": { "sinais": 9, "fracoes": 4, "avancar": 3 }
  },
  "destaque": "9 de 16 alunos travaram em Números negativos (7º ano)",

  // Um por aluno, em ordem alfabética
  "alunos": [{
    "provaId": "prova-1", "alunoId": "2b--ana-beatriz", "nome": "Ana Beatriz",
    "nota": 3.3, "acertos": 1, "erros": 2, "brancos": 0, "total": 3,
    "degrau": "sinais", "tipo": "lacuna",
    "resumo": "Errou 2 questões. ...",
    "imagem": "prova-1.jpg",   // use em /resultados/<imagem>
    "questoes": [{
      "n": 2, "enunciado": "Resolva: 2x − 3(x − 5) = 7",
      "resultado": "errada",   // certa | errada | branco
      "degrau": "sinais", "tipo": "sinal na multiplicação de negativos",
      "erroLinha": 1, "escreveu": "−3 · (−5) = −15", "certo": "−3 · (−5) = +15",
      "bilhete": "Menos com menos dá mais."
    }]
  }],
  "pendentes": [{ "id": "2b--rafael-dias", "nome": "Rafael Dias" }],  // da turma, sem prova nesta avaliação
  "semAluno": [],                                                     // mesmo formato de "alunos", alunoId = null

  // Uma por questão
  "questoes": [{
    "n": 2, "enunciado": "...", "degrauCobrado": null,  // vem do cadastro da avaliação, se informado
    "acertos": 7, "erros": 9, "brancos": 0, "taxaAcerto": 0.44,
    "degraus": { "sinais": 9 }                          // degraus apontados nos erros desta questão
  }],

  // A escada inteira, de baixo para cima (sempre os 5 degraus, mesmo vazios)
  "degraus": [{
    "id": "sinais", "titulo": "Números negativos", "ano": "7º ano", "bncc": "EF07MA04",
    "alunos": [{ "id": "2b--ana-beatriz", "nome": "Ana Beatriz" }],  // degrau FINAL deles é este
    "tocaram": 11,           // erraram alguma questão neste degrau, mesmo que o final seja mais baixo
    "questoes": [2, 3]
  }],

  // Grupos para a aula seguinte, do maior para o menor; "avancar" por último
  "grupos": [{ "degrau": "sinais", "alunos": [{ "id": "...", "nome": "..." }] }]
}
```

Para o mapa de calor: `degraus[i].alunos.length / totais.provasCorrigidas` dá a intensidade do degrau; `tocaram` mostra quem passou por ele.

## `POST /api/plano`

Escreve o roteiro de cada aula do plano de aulas (só para o professor). **A ordem não é decidida aqui**: o front calcula a cascata pelo mapa de pré-requisitos (`web/src/lib/plano.ts`) e manda pronta; o modelo (`MODELO_PLANO`, padrão: o modelo de raciocínio) só escreve o conteúdo. Nada de nome de aluno no pedido: só contagens e trechos escritos na prova.

```jsonc
// pedido (PedidoPlano)
{
  "turma": "2º B", "prova": "Prova 3 — Equações e funções", "totalAlunos": 16, "corrigidos": 15,
  "minutosPorAula": 50, // opcional
  "aulas": [{
    "aula": "distributiva", "ordem": 2, "nome": "Propriedade distributiva", "bncc": "EF08MA06", "serie": "8º",
    "questoes": [{ "n": 2, "enunciado": "Simplifique: −2(x − 3) + 4x" }],
    "retomadas": [{ "skill": "int_mult", "nome": "Multiplicação de inteiros", "bncc": "EF07MA04", "serie": "7º",
                    "alunos": 8, "primeiraVez": true, "erros": ["−2·(−3) = −6"], "concepcao": "Acha que (−)·(−) = (−)" }],
    "desbloqueia": ["Expressões algébricas", "Fórmula de Bhaskara"],
    "dificuldadeAtual": null
  }]
}

// resposta (RespostaPlano): um ConteudoAula por aula, chaveado pelo id
{ "aulas": { "distributiva": { "aula": "distributiva", "titulo": "...", "porQue": "...", "objetivo": "...",
    "momentos": [{ "nome": "Retomada: regra de sinais", "minutos": 20, "descricao": "...", "retomada": "int_mult" }],
    "errosEsperados": [{ "skill": "int_mult", "erro": "..." }], "checagem": ["(−4)·(−5) = ?"], "preparo": ["..."] } },
  "fonte": "agente", "modelo": "..." }
```

400 se o pedido estiver fora do formato; 500 se o modelo falhar duas vezes (o front cai no roteiro de exemplo). O mesmo pedido devolve o mesmo plano sem chamar o modelo de novo enquanto a instância estiver viva.

O campo opcional `diagnostico` leva ao plano o que o diagnóstico da turma descobriu (abaixo), para cada retomada partir do erro real e explicar de onde ele vem:

```jsonc
"diagnostico": { "resumo": "...", "padroes": [{ "skill": "int_mult", "oQueErram": "...", "deOndeVem": "..." }] }  // ou null
```

## `POST /api/diagnostico`

Diagnóstico geral da turma (só para o professor): os principais padrões de erro, o que a turma faz de errado, **de onde vem** cada problema (conteúdo e ano da BNCC) e o que ele trava no conteúdo atual. Olha a turma inteira, não aluno por aluno. O front agrupa a correção por habilidade (`web/src/lib/diagnostico.ts`) e manda só contagens e trechos escritos na prova, sem nomes; o modelo (`MODELO_DIAGNOSTICO`, padrão: o modelo de raciocínio) escreve os textos. Leva ~25–45 s.

```jsonc
// pedido (PedidoDiagnostico)
{
  "turma": "2º B", "prova": "Prova 3 — Equações e funções", "totalAlunos": 16, "corrigidos": 15,
  "perfis": { "lacuna": 13, "lapso": 1, "domina": 1 },  // travaram numa habilidade / erraram sem padrão / acertaram tudo
  "questoes": [{ "n": 2, "enunciado": "...", "conteudo": "Propriedade distributiva", "acertos": 7, "erros": 8, "brancos": 0 }],
  "lacunas": [{                                         // da que mais trava para a que menos trava (1 a 10)
    "skill": "int_mult", "nome": "Multiplicação de inteiros", "bncc": "EF07MA04", "serie": "7º",
    "atual": false,          // true = conteúdo da própria prova
    "alunos": 9,             // raiz do erro é esta
    "tocaram": 9,            // erraram alguma questão por causa dela
    "questoes": [2, 3, 4],
    "caminho": ["Propriedade distributiva", "Multiplicação de inteiros"],
    "erros": ["−2·(−3) = −6"], "concepcoes": ["Acha que (−)·(−) = (−)"]
  }]
}

// resposta (RespostaDiagnostico)
{
  "diagnostico": {
    "manchete": "9 de 15 alunos erram a regra de sinais e isso derruba a distributiva, o Δ e o vértice",
    "resumo": "2 ou 3 frases sobre o quadro geral",
    "prioridade": "Por onde começar e por quê",
    "padroes": [{                                       // 1 a 4, do mais importante para o menos
      "skill": "int_mult", "nome": "...", "bncc": "...", "serie": "7º", "atual": false,
      "alunos": 9, "tocaram": 9, "questoes": [2, 3, 4],   // copiados do pedido, nunca do modelo
      "titulo": "Regra de sinais na multiplicação",
      "oQueErram": "...", "deOndeVem": "...", "impacto": "...",
      "evidencias": ["−2·(−3) = −6"]                     // só trechos que vieram no pedido
    }]
  },
  "fonte": "agente", "modelo": "..."
}
```

400 se o pedido estiver fora do formato; 500 se o modelo falhar duas vezes (o front mostra o diagnóstico só com as contagens). Mesmo cache por pedido do plano. No Mapa da turma, o plano espera o diagnóstico ficar pronto e o leva junto no pedido.

## Fluxo no front

1. `POST /api/turmas` quando o professor cria a turma.
2. `POST /api/turmas/:id/avaliacoes` quando ele começa a corrigir uma prova.
3. Cada foto: `POST /api/provas` com `avaliacaoId` (+ `alunoId`/`aluno` se ele escolheu o aluno).
4. Se vier sem aluno ou com o nome errado: `PATCH /api/provas/:id`.
5. Mapa: `GET /api/avaliacoes/:id/mapa`. Ficha do aluno: `GET /api/alunos/:id`. Evolução: `GET /api/turmas/:id/desempenho`.

## Onde os dados ficam

- Local: `degrau/data/cadastro/{turmas,alunos,avaliacoes}/<id>.json` e `degrau/data/resultados/<prova>.json|.jpg`. Para zerar, apague essas pastas.
- Supabase (com `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, obrigatório na Vercel): os mesmos caminhos no bucket privado `degrau` do Storage, criado sozinho. Todo acesso passa por `src/armazem.ts`.
- Os tipos estão em `src/schemas.ts` (cadastro) e `src/desempenho.ts` (respostas de desempenho).
