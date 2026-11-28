"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { GROUPS, PROVA, SERIES, SKILL, STUDENTS, groupOf, type Group, type Student } from "@/lib/data";
import { Avatar, Bncc, Counter, SkillChip, cx, softSpring, spring } from "@/components/ui";
import { Fita, POSTIT, assentou, cairNaMesa, tilt } from "@/components/mesa";

/* ==================================================================
   Grupos, versão limpa: neutro (a única cor é o vermelho de lacuna).
   Cada card: rostos num palco de papel → nome e quantos → de quando é a
   lacuna (a linha do tempo do mapa, em miniatura). Nomes, evidências e a
   troca de alunos ficam no "Ver grupo".
   ================================================================== */

const primeiro = (s: Student) => s.nome.split(" ")[0];

type Move = { aluno: Student; de: string; para: string };

export default function Grupos() {
  const [aberto, setAberto] = useState<string | null>(null);
  // ajustes do professor sobre a sugestão da IA (autonomia)
  const [ajuste, setAjuste] = useState<Record<string, string>>({});
  const [ultimo, setUltimo] = useState<Move | null>(null);

  const grupoDe = (s: Student) => ajuste[s.id] ?? groupOf(s).id;
  const alunosDe = (gid: string) => STUDENTS.filter((s) => grupoDe(s) === gid);

  const mover = (aluno: Student, para: string) => {
    const de = grupoDe(aluno);
    if (de === para) return;
    setAjuste((a) => ({ ...a, [aluno.id]: para }));
    setUltimo({ aluno, de, para });
  };

  const desfazer = () => {
    if (!ultimo) return;
    setAjuste((a) => ({ ...a, [ultimo.aluno.id]: ultimo.de }));
    setUltimo(null);
  };

  useEffect(() => {
    if (!ultimo) return;
    const t = setTimeout(() => setUltimo(null), 6000);
    return () => clearTimeout(t);
  }, [ultimo]);

  const grupoAberto = GROUPS.find((g) => g.id === aberto) ?? null;

  return (
    // a mesa do professor: pontilhado na página inteira (design.md §11)
    <div className="dotgrid min-h-[calc(100vh-69px)]">
    <div className="mx-auto max-w-[1240px] px-10 py-8 pb-28">
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Recomposição</p>
          <h1 className="font-display text-2xl font-medium leading-tight tracking-tight">{GROUPS.length} grupos</h1>
        </div>
        <span className="font-hand text-[22px] leading-none text-pencil">{STUDENTS.length} alunos na mesa</span>
      </div>

      {/* fichas presas com fita: caem na mesa uma a uma */}
      <div className="mt-9 grid items-stretch gap-x-5 gap-y-8 md:grid-cols-2 xl:grid-cols-4">
        {GROUPS.map((g, gi) => (
          <GrupoCard key={g.id} g={g} alunos={alunosDe(g.id)} i={gi} onOpen={() => setAberto(g.id)} />
        ))}
      </div>

      {/* desfazer */}
      <AnimatePresence>
        {ultimo && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={spring}
            role="status"
            className="no-print fixed bottom-8 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-3 rounded-full bg-ink py-1.5 pl-2 pr-1.5 text-sm text-white shadow-lift"
          >
            <Avatar st={ultimo.aluno} size={28} />
            <span>
              {primeiro(ultimo.aluno)} → <b className="font-semibold">{GROUPS.find((g) => g.id === ultimo.para)!.titulo}</b>
            </span>
            <button onClick={desfazer} className="min-h-9 rounded-full bg-white/15 px-3.5 font-semibold hover:bg-white/25">
              Desfazer
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {grupoAberto && (
          <VerGrupo key={grupoAberto.id} g={grupoAberto} alunos={alunosDe(grupoAberto.id)} onMover={mover} onClose={() => setAberto(null)} />
        )}
      </AnimatePresence>
    </div>
    </div>
  );
}

/* --------------------------- card do grupo --------------------------- */

const LINHA = [...SERIES].reverse(); // 6º → 7º → 8º → 9º → EM
const MAX_ROSTOS = 5;

function GrupoCard({ g, alunos, i, onOpen }: { g: Group; alunos: Student[]; i: number; onOpen: () => void }) {
  const k = g.raiz ? SKILL[g.raiz] : null;
  const rostos = alunos.slice(0, MAX_ROSTOS);
  const resto = alunos.length - rostos.length;
  const n = rostos.length + (resto > 0 ? 1 : 0);
  const meio = (n - 1) / 2;
  const pousa = assentou(i); // quando esta ficha termina de cair
  // fita na cor do que o grupo é (paleta dos post-its): alunos com lacuna = amarelo; sem lacuna = verde
  const fita = g.raiz ? POSTIT.amarelo : POSTIT.verde;

  return (
    // por fora: a ficha CAI na mesa e assenta torta (entrada)
    <motion.div {...cairNaMesa(i)} className="flex">
      {/* por dentro: no hover o papel endireita e os rostos abrem em leque — o botão em si não se mexe */}
      <motion.button
        onClick={onOpen}
        aria-label={`Ver grupo ${g.titulo}, ${alunos.length} alunos`}
        initial="rest"
        animate="rest"
        whileHover="hover"
        variants={{ rest: { rotate: 0, y: 0 }, hover: { rotate: -tilt(i), y: -3 } }}
        transition={softSpring}
        className="relative flex w-full flex-col bg-surface text-left"
        style={{ boxShadow: "var(--shadow-card)", borderRadius: 6 }}
      >
        <Fita cor={fita} i={i} />

        {/* os rostos caem dentro da ficha depois que ela assenta */}
        <div className="grid h-[104px] w-full place-items-center border-b border-line">
          <div className="flex -space-x-2.5">
            {rostos.map((a, j) => (
              <motion.span
                key={a.id}
                initial={{ opacity: 0, y: -28, rotate: j % 2 ? 14 : -14, scale: 0.6 }}
                animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 16, delay: pousa - 0.35 + j * 0.06 }}
              >
                <motion.span className="block" variants={{ rest: { x: 0 }, hover: { x: (j - meio) * 7 } }} transition={softSpring}>
                  <Avatar st={a} size={40} />
                </motion.span>
              </motion.span>
            ))}
            {resto > 0 && (
              <motion.span
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 18, delay: pousa - 0.35 + rostos.length * 0.06 }}
              >
                <motion.span
                  className="grid h-10 w-10 place-items-center rounded-full bg-paper-deep text-xs font-semibold text-ink-soft shadow-[0_0_0_2px_#fff]"
                  variants={{ rest: { x: 0 }, hover: { x: (n - 1 - meio) * 7 } }}
                  transition={softSpring}
                >
                  +{resto}
                </motion.span>
              </motion.span>
            )}
          </div>
        </div>

      <div className="flex flex-1 flex-col p-5">
        {/* o grupo e quantos */}
        <div className="flex items-end justify-between gap-3">
          <h3 className="font-display text-xl font-medium leading-tight tracking-tight">{g.titulo}</h3>
          <span className="font-display text-[32px] font-medium leading-[0.85] tracking-tight">
            <Counter value={alunos.length} />
          </span>
        </div>

        {/* de quando é a lacuna: mesma linha do tempo do mapa, em miniatura */}
        <div className="mt-5">
          <div className="relative flex items-center justify-between">
            <span className="absolute inset-x-3 top-1/2 h-px -translate-y-1/2 bg-line-strong" />
            {LINHA.map((sr) => {
              const aqui = k?.serie === sr;
              return (
                <span key={sr} className="relative grid w-6 place-items-center">
                <span
                  className={cx(
                    "rounded-full ring-4",
                    aqui ? (sr === "EM" ? "h-3 w-3 bg-ink ring-paper-deep" : "h-3 w-3 bg-pen ring-pen-soft") : "h-1.5 w-1.5 bg-line-strong ring-surface",
                  )}
                />
                </span>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-[12px] text-ink-faint">
            {LINHA.map((sr) => {
              const aqui = k?.serie === sr;
              return (
                <span key={sr} className={cx("w-6 text-center", aqui && (sr === "EM" ? "font-semibold text-ink" : "font-semibold text-pen"))}>
                  {sr === "EM" ? "EM" : sr}
                </span>
              );
            })}
          </div>
          {/* de quando: escrito à mão, a lápis (data curta) */}
          <p className={cx("mt-1.5 font-hand text-[20px] leading-none", k && k.serie !== "EM" ? "text-pen" : "text-pencil/70")}>
            {k ? (k.serie === "EM" ? "conteúdo de agora" : `vem do ${k.serie} ano`) : "sem lacuna"}
          </p>
        </div>

        <span className="mt-auto pt-5">
          <span className="flex min-h-11 items-center justify-center rounded-full bg-paper-deep text-sm font-semibold text-ink">Ver grupo</span>
        </span>
      </div>
      </motion.button>
    </motion.div>
  );
}

/* --------------------------- gaveta: ver grupo --------------------------- */

const DOT = { certa: "bg-sage", errada: "bg-pen", branco: "bg-line-strong" } as const;

function VerGrupo({
  g,
  alunos,
  onMover,
  onClose,
}: {
  g: Group;
  alunos: Student[];
  onMover: (a: Student, para: string) => void;
  onClose: () => void;
}) {
  const [menu, setMenu] = useState<string | null>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && (menu ? setMenu(null) : onClose());
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose, menu]);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-ink/20 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <motion.aside
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={softSpring}
        role="dialog"
        aria-modal
        aria-label={g.titulo}
        onPointerDown={() => menu && setMenu(null)}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[500px] flex-col bg-surface shadow-paper"
      >
        <div className="relative border-b border-line px-7 pb-5 pt-7">
          <button onClick={onClose} aria-label="Fechar" className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full hover:bg-paper-deep">
            <X size={17} />
          </button>
          <h2 className="pr-12 font-display text-[28px] font-medium leading-tight tracking-tight">{g.titulo}</h2>
          <p className="mt-0.5 font-hand text-[22px] leading-tight text-ink-soft">{g.subtitulo}</p>
          {g.raiz && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <SkillChip id={g.raiz} />
              <Bncc code={SKILL[g.raiz].bncc} />
            </div>
          )}
        </div>

        <div className="scroll-thin flex-1 overflow-y-auto px-7 py-5">
          <p className="mb-2 flex items-baseline justify-between text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Alunos · {alunos.length}
            <span className="mr-[84px] flex gap-[6px] font-mono normal-case tracking-normal">
              {PROVA.questoes.map((q) => (
                <span key={q.n} className="w-2.5 text-center">
                  {q.n}
                </span>
              ))}
            </span>
          </p>
          <ul className="flex flex-col">
            <AnimatePresence initial={false}>
              {alunos.map((a, i) => {
                const erro = a.respostas.find((r) => r.skill && (r.skill === a.raiz || !a.raiz) && r.citacao);
                return (
                  <motion.li
                    layout
                    key={a.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20, transition: { duration: 0.15 } }}
                    transition={{ ...spring, delay: 0.1 + i * 0.03 }}
                    className="relative flex items-center gap-3 border-b border-line py-2.5 last:border-0"
                  >
                    <Avatar st={a} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{a.nome}</p>
                      <p className="truncate font-hand text-[19px] leading-tight text-pen">
                        {erro?.citacao ? `“${erro.citacao}”` : <span className="font-sans text-xs text-ink-faint">sem erro de raciocínio</span>}
                      </p>
                    </div>
                    <span className="flex gap-[6px]" aria-label="Desempenho por questão">
                      {a.respostas.map((r) => (
                        <span key={r.q} title={`Q${r.q}: ${r.status}`} className={cx("h-2.5 w-2.5 rounded-full", DOT[r.status])} />
                      ))}
                    </span>
                    <span className="w-8 text-right font-display text-lg tabular-nums">{a.nota.toFixed(1).replace(".", ",")}</span>
                    <button
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => setMenu(menu === a.id ? null : a.id)}
                      aria-haspopup="menu"
                      aria-expanded={menu === a.id}
                      className="min-h-9 rounded-full px-2.5 text-xs font-semibold text-ink-soft hover:bg-paper-deep hover:text-ink"
                    >
                      Trocar
                    </button>

                    <AnimatePresence>
                      {menu === a.id && (
                        <motion.div
                          role="menu"
                          initial={{ opacity: 0, scale: 0.94, y: -4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.94 }}
                          transition={spring}
                          style={{ transformOrigin: "top right" }}
                          onPointerDown={(e) => e.stopPropagation()}
                          className="absolute right-0 top-full z-10 w-56 rounded-2xl border border-line bg-surface p-1.5 shadow-lift"
                        >
                          <p className="px-2.5 pb-1 pt-1.5 text-xs font-semibold text-ink-faint">Mover {primeiro(a)} para</p>
                          {GROUPS.filter((x) => x.id !== g.id).map((x) => (
                            <button
                              key={x.id}
                              role="menuitem"
                              onClick={() => {
                                setMenu(null);
                                onMover(a, x.id);
                              }}
                              className="flex min-h-11 w-full items-center rounded-xl px-2.5 text-left text-sm hover:bg-paper-deep"
                            >
                              {x.titulo}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </div>
      </motion.aside>
    </>
  );
}
