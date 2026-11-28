# Raiz — Design

Guia de identidade visual e de interface do **Raiz** ("o stack trace da turma"): a ferramenta que mostra ao professor por que cada aluno errou, até a habilidade-raiz.

Este documento tem duas partes:

1. **Identidade do Raiz** — o que já está implementado (fonte da verdade: [`web/src/app/globals.css`](web/src/app/globals.css), [`web/src/components/ui.tsx`](web/src/components/ui.tsx)).
2. **Diretrizes Apple** — princípios das skills `apple-design` (movimento) e `apple-hig` (layout) que adotamos como régua para novas telas.

> Regra de ouro: se um valor já existe como token, use o token. Não escreva hex, sombra ou raio "na mão" em componentes.

---

## 1. Conceito: "caderno refinado"

Preto e branco sóbrios, com cor apenas em detalhes pequenos: azul, laranja, vermelho, amarelo e verde. Botões primários são **pretos**.

- **Neutro por padrão, cor por exceção.** Superfícies, texto e botões são preto, branco e cinza. A cor aparece só em pontos pequenos (selos, pontos de status, barras, ícones) e no mapa de calor (erro → habilidade-raiz), que é o centro visual.
- **Metáfora de correção em papel**: a prova é uma folha pautada, o erro é marcado com caneta vermelha, anotações do professor usam letra manuscrita. Isso vale para a folha da prova, não para o resto da interface.
- **Tom**: sério, sóbrio, confiável — uma ferramenta de trabalho, não um brinquedo. Português do Brasil, linguagem direta, sem jargão técnico para o professor.
- **Sem ludicidade**: nada de cantos exagerados, setas decorativas, emojis ou animações que "saltitam". Se um elemento só está ali para ser simpático, tire.

---

## 2. Cores

Definidas em `@theme` no `globals.css` (viram utilitários Tailwind: `bg-paper`, `text-ink-soft`, `border-line`…).

### Superfícies e linhas
| Token | Hex | Uso |
|---|---|---|
| `paper` | `#fafafa` | Fundo da aplicação |
| `paper-deep` | `#f2f2f2` | Chips neutros, hover de itens, código BNCC |
| `surface` | `#ffffff` | Cards, painéis elevados |
| `line` | `#e5e5e5` | Bordas padrão |
| `line-strong` | `#d0d0d0` | Bordas de ênfase, indicadores inativos |

### Tinta (texto)
| Token | Hex | Uso |
|---|---|---|
| `ink` | `#0a0a0a` | Texto principal, **botão primário (preto)** |
| `ink-soft` | `#585858` | Texto secundário, ícones de navegação |
| `ink-faint` | `#8a8a8a` | Metadados, eyebrows, contagens |

### Cores de destaque — um papel por cor, só em detalhes pequenos
| Token | Hex | Significado (e **só** este) |
|---|---|---|
| `brand` / `brand-soft` | `#2456d6` / `#e6edfc` | Azul: informação, "lendo raciocínio", pautas da folha |
| `orange` / `orange-soft` | `#e8661a` / `#fdebdc` | Laranja: destaque pontual / atenção moderada (ex.: nível 2–3 do calor) |
| `pen` / `pen-soft` | `#d9412f` / `#fbe7e2` | Vermelho: **erro / habilidade-raiz** (a caneta vermelha) |
| `amber` / `amber-soft` | `#e6b012` / `#fcf3d2` | Amarelo: em andamento, fotos sem correção |
| `sage` / `sage-soft` | `#2f9e63` / `#e0f3e8` | Verde: acerto, concluído |

**Regra de dosagem**: cor ocupa pouco espaço — um ponto, um selo, um segmento de barra, um ícone. Nunca fundo de seção ou botão grande colorido. Botões são sempre pretos (`primary`) ou neutros (`soft` cinza / `ghost`).

### Escala de calor (mapa)
`heat-0 #efebe2` → `heat-1 #f6dfb4` → `heat-2 #f3b98b` → `heat-3 #ec8466` → `heat-4 #d9412f` (inalterada)

Neutro → âmbar → coral → vermelho. Use sempre via `heatColor()` / `heatOf()` ([`lib/data.ts`](web/src/lib/data.ts)); nunca invente uma escala paralela.

