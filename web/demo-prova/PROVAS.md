# Provas respondidas da demo

Cinco provas manuscritas (Prova 3 — Equações e funções, 2º B) em `public/demo/provas/`,
para os jurados enviarem na captura de cada aluno e verem o agente corrigir ao vivo.
Também ficam servidas em `/demo/provas/prova-<aluno>.jpg`.
Para regerar: `node demo-prova/gerar-provas.mjs` (precisa do Chrome e de internet para as fontes).

Gabarito: 1) x = 3 · 2) 2x + 6 · 3) x' = 1, x'' = −6 · 4) V = (2, −1) · 5) x = 1

| Aluno | Arquivo | Nota | Questões certas | Erros que o agente deve achar |
|---|---|---|---|---|
| Henrique Alves | `prova-henrique-alves.jpg` | 6,0 | 1, 3, 5 | **Q2** distributiva só no 1º termo (−2x − 3). **Q4** xv certo, mas yv = 4 − 8 + 3 = 1 (lapso de conta) |
| João Pedro | `prova-joao-pedro.jpg` | 4,0 | 2, 4 | **Q1** troca de membro sem trocar o sinal (x = 1). **Q3** usou +b em vez de −b (raízes 6 e −1). **Q5** esqueceu de multiplicar 1/3 pelo mmc (x = 4/3) |
| Lucas Ferreira | `prova-lucas-ferreira.jpg` | 8,0 | 1, 2, 4, 5 | **Q3** produto nulo com lado direito ≠ 0: x(x + 5) = 6 ⇒ x = 6 |
| Mateus Ribeiro | `prova-mateus-ribeiro.jpg` | 6,0 | 1, 2, 3 | **Q4** quase em branco (fórmula riscada, "não lembro como faz"). **Q5** soma numeradores e denominadores (x = 19/6) |
| Sofia Andrade | `prova-sofia-andrade.jpg` | 2,0 | 5 | **Q1** −7 vira 8 − 7 (x = 1/5). **Q2**, **Q3**, **Q4** regra de sinais (−)·(−) = (−); Q5 certa, com um rabisco |

A prova mocada do João Pedro (`public/demo/prova-joao.jpg`, usada só com `NEXT_PUBLIC_PROVA_MOCADA=1`) é outra: erros de sinal nas questões 2, 3 e 4.
