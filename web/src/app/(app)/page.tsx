"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ANTERIORES, FOLHAS_DA_TURMA, PENDENTES, PROVA } from "@/lib/data";
import { ExamThumb } from "@/components/exam-paper";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";
import { Counter, SegmentedBar, cx, softSpring } from "@/components/ui";
import { alunosDaTurma, turmaId, useConta } from "@/lib/conta";
import { corDaTurma, rotaProvaDemo, rotaTurma } from "@/lib/rotas";

const MAX_VISIVEIS = 6;
const PEN = "#d9412f";
const PENCIL = "#2f3554";

/** cores dos post-its, reaproveitadas em tudo que é dado na tela inicial */
const POSTIT = {
  rosa: "#f5b49c",
  amarelo: "#f3d46e",
  azul: "#a9c1f4",
  verde: "#a5d9ba",
};
/** mesmos tons um pouco mais saturados, para as barras e legendas dentro dos cards brancos */
const TINTA = {
  rosa: "#f0967a",
  amarelo: "#ebbf3c",
  azul: "#86a6ef",
};

const MESES = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];
const MESES_LONGOS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "26 nov" -> chave ordenável (mês*100 + dia) */
function chaveData(d: string) {
  const [dia, mes] = d.split(" ");
  return MESES.indexOf(mes) * 100 + Number(dia);
}
function rotuloData(d: string) {
  const [dia, mes] = d.split(" ");
  return `${dia} de ${MESES_LONGOS[MESES.indexOf(mes)]}`;
}

const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { ...softSpring, delay: i * 0.07 },
  }),
};

/** inclinação determinística, para as folhas não ficarem todas alinhadas */
const tilt = (i: number) => [-1.4, 0.9, -0.6, 1.2, -1, 0.7][i % 6];