### Regras de cor
- **Nunca reuse uma cor para dois significados** (HIG). `pen` é erro/raiz — não use para decoração, títulos ou contagens neutras. Se algo só precisa de ênfase, use `ink`.
- Cor nunca é o único sinal: acompanhe com ícone, rótulo ou posição (acessibilidade).
- Toda cor nova precisa de variante **clara, escura e de alto contraste**. Hoje só existe o tema claro; ao introduzir dark mode, defina as três.
- Contraste mínimo de texto: 4.5:1 (3:1 para texto grande). `ink-faint` é só para metadados — nunca para informação essencial.

---

## 3. Tipografia

Quatro famílias, cada uma com função fixa (carregadas via `next/font` em [`layout.tsx`](web/src/app/layout.tsx)):

| Token | Fonte | Função |
|---|---|---|
| `font-sans` | Inter | Interface, corpo de texto, botões |
| `font-display` | Fraunces (SOFT, opsz) | Títulos de página e números de destaque |
| `font-mono` | JetBrains Mono | Códigos BNCC, ids, dados técnicos |
| `font-hand` | Caveat | **Somente** anotações "à mão" do professor/IA na prova |

### Escala em uso
- Título de página: `font-display text-2xl (24px); saudação da tela inicial `text-4xl (36px) font-medium leading-tight tracking-tight` (Fraunces com `SOFT` em 0 — serifa firme, não arredondada)
- Título de seção: `font-display text-lg` / `text-xl`; título de cartão: `text-xl`
- Eyebrow: `text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint`
- Corpo: `text-sm` (14px); metadados `text-xs`
- Código/BNCC: `font-mono text-[11px] tracking-tight`
- Números que mudam: sempre `tabular-nums`

### Princípios (apple-design §15)
- **Tracking depende do tamanho**: títulos grandes com tracking negativo (`tracking-tight`), corpo próximo de 0, textos pequenos/caixa-alta com tracking positivo (como o eyebrow). Nunca um valor único.
- **Leading inversamente proporcional ao tamanho**: `leading-tight` em títulos, mais solto no corpo.
- Hierarquia = **peso + tamanho + leading** juntos, não só tamanho.
- Prefira `rem`/Tailwind a px fixos em espaçamento para respeitar o tamanho de texto do usuário.
- Mínimo de ~11px apenas para metadados mono; texto de leitura nunca abaixo de 14px. A interface é compacta: corpo e rótulos em `text-sm`, sem `text-base` em cartões.

---

## 4. Forma, profundidade e superfícies

### Raios
Cantos **macios**: superfícies bem arredondadas, e **botões em pílula**.
| Uso | Valor |
|---|---|
| Card padrão (`.card`) | `--radius-card` 16px |
| Painéis grandes / palco / folha | `rounded-2xl` (16px) |
| **Botões** e chips de filtro | `rounded-full` (pílula) |
| Itens de lista, tags, ícones em quadrado | `rounded-xl` (12px) |
| Detalhes mínimos (trilhos, marcas) | `rounded-sm` / `rounded-md` |
| Avatares, pontos de status, anéis, trilhos de barra | `rounded-full` (só formas que são círculos de fato) |

**Proibido**: `rounded-3xl` ou maior e `rounded-full` em card ou painel. Pílula só em botão e chip de filtro.

Raio de um filho = raio do pai − padding (cantos concêntricos). Cantos contínuos ("squircle") só vale o esforço em logo/ícone; no resto, `border-radius` comum basta (HIG). Com raios pequenos, o canto concêntrico quase some — não calcule, use o mesmo token ou o próximo menor.

### Sombras (use só estas três)
- `shadow-card` — card em repouso (quase imperceptível, só separa do papel; a borda `line` faz o trabalho principal)
- `shadow-lift` — elemento flutuante ou acionável (botão primário, barra de processamento)
- `shadow-paper` — a folha da prova sobre o fundo

### Texturas
- `body::before`: grão sutil de papel (opacidade 0.35). Não remover; não adicionar outras texturas globais.
- `.ruled`: folha pautada da prova.
- `.dotgrid`: palco pontilhado do mapa.

### Materiais translúcidos (apple-design §12)
Chrome flutuante usa `bg-… /80–90 + backdrop-blur` (sidebar `bg-paper/80`, barra de processamento `bg-surface/90`). Regras:
- Nunca empilhar uma superfície translúcida clara sobre outra.
- Superfícies maiores = sombra mais profunda.
- Prefira fade/blur de borda a divisor de 1px quando o conteúdo rola sob o chrome.
- Respeitar `prefers-reduced-transparency` (trocar por fundo sólido) e `prefers-contrast: more` (borda definida).

---

## 5. Layout e espaçamento (apple-hig)

- **Hierarquia pela posição**: o mais importante fica no topo e na borda inicial (esquerda). Alinhamento consistente comunica ordem antes de cor ou tamanho.
- **Proximidade = relação**: espaçamento menor entre itens relacionados, maior entre grupos. Para sub-grupos use padding/alinhamento, **não** cards dentro de cards.
- **Separar grupos** com borda, mudança de fundo ou divisor — não só gap.
- **Margens**: conteúdo (fundos, artes) pode ir até a borda; controles interativos ficam sempre recuados.
- **Evite elementos full-width por padrão**; larguras de referência: sidebar 248px; coluna de conteúdo da tela inicial `max-w-[820px]` com `px-8 py-8`; cartões com padding `p-5` e espaço entre cartões `gap-3`.
- **Divulgação progressiva**: caminho comum primeiro, avançado um nível abaixo; sinalize que existe mais (visibilidade parcial, controle de expandir).
- **Wayfinding**: toda tela responde a "onde estou? para onde posso ir? como saio?". Nunca prender o usuário.
- **Rótulos específicos**: nomeie pelo conteúdo ("Avaliações", "Mapa"), não por guarda-chuvas vagos.

### Verificação geométrica
Antes de declarar "centralizado", "sem sobreposição" ou "espaçamento igual": meça com `getBoundingClientRect()`. Em linhas de itens repetidos, compare distância **centro a centro** (±1px) e teste com o **maior rótulo** na **menor largura** suportada. Espaçamento desigual em itens repetidos é defeito crítico, não detalhe.

---

## 6. Componentes

Fonte: [`ui.tsx`](web/src/components/ui.tsx), [`sidebar.tsx`](web/src/components/sidebar.tsx). Reuse antes de criar.

| Componente | Notas |
|---|---|
| `Button` | Variantes `primary` (preto `ink`, texto branco), `soft` (cinza `paper-deep`), `ghost`. `rounded-full` (pílula), **só texto** (sem ícone). Hover muda só a cor; press `scale 0.98`. |
| `Avatar` | Cor própria do aluno, anel branco; `ring` opcional para destaque. |
| `StatusRing` | Anel de progresso por estado; pulso apenas em estados "ocupados". |
| `SkillChip` | `pen` para habilidade-raiz, `ink` para neutra. Ponto + nome + série. |
| `Bncc` | Código da habilidade em mono sobre `paper-deep`. |
| `SegmentedBar` | Barra horizontal segmentada (estilo "janela de contexto"), **sem texto dentro**: barra fina (`h-1.5`, pontas arredondadas), segmentos em ordem (`brand` azul = corrigidas/revisadas, `orange` = fotos batidas ainda sem correção) e trilho cinza claro `#e2e2e2` para o que falta. Sempre acompanhada de legenda com cor + nome + número (cor nunca é o único sinal); `role=img` com `aria-label`. |
| `Counter` | Número animado com `tabular-nums`. |
| `SectionTitle` | Eyebrow + título display + ações à direita. |
| `Logo` | Quadrado `ink` com nó e raízes; ponto vermelho = a raiz do erro. |
| `.card` | Superfície branca, borda `line`, `shadow-card`, raio 12px. |

