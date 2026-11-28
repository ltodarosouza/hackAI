# Fatto

**O stack trace da turma.** O Fatto mostra ao professor de matemática *por que* cada aluno errou, até a habilidade-raiz, e transforma isso em aulas planejadas para a turma real que ele tem na frente.

> De cada 100 estudantes que terminam o Ensino Médio, só **8,5** aprendem o básico de matemática. **91,5** saem da escola sem saber.
> — SAEB

**Demo:** [hack-ai-ivory.vercel.app](https://hack-ai-ivory.vercel.app/)

```
  8,5%  ██▌
        aprendizado adequado em matemática ao fim do Ensino Médio

 91,5%  ██████████████████████████████████████████████████████████████████████████████████████████████████████████████
        se formam sem saber
```

---

## O problema

Um aluno do 1º ano do Ensino Médio erra uma questão de função. A nota diz: **errou**. Só isso.

O que a nota não diz é que ele errou o Δ porque acha que (−)·(−) = (−), uma ideia que ficou torta no 7º ano e nunca foi consertada. Ele não está "fraco em funções". Está com um degrau quebrado lá embaixo, e tudo o que se apoia nele cai junto.

O professor sabe que isso acontece. Mas, com 30 a 40 alunos por turma, várias turmas e pouco tempo, ele não consegue:

- ler a resolução de cada aluno, linha por linha, em cada prova;
- separar o erro de distração do erro de conceito;
- descobrir de qual ano vem a lacuna;
- planejar aulas diferentes para a turma que *realmente* tem, e não para a turma que o currículo imagina.

O resultado é que a matéria segue em frente enquanto as lacunas se acumulam. É assim que 91,5% chegam ao fim da escola sem a matemática básica: não por falta de esforço do professor, mas por falta de **visibilidade** sobre onde cada aluno travou.

## O que o Fatto faz

O Fatto existe para fechar essa lacuna: **personalizar muito mais as aulas do professor, a partir do que os alunos escreveram de fato**, e mostrar o impacto disso.

1. **O professor fotografa as provas.** Sem planilha, sem digitar nota, sem cadastro de aluno. Os alunos nascem das fotos.
2. **A IA lê o raciocínio, não só a resposta.** Cada linha escrita pelo aluno é transcrita exatamente como está, inclusive os erros.
3. **A matemática é conferida pela matemática.** Um verificador (mathjs) acha a primeira linha em que a conta deixa de bater. A IA não inventa erro que não existe.
4. **O erro vira uma habilidade-raiz.** O modelo explica o que o aluno pensou e aponta o degrau quebrado na escada da BNCC, do 6º ano ao 3º ano do Ensino Médio (frações → números negativos → expressões com letras → equações → funções).
5. **A turma inteira vira um mapa.** O professor vê quantos alunos travaram em cada habilidade, quais erros se repetem e quais lacunas destravam o resto.
6. **O mapa vira plano de aulas.** O Fatto sugere a ordem das aulas e o roteiro de cada uma, retomando cada lacuna **dentro** do conteúdo atual, com os erros reais da turma como exemplo no quadro (sempre sem nome de aluno).

O professor não precisa parar a matéria para dar uma aula de 6º ano. Ele retoma a lacuna no momento exato em que ela atrapalha.

## Para quem

Professores de matemática da escola pública, do 6º ano do Ensino Fundamental ao 3º ano do Ensino Médio. Por isso o plano usa só **quadro, giz e caderno**: sem projetor, sem celular, sem internet em sala.

O plano e o feedback são **só para o professor**. Nada é entregue ao aluno por enquanto: o objetivo é dar ao professor a visão que hoje ele não tem.

## O impacto que queremos mostrar

Corrigir prova não muda nada se o resultado não volta para a sala de aula. O Fatto mede o caminho inteiro:

| Hoje | Com o Fatto |
|---|---|
| Nota: "errou" | Causa: "acha que (−)·(−) = (−)", vinda do 7º ano |
| Mesma aula para toda a turma | Aula organizada pelas lacunas que a turma realmente tem |
| Revisão genérica antes da prova | Retomada de 5 a 20 minutos, dentro do conteúdo atual |
| Lacunas descobertas só no ano seguinte (ou nunca) | Lacunas descobertas na primeira prova |
| Professor corrige por horas | Professor decide, a IA lê e organiza |

A pergunta que guia o projeto: **e se cada professor soubesse, na semana seguinte à prova, qual degrau quebrou para cada aluno?**

---

## Como funciona (por baixo)

```
Foto ──► Preparar ──► Ler (visão) ──► Achar o erro ──► Diagnóstico ──► Plano de aulas ──► Tela
         código       Kimi            mathjs + Qwen    da turma        da turma
```

| Etapa | Quem faz | O que faz |
|---|---|---|
| Preparar | código | corrige rotação e tamanho; modelo e tela olham a **mesma** imagem |
| Ler | modelo de visão | transcreve cada linha do aluno, com a posição na folha |
| Conferir | mathjs | acha a primeira linha em que a conta não bate |
| Explicar | modelo de raciocínio | diz o que o aluno pensou e qual degrau quebrou |
| Diagnosticar a turma | modelo de raciocínio | agrupa os erros por habilidade-raiz |
| Planejar | modelo de raciocínio | ordem e roteiro das aulas, a partir do mapa de pré-requisitos da BNCC |

Tudo é processado antes, sem pressa. A tela só reproduz o resultado, no ritmo de um professor corrigindo. Detalhes em [degrau/docs/fluxo.md](degrau/docs/fluxo.md).

## O repositório

| Pasta | O que é |
|---|---|
| [`web/`](web) | O app do professor (Next.js, React, Tailwind): turmas, captura das provas, correção, mapa de habilidades, diagnóstico e plano de aulas |
| [`degrau/`](degrau) | O backend (Hono + TypeScript): pipeline de correção, escada de habilidades e geração do plano. API em [degrau/docs/api.md](degrau/docs/api.md) |
| [`design.md`](design.md) | Identidade visual: o "caderno refinado", preto e branco com a caneta vermelha marcando o erro |

## Rodar localmente

Requisitos: Node.js e uma chave da [Featherless](https://featherless.ai).

```sh
# backend
cd degrau
npm install
cp .env.example .env        # defina FEATHERLESS_API_KEY
npm run dev                 # porta 8787
npm test
```

```sh
# app do professor
cd web
npm install
npm run dev                 # porta 3000
```

O `web/` conversa com o backend por meio de `DEGRAU_API_URL`. O deploy na Vercel está descrito em [degrau/README.md](degrau/README.md).

## Princípios

- **A IA lê e explica; a matemática confere.** Nunca a IA sozinha decidindo o que está certo.
- **O erro é informação, não punição.** O foco é onde o aluno travou, não a nota.
- **Para o professor, não contra ele.** A ferramenta devolve tempo e visão; a decisão pedagógica continua sendo dele.
- **Sem nome de aluno nos exemplos de aula.** Os erros da turma viram material de quadro, anonimizados.
- **Realidade da escola pública primeiro.** Quadro, giz, caderno.

---

*Fonte do dado de abertura: SAEB (Sistema de Avaliação da Educação Básica), proficiência em matemática ao fim do Ensino Médio.*
