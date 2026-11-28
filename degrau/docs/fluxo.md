# Fluxo de correção do Degrau

Da foto da prova até o círculo vermelho na tela. Cada etapa tem uma entrada, uma saída e um responsável (código ou modelo).

```
Foto ──► 0. Preparar ──► 1. Ler (visão) ──► 2. Achar o erro ──► 3. Roteiro ──► Tela (reprodução)
          código          modelo de visão   mathjs + modelo       código        front
```

Princípio: **tudo é processado antes, sem pressa.** A tela só reproduz o resultado, no ritmo de um professor corrigindo.

---

## Etapa 0 – Preparar a imagem (código, sem IA)

**Entrada:** a foto do celular.
**Saída:** a imagem tratada, que será usada **tanto pelo modelo quanto pela tela**.

1. Corrigir a rotação (o celular grava a orientação nos dados da foto, o EXIF).
2. Redimensionar para uns 2.000 px no lado maior.
3. Opcional: recortar só a folha e endireitar.
4. Guardar essa imagem e as dimensões dela.

> Regra de ouro: **o modelo e a tela olham para a mesma imagem.** Se a tela mostrar uma versão diferente (outro tamanho, outro recorte), as coordenadas não batem.

---

## Etapa 1 – Ler a prova (modelo de visão)

**Modelo:** `moonshotai/Kimi-K3.1-Pro` (Featherless). Alternativas para comparar: `moonshotai/Kimi-K3`, `Qwen/Qwen3.8-27B`, `google/gemma-4-31B-it` (rode `npm run testar-visao`).
**Código:** `src/etapas/ler.ts` · prompt em `src/prompts/leitura.md`.

**Entrada:** a imagem da etapa 0 + o prompt de transcrição.
**Saída:** cada linha escrita pelo aluno, com o texto e a posição.

Regras do prompt:
- Transcrever **exatamente** o que está escrito, inclusive os erros. Não resolver nem corrigir nada.
- Separar por questão; o enunciado impresso não conta como linha do aluno.
- Para cada linha, devolver a caixa: `[x0, y0, x1, y1]`.
- O que estiver ilegível vira `?`, com a confiança baixa.

```json
{
  "questoes": [
    {
      "n": 2,
      "enunciado": "Resolva: 2x − 3(x − 5) = 7",
      "linhas": [
        { "i": 0, "texto": "2x − 3(x − 5) = 7", "caixa": [0.12, 0.41, 0.58, 0.45], "confianca": 0.95 },
        { "i": 1, "texto": "2x − 3x − 15 = 7",  "caixa": [0.12, 0.46, 0.55, 0.50], "confianca": 0.90 }
      ]
    }
  ]
}
```

**Coordenadas:** cada modelo devolve num formato (pixels, escala 0–1000...). O código **converte tudo para 0 a 1**, relativo à imagem da etapa 0. A partir daí ninguém mais se preocupa com isso.

### 1b – Conferência (código + pessoa)

Uma telinha simples que desenha as caixas por cima da foto e mostra o texto lido ao lado. Serve para:
- **Depurar:** ver na hora se o modelo leu certo e se as caixas caem no lugar.
- **Preparar a demo:** nas 16 provas da turma, alguém do time confere e corrige o que for preciso antes de apresentar.

> Essa ferramenta é a primeira coisa a construir depois do teste. Sem ela, vocês trabalham no escuro.

---

## Etapa 2 – Achar o erro

### 2a – Conferir a conta (código, mathjs)

**Código:** `src/etapas/conferirConta.ts`

**Entrada:** as linhas de cada questão.
**Saída:** a primeira linha que não "bate" com a anterior.

- Equações do 1º grau: a linha N tem a mesma solução que a linha N−1? A primeira que não tiver é o erro. (O código avalia os dois lados em alguns valores de x, então não precisa de álgebra simbólica.)
- Expressões (como `f(−2) = 4 − 6`): os dois lados valem o mesmo número?
- Se o código não conseguir interpretar a linha (escrita ambígua), essa questão vai para o modelo decidir sozinho na 2b.

Por que fazer isso: a matemática é conferida **pela matemática**. A IA não inventa um erro que não existe, e isso é um ótimo argumento para os jurados.

### 2b – Explicar o erro e achar o degrau (modelo de raciocínio)

**Modelo:** `Qwen/Qwen3.8-2.4T-A95B` (Featherless).
**Código:** `src/etapas/diagnosticar.ts` · prompt em `src/prompts/diagnostico.md`.

**Entrada:** enunciado + linhas + a linha marcada pela conferência + a lista fixa de degraus.
**Saída (formato fixo, validado com zod):**