### Botões (HIG)
- **Importância pelo estilo, não pelo tamanho**: a ação principal é `primary`; as demais `soft`/`ghost`, todas do mesmo tamanho.
- **No máximo 1–2 botões proeminentes por tela.**
- Sobre conteúdo colorido, rótulo monocromático.
- **Sem setas, chevrons ou ícones dentro de botões.** O rótulo, um verbo claro ("Continuar revisão", "Ver mapa"), já diz para onde vai; seta é enfeite e polui. Ícone só quando o botão não tem texto (fechar, câmera) — e aí com `aria-label`.
- Sem animação de deslize/salto em hover (`translate-x`, `y: -1`). Feedback de hover = mudança sutil de cor.
- Formato de pílula (`rounded-full`).
- Todo controle custom tem **estado de press** — e ele aparece no `pointerdown`, não no soltar.

### Alvos de toque
- **Mínimo 44×44 px** de área clicável em qualquer elemento interativo (ícones, chevrons, checkboxes). O visual pode ser menor; aumente a área com padding.

### Navegação
- A sidebar é **só navegação**; ações do conteúdo ficam em toolbar/cabeçalho da página.
- Nunca esconder/desabilitar um item porque a seção está vazia — mantenha e explique o estado vazio dentro dela.
- Rótulos de uma palavra quando possível; ícones `lucide-react` com mesmo tamanho e traço (17–18px). Não misturar conjuntos de ícones. Centralizar ícones assimétricos **opticamente**.
- Badges só para algo que realmente exige atenção.
- **Sidebar**: Início; **Avaliações** como grupo fixo com a cascata sempre à vista (Todas, Captura, Correção, Mapa da turma, Grupos, Relatório), ligada por linhas de árvore com cotovelo arredondado; e **Turmas** (atalho para `/avaliacoes?turma=<id>`). Todo item leva a uma tela real; sem links mortos. **Item atual = barrinha de tinta (`ink`, 3px) na borda esquerda + texto em negrito** — sem fundo, cartão ou sombra; a barra desliza entre itens e o cotovelo da árvore escurece. Itens com ≥ 44px de altura e foco visível. Ponto amarelo na turma = tem prova em andamento (com texto para leitores de tela). Rodapé só mostra o professor.
- **Sidebar retrátil**: botão no topo recolhe para uma faixa de 72px só com ícones (a escolha é lembrada); recolhida, Avaliações vira um ícone que leva a Todas.
- **Wayfinding dentro de uma avaliação**: o botão de voltar do cabeçalho leva a Avaliações; a sidebar mantém "Avaliações" ativa.