export default function Inicio() {
  const { conta } = useConta();
  const primeiroNome = conta?.nome.split(" ")[0];
  const turmas = conta?.turmas ?? [];

  // mais recente primeiro, agrupado pela data de aplicação da prova
  const visiveis = [...PENDENTES]
    .sort((a, b) => chaveData(b.data) - chaveData(a.data))
    .slice(0, MAX_VISIVEIS);
  const grupos: {
    data: string;
    itens: { p: (typeof visiveis)[number]; idx: number }[];
  }[] = [];
  visiveis.forEach((p, idx) => {
    const g = grupos.find((x) => x.data === p.data);
    if (g) g.itens.push({ p, idx });
    else grupos.push({ data: p.data, itens: [{ p, idx }] });
  });
  const aguardando = PENDENTES.reduce(
    (n, p) => n + p.capturadas - p.revisadas,
    0,
  );
  const fichas = [
    {
      valor: aguardando,
      rotulo: "fotos aguardando correção",
      fita: POSTIT.rosa,
      destaque: true,
    },
    {
      valor: PENDENTES.length,
      rotulo: "provas pendentes",
      fita: POSTIT.amarelo,
    },
    {
      valor: PENDENTES.reduce((n, p) => n + p.revisadas, 0),
      rotulo: "alunos corrigidos",
      fita: POSTIT.azul,
    },
    {
      valor: ANTERIORES.length,
      rotulo: "provas concluídas",
      fita: POSTIT.verde,
    },
  ];

  return (
    <div className="dotgrid min-h-screen">
      <div className="mx-auto max-w-[880px] px-5 py-8 pb-24 sm:px-8">
        {/* saudação */}
        <motion.header
          initial="hidden"
          animate="show"
          custom={0}
          variants={fadeUp}
          className="mb-10"
        >
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Sexta-feira, 28 de novembro
          </p>
          <h1 className="font-display text-[34px] font-medium leading-[1.15] tracking-tight sm:text-4xl">
            {primeiroNome ? `Bom dia, ${primeiroNome}.` : "Bom dia."}{" "}
            <span className="text-ink-soft">Vamos descobrir </span>
            <span className="relative inline-block">
              por quê
              <svg
                className="absolute -bottom-1.5 left-0 w-full"
                viewBox="0 0 200 12"
                preserveAspectRatio="none"
              >
                <motion.path
                  d="M2 8 C 50 2, 120 12, 198 5"
                  stroke={PEN}
                  strokeWidth="3.5"
                  fill="none"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ delay: 0.5, duration: 0.7, ease: "easeOut" }}
                />
              </svg>
            </span>
            <span className="text-ink-soft">.</span>
          </h1>
        </motion.header>

        {/* fichas: caem na mesa, presas com fita */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
          {fichas.map((f, i) => (
            <motion.div
              key={f.rotulo}
              initial={{ opacity: 0, y: -36, rotate: tilt(i) * 6, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, rotate: tilt(i), scale: 1 }}
              transition={{
                type: "spring",
                stiffness: 240,
                damping: 17,
                delay: 0.15 + i * 0.08,
              }}
              whileHover={{ rotate: 0, y: -3 }}
              className="relative bg-surface px-5 pb-4 pt-6"
              style={{ boxShadow: "var(--shadow-card)", borderRadius: 6 }}
            >
              {/* fita adesiva */}
              <span
                className="absolute -top-2.5 left-1/2 h-5 w-14 -translate-x-1/2 opacity-80"
                style={{
                  background: f.fita,
                  rotate: `${-tilt(i) * 3}deg`,
                  boxShadow: "0 1px 1px rgb(10 10 10 / .06)",
                }}
              />
              <p className="relative inline-block font-display text-[40px] font-medium leading-none tracking-tight">
                <Counter value={f.valor} />
                {f.destaque && f.valor > 0 && <PenCircle delay={1} />}
              </p>
              <p className="mt-3 text-sm leading-snug text-ink-soft">
                {f.rotulo}
              </p>
            </motion.div>
          ))}
        </div>

        {/* suas turmas: cada uma leva às provas, grupos e alunos dela */}
        {turmas.length > 0 && (
          <motion.section
            initial="hidden"
            animate="show"
            custom={3}
            variants={fadeUp}
            className="mt-12"
          >
            <h2 className="mb-4 font-display text-2xl font-medium tracking-tight">
              Suas turmas
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {turmas.map((t) => {
                const alunos = alunosDaTurma(t);
                const emAndamento = PENDENTES.some((p) => p.turma === t.nome);
                return (
                  <Link key={t.id} href={rotaTurma(t.id)} className="group block min-h-11">
                    <motion.div
                      whileHover={{ y: -3 }}
                      transition={softSpring}
                      className="card relative h-full overflow-hidden px-5 pb-5 pt-7"
                    >
                      {/* faixa no topo, na cor da turma */}
                      <span
                        aria-hidden
                        className="absolute inset-x-0 top-0 h-2"
                        style={{ background: corDaTurma(t.id) }}
                      />
                      <p className="font-display text-2xl font-medium leading-tight tracking-tight">
                        {t.nome}
                      </p>
                      <p className="mt-1 text-sm text-ink-soft">
                        {alunos > 0
                          ? `${alunos} ${alunos === 1 ? "aluno" : "alunos"}`
                          : "sem alunos ainda"}
                      </p>
                      {emAndamento && (
                        <p className="mt-2 text-sm font-medium text-amber">
                          prova em andamento
                        </p>
                      )}
                    </motion.div>
                  </Link>
                );
              })}
            </div>
          </motion.section>
        )}

        {/* ação principal: a pilha de provas na mesa */}
        <motion.div
          initial="hidden"
          animate="show"
          custom={4}
          variants={fadeUp}
          className="mt-12"
        >
          <div className="group block">
            <motion.div
              initial="rest"
              animate="rest"
              whileHover="hover"
              className="card relative flex flex-col items-start gap-6 overflow-hidden p-6 sm:flex-row sm:items-center sm:gap-8"
            >
              <PilhaDeProvas />
              <div className="flex-1">
                <p className="font-display text-[26px] font-medium leading-tight tracking-tight">
                  Nova correção
                </p>
                <p className="mt-1 max-w-[340px] text-sm text-ink-soft">
                  Crie a avaliação da turma e fotografe as provas pelo celular. A
                  gente lê o raciocínio de cada aluno.
                </p>
                <NovaAvaliacaoButton variant="primary" className="mt-4" />
              </div>
            </motion.div>
          </div>
        </motion.div>

        {/* continuar de onde parou */}
        {PENDENTES.length > 0 && (
          <motion.section
            initial="hidden"
            animate="show"
            custom={5}
            variants={fadeUp}
            className="mt-14"
          >
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2 className="font-display text-2xl font-medium tracking-tight">
                Continuar de onde parou
              </h2>
              <span
                className="font-hand text-[22px] leading-none"
                style={{ color: PENCIL }}
              >
                {PENDENTES.length} {PENDENTES.length === 1 ? "prova" : "provas"}{" "}
                na pilha
              </span>
            </div>

            <div className="flex flex-col gap-8">
              {grupos.map((g) => (
                <div key={g.data}>
                  <p className="mb-3 flex items-center gap-3 font-hand text-[22px] leading-none text-ink-soft">
                    {rotuloData(g.data)}
                    <svg
                      className="h-2 flex-1"
                      viewBox="0 0 300 8"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M1 4 C 80 2, 160 6, 299 3"
                        stroke="#d0d0d0"
                        strokeWidth="1.5"
                        fill="none"
                        strokeLinecap="round"
                      />
                    </svg>
                  </p>
                  <div className="flex flex-col gap-4">
                    {g.itens.map(({ p, idx }) => (
                      <motion.div
                        key={p.id}
                        initial={{ opacity: 0, y: 22, rotate: tilt(idx) * 1.5 }}
                        animate={{ opacity: 1, y: 0, rotate: 0 }}
                        transition={{ ...softSpring, delay: 0.45 + idx * 0.08 }}
                        className="relative"
                      >
                        <motion.div
                          initial="rest"
                          animate="rest"
                          whileHover="hover"
                          className={cx(
                            "card flex flex-wrap items-center gap-5 px-5 sm:flex-nowrap",
                            idx === 0 ? "py-6" : "py-4",
                          )}
                        >
                          <FolhaDaTurma
                            turma={p.turma}
                            camadas={p.capturadas > 0 ? 3 : 1}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2.5 font-display text-xl font-medium tracking-tight">
                              <span
                                aria-hidden
                                className="h-3 w-3 shrink-0 rounded-full"
                                style={{ background: corDaTurma(turmaId(p.turma)) }}
                              />
                              Turma {p.turma}
                            </p>
                            <p className="mt-0.5 text-sm text-ink-soft">
                              {p.titulo}
                            </p>
                            <div className="mt-3 max-w-[420px]">
                              <SegmentedBar
                                total={p.alunos}
                                label={`${p.revisadas} corrigidas, ${p.capturadas} fotos batidas, de ${p.alunos} alunos`}
                                segments={[
                                  { value: p.revisadas, color: TINTA.azul },
                                  {
                                    value: p.capturadas - p.revisadas,
                                    color: TINTA.rosa,
                                  },
                                ]}
                                track={`${TINTA.amarelo}59`}
                              />
                              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
                                <Legenda
                                  cor={TINTA.azul}
                                  n={p.revisadas}
                                  rotulo="corrigidas"
                                />
                                <Legenda
                                  cor={TINTA.rosa}
                                  n={p.capturadas}
                                  rotulo="fotos"
                                />
                                <Legenda
                                  cor={TINTA.amarelo}
                                  n={p.alunos}
                                  rotulo="alunos"
                                />
                              </ul>
                            </div>
                          </div>
                          {p.id === PROVA.id ? (
                            <Link
                              href={rotaProvaDemo("correcao")}
                              className={cx(
                                "inline-flex min-h-11 shrink-0 items-center rounded-full px-5 text-sm font-semibold transition-colors",
                                idx === 0
                                  ? "bg-ink text-white shadow-lift hover:bg-[#2a2a2a]"
                                  : "bg-paper-deep text-ink hover:bg-line",
                              )}
                            >
                              Continuar
                            </Link>
                          ) : (
                            <Link
                              href={rotaTurma(turmaId(p.turma))}
                              className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-paper-deep px-5 text-sm font-semibold text-ink transition-colors hover:bg-line"
                            >
                              Ver turma
                            </Link>
                          )}
                        </motion.div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.section>
        )}
      </div>
    </div>
  );
}

function Legenda({
  cor,
  n,
  rotulo,
}: {
  cor: string;
  n: number;
  rotulo: string;
}) {
  return (
    <li className="flex items-center gap-2 whitespace-nowrap">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: cor }} />
      <span className="font-semibold tabular-nums text-ink">{n}</span> {rotulo}
    </li>
  );
}

/** círculo de caneta vermelha em volta de um número */
function PenCircle({ delay }: { delay: number }) {
  return (
    <svg
      className="pointer-events-none absolute -inset-x-3 -inset-y-2 h-[calc(100%+16px)] w-[calc(100%+24px)] overflow-visible"
      viewBox="0 0 100 60"
      preserveAspectRatio="none"
    >
      <motion.path
        d="M 14 34 C 8 12, 72 2, 92 18 C 104 30, 88 54, 52 56 C 22 58, 2 46, 6 30 C 8 20, 24 12, 38 10"
        fill="none"
        stroke={PEN}
        strokeWidth={2.2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ delay, duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
      />
    </svg>
  );
}

/** três provas de verdade empilhadas; abrem em leque no hover */
function PilhaDeProvas() {
  const folhas = FOLHAS_DA_TURMA;
  const leque = [
    { rest: { rotate: -7, x: -6, y: 4 }, hover: { rotate: -16, x: -26, y: 8 } },
    { rest: { rotate: 4, x: 6, y: 2 }, hover: { rotate: 12, x: 26, y: 4 } },
    { rest: { rotate: -1.5, x: 0, y: 0 }, hover: { rotate: -2, x: 0, y: -6 } },
  ];
  return (
    <div className="relative mx-auto h-[132px] w-[100px] shrink-0 sm:mx-0 sm:ml-4">
      {folhas.map((st, i) => (
        <motion.div
          key={st.id}
          className="absolute inset-0"
          initial={{ opacity: 0, x: -160, y: -40, rotate: -25 }}
          animate={{ opacity: 1, x: 0, y: 0, rotate: 0 }}
          transition={{
            type: "spring",
            stiffness: 140,
            damping: 15,
            delay: 0.5 + i * 0.12,
          }}
        >
          <motion.div
            variants={{ rest: leque[i].rest, hover: leque[i].hover }}
            transition={softSpring}
          >
            <ExamThumb st={st} corrigida={i === 2} />
          </motion.div>
        </motion.div>
      ))}
    </div>
  );
}

/** mini folha com a turma escrita à mão, com outras folhas por baixo */
function FolhaDaTurma({ turma, camadas }: { turma: string; camadas: number }) {
  const atras = [
    { rest: { rotate: -6, x: -3 }, hover: { rotate: -11, x: -7 } },
    { rest: { rotate: 5, x: 3 }, hover: { rotate: 10, x: 7 } },
  ].slice(0, camadas - 1);
  return (
    <div className="relative h-[60px] w-[46px] shrink-0">
      {atras.map((v, i) => (
        <motion.span
          key={i}
          variants={v}
          transition={softSpring}
          className="ruled absolute inset-0 rounded-[3px]"
          style={{ boxShadow: "0 1px 2px rgb(10 10 10 / .12)" }}
        />
      ))}
      <motion.span
        variants={{ rest: { rotate: -1, y: 0 }, hover: { rotate: 0, y: -3 } }}
        transition={softSpring}
        className="ruled absolute inset-0 grid place-items-center rounded-[3px] font-hand text-[20px] leading-none"
        style={{
          color: PENCIL,
          boxShadow:
            "0 1px 2px rgb(10 10 10 / .12), 0 6px 12px -8px rgb(10 10 10 / .35)",
        }}
      >
        {turma}
      </motion.span>
    </div>
  );
}