```json
{
  "n": 2,
  "erro_linha": 1,
  "trecho": "− 15",
  "escreveu": "−3 · (−5) = −15",
  "certo": "−3 · (−5) = +15",
  "tipo": "sinal na multiplicação de negativos",
  "bilhete": "Menos com menos dá mais. A equação ela sabe montar.",
  "explicacao": "Na linha 2, −3 vezes −5 virou −15. Daí pra frente a conta está certa, mas em cima do número errado.",
  "degrau": "sinais",
  "confianca": 0.9
}
```

- `degrau` só pode ser um dos degraus da escada fixa: `fracoes`, `sinais`, `distrib`, `equacoes`, `funcoes`.
- Linguagem de professor no `bilhete` e na `explicacao`.

### 2c – Juntar a turma (código)

- O degrau de cada aluno é o mais baixo em que ele errou, considerando todas as questões.
- Contagem por degrau ("9 de 16 em Números negativos") e formação dos grupos.

---

## Etapa 3 – Onde desenhar na tela

### Sistema de coordenadas

- Todas as caixas estão em 0 a 1, relativas à imagem.
- No front, a imagem fica dentro de um contêiner com uma camada SVG por cima, do mesmo tamanho. Posição na tela = coordenada × largura ou altura exibida.
- Assim funciona em qualquer tamanho de tela, sem recalcular nada.

### O que é desenhado e onde

| Elemento | Posição |
|---|---|
| Marca-texto | A caixa da linha, varrendo da esquerda para a direita |
| Círculo vermelho | Uma elipse em volta do `trecho` errado (ou da linha inteira), com uma folga |
| Bilhete | Na margem direita, na altura da linha com erro |
| Seta | Do bilhete até o círculo |
| Certo ✓ | No fim da última linha de uma questão correta |

**Circular só o "−15", e não a linha toda:** o modelo de visão dá a caixa da linha inteira. Para achar o trecho, estimem pela proporção de caracteres: se "− 15" fica entre o caractere 7 e o 11 de uma linha de 16, ele ocupa aproximadamente de 44% a 69% da largura da caixa. Não é exato, mas para um círculo à mão funciona. Se ficar ruim, peçam ao modelo de visão a caixa do trecho também.

### Plano B, se as caixas não forem confiáveis

- **Papel pautado:** a linha N fica sempre na mesma altura, então a posição vem da pauta, não do modelo.
- **Último recurso:** mostrar a transcrição ao lado da foto e marcar a linha na transcrição.

---

## Etapa 4 – O roteiro da reprodução (código)

Com tudo pronto, o código monta uma **lista de passos com tempo**, que o front só executa:

```json
[
  { "t": 0.0,  "acao": "cursor_ir",   "para": [0.12, 0.41] },
  { "t": 0.6,  "acao": "marcar",      "linha": [2, 0] },
  { "t": 1.4,  "acao": "narrar",      "texto": "Lendo a questão 2…" },
  { "t": 2.2,  "acao": "marcar",      "linha": [2, 1] },
  { "t": 3.0,  "acao": "pausar",      "segundos": 0.8 },
  { "t": 3.8,  "acao": "reler",       "linha": [2, 1] },
  { "t": 4.6,  "acao": "circular",    "trecho": [2, 1] },
  { "t": 5.4,  "acao": "escrever",    "bilhete": [2, 1] },
  { "t": 6.2,  "acao": "narrar",      "texto": "Aqui! −3 vezes −5 virou −15…" }
]
```

O comportamento humano (pausas, releituras, hesitação antes de circular) mora aqui: é só regra no código que monta o roteiro. O `narrar` também pode alimentar a voz, se ela entrar.

---

## Resumo: modelos por etapa

| Etapa | Quem faz | Modelo |
|---|---|---|
| 0. Preparar | Código | — |
| 1. Ler | Modelo de visão | `moonshotai/Kimi-K3.1-Pro` |
| 1b. Conferir | Código + pessoa | — |
| 2a. Conferir a conta | Código | mathjs |
| 2b. Explicar e achar o degrau | Modelo de raciocínio | `Qwen/Qwen3.8-2.4T-A95B` |
| 2c. Juntar a turma | Código | — |
| 3 e 4. Desenhar e reproduzir | Front | — |

## Ordem de construção

1. **Teste dos modelos de visão** com 3 a 5 fotos reais.
2. **Telinha de conferência** (caixas por cima da foto).
3. **Etapa 2a** (conferência) e **2b** (prompt de diagnóstico), testadas com as transcrições conferidas.
4. **Fechar o JSON final** de uma prova (etapas 1 + 2 juntas) e entregar ao front.
5. **Roteiro e reprodução** no front, primeiro com uma prova, depois com a turma.
6. **Rodar as 16 provas**, conferir na telinha e salvar o resultado para a demo.