### Feedback
Quatro tipos: **status** (anel de progresso), **conclusão** (sage), **aviso** (amber), **erro** (pen). Valide inline, não só no envio. Confirmação em diálogo apenas para ações destrutivas e irreversíveis — e com parcimônia.

---

## 7. Movimento (apple-design)

Biblioteca: `motion/react`. Springs padrão em [`ui.tsx`](web/src/components/ui.tsx):

```ts
spring     = { type: "spring", stiffness: 380, damping: 32 }  // UI geral, rápida
softSpring = { type: "spring", stiffness: 180, damping: 24 }  // progresso, preenchimentos
```

### Princípios
1. **Resposta imediata**: feedback no `pointerdown`; nada de timers artificiais no caminho da interação.
2. **Interrompível**: nenhuma animação bloqueia entrada. Anime sempre a partir do valor **atual** na tela, nunca do alvo. Evite CSS `transition`/`@keyframes` em coisas arrastáveis; use springs.
3. **Springs, não durações**: amortecimento crítico (sem overshoot) por padrão; só adicione bounce (~0.8) quando o gesto trouxe momentum (flick, soltar após arrastar).
4. **Manipulação direta 1:1**: ao arrastar, o conteúdo acompanha o ponteiro respeitando o ponto onde foi agarrado (`setPointerCapture`).
5. **Velocidade na transição**: ao soltar, a animação continua na velocidade do dedo; projete o ponto final com momentum antes de escolher o alvo.
6. **Consistência espacial**: entra e sai pelo mesmo caminho (a barra de processamento sobe de baixo e volta para baixo); origem ancorada no elemento que a disparou (`transform-origin`).
7. **Bordas macias**: resistência progressiva (rubber-band) em vez de parada seca.
8. **Só `transform` e `opacity`** em animações; `will-change` apenas quando o movimento é iminente.
9. **Materialize, não só dê fade**: para superfícies de vidro, anime blur e escala juntos.
10. **Multimodal com parcimônia**: som/haptics só em momentos significativos e no mesmo frame do visual.

### Movimento reduzido
`globals.css` já neutraliza animações em `prefers-reduced-motion`. Ao criar movimento novo:
- Troque slides/springs/parallax por **cross-fade curto**; remova overshoot.
- Mantenha mudanças de opacidade/cor que ajudam a entender.
- Sem fundos em movimento de tela cheia nem oscilações lentas contínuas.

---

## 8. Princípios de produto (apple-design §16)

Oito perguntas para revisar qualquer tela nova:

1. **Propósito** — isso serve ao professor decidir o que reensinar? Se não, não entra.
2. **Autonomia** — o professor pode corrigir/ignorar o diagnóstico da IA? Ofereça desfazer fácil.
3. **Responsabilidade** — diagnósticos de IA são sugestões: mostre a evidência (o trecho do raciocínio do aluno), não só a conclusão. Dados de alunos tratados com privacidade; peça acesso à câmera só no momento da captura.
4. **Familiaridade** — metáforas de papel/caderno e padrões conhecidos; elementos iguais se comportam igual e ficam no mesmo lugar.
5. **Flexibilidade** — funciona em desktop (mapa, análise) e celular (captura em `/capturar/[id]`); layouts adaptam, não quebram.
6. **Simplicidade (≠ minimalismo)** — remova o desnecessário, mas não esconda o essencial. Caminho comum primeiro.
7. **Acabamento** — nada é aleatório: todo espaçamento, tempo e alinhamento é uma escolha defensável.
8. **Encanto** — consequência dos sete anteriores, não confete por cima. A emoção-alvo: *confiança tranquila*.

### Quem usa: professor de escola pública, pouca fluência digital

Esta é a régua mais forte do produto. Quando ela conflitar com qualquer outra seção, vale esta.

- **Pouca informação, muita clareza.** Cada tela/cartão responde a uma pergunta. Se um dado não ajuda a decidir o próximo passo, não aparece.
- **Só mostre o que a plataforma realmente sabe.** Ela sabe o total de alunos da turma, quantas fotos foram batidas e quantas provas foram corrigidas e revisadas. Nunca exiba percentuais ou números inventados.
- **Linguagem do dia a dia**: "fotos tiradas", "provas revisadas", "Continuar revisão". Sem jargão (captura, diagnóstico, pipeline, status) e sem siglas.
- **Texto legível, não gigante**: nada abaixo de 14px (`text-sm`) em cartões de ação; títulos de cartão em `font-display text-xl`. `text-xs` fica só para metadados secundários, nunca para o essencial.
- **Um botão por cartão, com verbo claro** e alvo ≥ 44px de altura.
- **Sem steppers, badges de estado ou barras de pipeline na tela inicial.** O botão já leva ao passo certo; o professor não precisa entender as etapas.

#### Cartão "Continuar de onde parou"
Contém **apenas**: turma, nome da prova, data da prova, o botão "Continuar revisão", a `SegmentedBar` (azul = corrigidas e revisadas, laranja = fotos batidas sem correção, cinza = alunos sem foto) e a legenda abaixo dela (Total de alunos, Fotos batidas, Corrigidas — cor + nome + número). Layout: turma/prova à esquerda e botão à direita na primeira linha; à esquerda ficam turma, prova, a barra curta (`max-w-[420px]`) e a legenda em uma única linha (corrigidas, fotos, alunos lado a lado, sem quebrar); o botão fica à direita, centralizado na vertical do cartão; cartões empilhados em coluna única; padding `px-5 py-4`. Nada além disso (sem etapas, sem selo "Em andamento"). Implementação: [`page.tsx`](web/src/app/(app)/page.tsx); dados mockados em `PROGRESSO` ([`data.ts`](web/src/lib/data.ts)).

---

## 9. Acessibilidade (checklist)

- [ ] Alvo interativo ≥ 44×44 px
- [ ] Contraste de texto ≥ 4.5:1 (3:1 grande); `ink-faint` só em metadados
- [ ] Informação nunca só por cor
- [ ] Foco visível por teclado em todo controle
- [ ] `prefers-reduced-motion`, `prefers-reduced-transparency` e `prefers-contrast` respeitados
- [ ] Tamanhos em `rem`; layout aguenta texto maior
- [ ] `lang="pt-BR"`; rótulos/`aria-label` em ícones sem texto
- [ ] Nada impresso quebra: elementos `.no-print` somem em `@media print` (a prova é impressa)

---

## 10. Como contribuir

- Novas cores, sombras ou raios → **adicione ao `@theme`**, documente aqui e justifique o papel único.
- Novo componente → coloque em `web/src/components`, reaproveite `cx`, `spring` e os tokens.
- Antes de abrir PR de UI: rode o app (`npm --prefix web run dev`), verifique em largura desktop e mobile, meça o que afirmar sobre alinhamento, e teste com movimento reduzido ligado.
- Dúvida entre duas soluções? Prototipe as duas — um protótipo interativo vale mais que mil mockups estáticos.

### Referências
- Skills: `apple-design` (movimento, gestos, materiais, tipografia, fundamentos) e `apple-hig` (layout, grupos, alvos de toque, cor, ícones, forma).
- Apple HIG: <https://developer.apple.com/design/human-interface-guidelines>
- WWDC 2018 *Designing Fluid Interfaces* · WWDC 2020 *The Details of UI Typography*
