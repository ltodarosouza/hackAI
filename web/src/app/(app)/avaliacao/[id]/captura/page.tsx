"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { Camera, Check } from "lucide-react";
import { Fita, POSTIT, etapa } from "@/components/mesa";
import { useDemo } from "@/lib/demo-store";
import { LIVE_STUDENT_ID, PENDENTES, PROVA, STUDENT, STUDENTS, TURMA_ROSTER, type Pendente } from "@/lib/data";
import { useCaptureUrl } from "@/lib/use-mobile";
import { ExamThumb } from "@/components/exam-paper";
import { Modal } from "@/components/modal";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";
import { Button, Counter, cx, softSpring } from "@/components/ui";

export default function Page() {
  return (
    <Suspense>
      <Captura />
    </Suspense>
  );
}

/** guarda um valor na sessão do navegador (sobrevive à troca de aba) */
function useSessao<T>(chave: string, inicial: T) {
  const [valor, setValor] = useState<T>(inicial);
  useEffect(() => {
    try {
      const salvo = sessionStorage.getItem(chave);
      if (salvo) setValor(JSON.parse(salvo));
    } catch {}
  }, [chave]);
  const guardar = (v: T) => {
    setValor(v);
    try {
      sessionStorage.setItem(chave, JSON.stringify(v));
    } catch {}
  };
  return [valor, guardar] as const;
}

function Captura() {
  const { status, chegou, chegadas, corrigirTurma, turmaIniciada, enviarFoto, enviarFotos, naFila, erroEnvio, podeReenviar, idParaReenviar, tentarDeNovo } = useDemo();
  const router = useRouter();
  const params = useSearchParams();
  const alunoSelecionado = TURMA_ROSTER.find((aluno) => aluno.id === params.get("aluno"));
  const url = useCaptureUrl(PROVA.id);
  const inputFotoRef = useRef<HTMLInputElement>(null);
  const inputCameraRef = useRef<HTMLInputElement>(null);

  /* ---- qual prova está sendo fotografada: o professor escolhe ao clicar em fotografar ---- */
  const [provaId, setProvaId] = useSessao<string | null>("raiz:captura:prova", alunoSelecionado ? PROVA.id : null);
  const prova = PENDENTES.find((p) => p.id === provaId) ?? null;
  const [escolhendo, setEscolhendo] = useState(false);
  const [depoisDeEscolher, setDepoisDeEscolher] = useState<"camera" | "arquivo" | null>(null);

  const [arrastando, setArrastando] = useState(false);
  const enviarArquivos = (lista: File[]) => {
    const arquivos = lista.filter((f) => f.type.startsWith("image/"));
    if (!provaId) setProvaId(PROVA.id);
    if (alunoSelecionado && arquivos[0]) void enviarFoto(arquivos[0], alunoSelecionado.id);
    else if (arquivos.length) void enviarFotos(arquivos);
  };
  const selecionarFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    enviarArquivos(Array.from(e.target.files ?? []));
    e.target.value = "";
  };

  /* ---- fotografar aluno por aluno: a pilha começa vazia e cada aluno concluído entra nela ---- */
  const [concluidos, guardar] = useSessao<string[]>(`raiz:captura:${PROVA.id}`, []);
  const [fotosTiradas, guardarFotos] = useSessao<number>(`raiz:captura:fotos:${PROVA.id}`, 0);
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [ultimoConcluido, setUltimoConcluido] = useState<string | null>(null);

  const concluir = () => {
    if (!sessao) return;
    guardar([...concluidos.filter((id) => id !== sessao.id), sessao.id]);
    setUltimoConcluido(sessao.id);
    setSessao(null);
  };
  const abrirSessao = (id: string) => {
    if (sessao && sessao.id !== id) guardar([...concluidos.filter((x) => x !== sessao.id), sessao.id]);
    guardarFotos(fotosTiradas + 1);
    setUltimoConcluido(null);
    setSessao({ id, paginas: 1, inicio: Date.now() });
  };
  const outraPagina = () => {
    guardarFotos(fotosTiradas + 1);
    setSessao((s) => s && { ...s, paginas: s.paginas + 1, inicio: Date.now() });
  };

  // cada foto que chega (celular pelo QR ou envio do computador) abre a conferência daquele aluno —
  // conta as chegadas, não o id, porque o mesmo aluno pode chegar de novo
  const chegadasVistas = useRef(chegadas);
  useEffect(() => {
    if (chegadas <= chegadasVistas.current) return;
    chegadasVistas.current = chegadas;
    if (!chegou || !STUDENT[chegou]) return;
    if (!provaId) setProvaId(PROVA.id);
    if (sessao?.id !== chegou) abrirSessao(chegou);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chegadas]);

  // demo: o próximo aluno da chamada que ainda não foi fotografado nesta tela
  const proximoDaDemo = STUDENTS.find((s) => !concluidos.includes(s.id) && s.id !== sessao?.id && status[s.id] !== "aguardando");
  const fotografarProxima = () => proximoDaDemo && abrirSessao(proximoDaDemo.id);

  const escolherProva = (p: Pendente) => {
    setProvaId(p.id);
    setEscolhendo(false);
    if (depoisDeEscolher === "arquivo") setTimeout(() => inputFotoRef.current?.click(), 250);
    setDepoisDeEscolher(null);
  };
  const pedirProva = (depois: "camera" | "arquivo") => {
    setDepoisDeEscolher(depois);
    setEscolhendo(true);
  };

  const corrigir = () => {
    corrigirTurma();
    router.push(`/avaliacao/${PROVA.id}/correcao`);
  };

  // o cartão "agora" muda conforme o momento: escolher a prova → fotografar → conferir → fotografar a próxima
  const comecou = !!sessao || concluidos.length > 0;
  const podeCorrigir = concluidos.length > 0;
  const naPilha = concluidos.filter((id) => STUDENT[id]).length;
  const total = prova?.alunos ?? TURMA_ROSTER.length;
  const ultimo = ultimoConcluido ? STUDENT[ultimoConcluido] : null;
  const modo: "escolher" | "fotografar" | "conferir" = !prova ? "escolher" : sessao ? "conferir" : "fotografar";

  // ao chegar uma foto, leva o professor até o cartão
  const agoraRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (sessao) agoraRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [sessao?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    // a mesa do professor: pontilhado na página inteira (design.md §11)
    <div className="dotgrid min-h-[calc(100vh-69px)]">
      <div className="mx-auto max-w-[880px] px-5 py-8 pb-28 sm:px-8">
        <motion.header initial="hidden" animate="show" custom={0} variants={fadeUp} className="mb-10 flex items-end justify-between gap-4">
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Fotos das provas</p>
            <h1 className="font-display text-[34px] font-medium leading-[1.15] tracking-tight sm:text-4xl">
              {prova ? `${prova.titulo} · ${prova.turma}` : "Vamos fotografar."}
            </h1>
          </div>
          {prova && (
            <button onClick={() => pedirProva("camera")} className="min-h-11 shrink-0 text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">
              Trocar
            </button>
          )}
        </motion.header>

        {/* fichas presas com fita: só números que a plataforma sabe */}
        {prova && (
          <div className="mb-10 grid grid-cols-3 gap-x-4 gap-y-6">
            {[
              { valor: fotosTiradas, rotulo: fotosTiradas === 1 ? "foto" : "fotos", fita: POSTIT.rosa },
              { valor: naPilha, rotulo: "na pilha", fita: POSTIT.azul },
              { valor: total, rotulo: "alunos", fita: POSTIT.amarelo },
            ].map((f, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: -36, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 240, damping: 20, delay: 0.1 + i * 0.08 }}
                className="relative bg-surface px-5 pb-4 pt-6"
                style={{ boxShadow: "var(--shadow-card)", borderRadius: 6 }}
              >
                <Fita cor={f.fita} i={i} />
                <p className="font-display text-[40px] font-medium leading-none tracking-tight">
                  <Counter value={f.valor} />
                </p>
                <p className="mt-2 text-sm text-ink-soft">{f.rotulo}</p>
              </motion.div>
            ))}
          </div>
        )}

        <LayoutGroup>
          {/* o cartão "agora": sempre diz o próximo passo, com um único botão principal */}
          <motion.section
            ref={agoraRef}
            initial="hidden"
            animate="show"
            custom={1}
            variants={fadeUp}
            onDragOver={(e) => {
              e.preventDefault();
              setArrastando(true);
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={(e) => {
              e.preventDefault();
              setArrastando(false);
              enviarArquivos(Array.from(e.dataTransfer.files));
            }}
            className="card relative scroll-mt-28 overflow-hidden p-6 shadow-lift"
          >
            <Trilha atual={modo === "conferir" ? 2 : 1} alcancado={podeCorrigir ? 3 : comecou ? 2 : 1} />

            <div className="mt-5 flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-8">
              {/* o objeto de papel do momento */}
              <div className="flex w-[124px] shrink-0 justify-center sm:ml-2">
                {modo === "escolher" && <PilhaReta />}
                {modo === "fotografar" && (
                  <div className="rounded-xl border border-line bg-white p-3" style={{ boxShadow: "var(--shadow-paper)" }}>
                    {url ? <QRCodeSVG value={url} size={100} fgColor="#0a0a0a" level="M" /> : <div className="h-[100px] w-[100px]" />}
                  </div>
                )}
                {modo === "conferir" && sessao && <FolhasDoAluno sessao={sessao} />}
              </div>

              <div className="min-w-0 flex-1" aria-live="polite">
                <AnimatePresence mode="wait" initial={false}>
                  {modo === "escolher" && (
                    <Momento key="escolher" titulo="Escolha a prova">
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button variant="primary" onClick={() => pedirProva("camera")} className="min-h-11 px-5">
                          <Camera size={16} /> Fotografar provas
                        </Button>
                        <Button variant="ghost" onClick={() => pedirProva("arquivo")} className="min-h-11 px-4">
                          Enviar do computador
                        </Button>
                      </div>
                    </Momento>
                  )}

                  {modo === "fotografar" && (
                    <Momento key={`fotografar-${ultimoConcluido}`} titulo={ultimo ? "Próxima prova" : "Fotografe uma prova"}>
                      {ultimo ? (
                        <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft" role="status">
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-sage-soft text-sage">
                            <Check size={12} strokeWidth={3} />
                          </span>
                          {ultimo.nome.split(" ")[0]} foi para a pilha
                        </p>
                      ) : (
                        <p className="mt-1 text-sm text-ink-soft">Aponte o celular para o código.</p>
                      )}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {/* celular: abre a câmera direto */}
                        {alunoSelecionado ? (
                          <Button variant="primary" onClick={() => inputCameraRef.current?.click()} className="min-h-11 px-5 md:hidden">
                            <Camera size={16} /> Abrir câmera
                          </Button>
                        ) : (
                          <Link
                            href={`/capturar/${PROVA.id}`}
                            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white shadow-lift hover:bg-[#2a2a2a] md:hidden"
                          >
                            <Camera size={16} /> Abrir câmera
                          </Link>
                        )}
                        <Button
                          variant="primary"
                          onClick={fotografarProxima}
                          disabled={!proximoDaDemo}
                          className="hidden min-h-11 whitespace-nowrap px-5 disabled:opacity-50 md:inline-flex"
                        >
                          <Camera size={16} /> Fotografar
                        </Button>
                        <Button variant="ghost" onClick={() => inputFotoRef.current?.click()} className="min-h-11 whitespace-nowrap px-4">
                          {alunoSelecionado ? "Escolher foto" : "Enviar do computador"}
                        </Button>
                      </div>
                    </Momento>
                  )}

                  {modo === "conferir" && sessao && (
                    <Conferir key={sessao.id} sessao={sessao} onOutraPagina={outraPagina} onConcluir={concluir} />
                  )}
                </AnimatePresence>

                {(alunoSelecionado || naFila > 0 || erroEnvio || podeReenviar) && (
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    {alunoSelecionado && <p className="text-ink-soft">Foto para {alunoSelecionado.nome}</p>}
                    {!alunoSelecionado && naFila > 0 && <p className="text-ink-soft">+{naFila} na fila</p>}
                    {erroEnvio && <p className="text-pen">{erroEnvio}</p>}
                    {podeReenviar && idParaReenviar === (alunoSelecionado?.id ?? LIVE_STUDENT_ID) && (
                      <button onClick={() => tentarDeNovo(alunoSelecionado?.id)} className="min-h-11 font-semibold text-ink underline">
                        Tentar de novo
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <input type="file" accept="image/*" multiple={!alunoSelecionado} className="hidden" ref={inputFotoRef} onChange={selecionarFoto} />
            {alunoSelecionado && <input type="file" accept="image/*" capture="environment" className="hidden" ref={inputCameraRef} onChange={selecionarFoto} />}

            {/* arrastando fotos do computador por cima do cartão */}
            <AnimatePresence>
              {arrastando && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute inset-2 grid place-items-center rounded-xl border border-dashed border-ink bg-surface/90 text-sm font-semibold"
                >
                  Solte as fotos aqui
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>

          {/* passo 3: quando terminar de fotografar */}
          {podeCorrigir && (
            <motion.section
              initial="hidden"
              animate="show"
              custom={0}
              variants={fadeUp}
              className="card mt-4 flex flex-wrap items-center justify-between gap-4 px-6 py-5"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Passo 3</p>
                <p className="mt-1 font-display text-xl font-medium tracking-tight">Terminou de fotografar?</p>
              </div>
              <Button variant="soft" disabled={turmaIniciada} onClick={corrigir} className="min-h-11 px-5 disabled:opacity-50">
                {turmaIniciada ? "Analisando…" : "Corrigir a turma"}
              </Button>
            </motion.section>
          )}

          {/* a pilha da turma */}
          {comecou && <ListaProvas concluidos={concluidos} status={status} total={total} />}
        </LayoutGroup>
      </div>

      {/* qual prova? — perguntado ao clicar em fotografar */}
      <Modal open={escolhendo} onClose={() => setEscolhendo(false)}>
        <h2 className="font-display text-[26px] font-medium tracking-tight">Qual prova?</h2>
        <div className="mt-5 flex flex-col gap-2">
          {PENDENTES.map((p) => (
            <button
              key={p.id}
              onClick={() => escolherProva(p)}
              className={cx(
                "flex min-h-11 items-center gap-4 rounded-xl border px-4 py-3 text-left transition-colors",
                p.id === provaId ? "border-ink bg-paper-deep" : "border-line bg-surface hover:bg-paper-deep",
              )}
            >
              <FolhaDaTurma turma={p.turma} />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-xl font-medium tracking-tight">{p.titulo}</span>
                <span className="block text-sm text-ink-soft">
                  Turma {p.turma} · {p.alunos} alunos
                </span>
              </span>
              <span className="font-hand text-[20px] leading-none text-pencil">{p.data}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <NovaAvaliacaoButton variant="ghost" className="min-h-11" />
        </div>
      </Modal>
    </div>
  );
}

/* --------------------------- peças da mesa (retas) --------------------------- */

/** entrada dos cartões: a mesma da tela inicial */
const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { ...softSpring, delay: i * 0.07 } }),
};

const CALMO = [0.22, 1, 0.36, 1] as const;

/** onde estou: os passos já alcançados, o atual em tinta; os seguintes ainda não aparecem */
function Trilha({ atual, alcancado }: { atual: number; alcancado: number }) {
  const passos = ["Fotografar", "Conferir", "Corrigir"].slice(0, alcancado);
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold uppercase tracking-[0.14em]">
      {passos.map((nome, i) => {
        const n = i + 1;
        return (
          <motion.li key={nome} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: CALMO }} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden className="h-px w-5 bg-line-strong" />}
            <span className={n === atual ? "text-ink" : "text-ink-faint"} aria-current={n === atual ? "step" : undefined}>
              {n} · {nome}
            </span>
          </motion.li>
        );
      })}
    </ol>
  );
}

/** o conteúdo de cada momento do cartão: título display + o resto */
function Momento({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.3, ease: CALMO }}>
      <p className="font-display text-[26px] font-medium leading-tight tracking-tight">{titulo}</p>
      {children}
    </motion.div>
  );
}

/** três provas de verdade empilhadas, alinhadas (sem inclinação) */
function PilhaReta() {
  return (
    <div className="relative h-[132px] w-[100px]">
      {STUDENTS.slice(0, 3).map((st, i) => (
        <motion.div
          key={st.id}
          className="absolute inset-0"
          initial={{ opacity: 0, x: -60 }}
          animate={{ opacity: 1, x: (2 - i) * -6, y: (2 - i) * 6 }}
          transition={{ type: "spring", stiffness: 160, damping: 20, delay: 0.3 + i * 0.1 }}
        >
          <ExamThumb st={st} corrigida={i === 2} />
        </motion.div>
      ))}
    </div>
  );
}

/** mini folha pautada com a turma escrita a lápis (como na tela inicial), reta */
function FolhaDaTurma({ turma }: { turma: string }) {
  return (
    <span className="relative h-[60px] w-[46px] shrink-0">
      <span className="ruled absolute inset-0 translate-x-1 translate-y-1 rounded-[3px]" style={{ boxShadow: "0 1px 2px rgb(10 10 10 / .12)" }} />
      <span
        className="ruled absolute inset-0 grid place-items-center rounded-[3px] font-hand text-[20px] leading-none text-pencil"
        style={{ boxShadow: "0 1px 2px rgb(10 10 10 / .12), 0 6px 12px -8px rgb(10 10 10 / .35)" }}
      >
        {turma}
      </span>
    </span>
  );
}

/* --------------------------- conferir o aluno --------------------------- */

type Sessao = { id: string; paginas: number; inicio: number };
type Frase = { t: number; texto: string; fim?: boolean };

/** o que acontece com a folha, curtinho (tempos em ms desde a foto) */
function frasesDa(sessao: Sessao): Frase[] {
  if (sessao.paginas > 1)
    return [
      { t: 0, texto: `Lendo a folha ${sessao.paginas}…` },
      { t: 1800, texto: `${sessao.paginas} folhas lidas`, fim: true },
    ];
  return [
    { t: 0, texto: "Lendo o nome…" },
    { t: 1600, texto: "Lendo as respostas…" },
    { t: 3000, texto: "Prova lida", fim: true },
  ];
}

/** as folhas do aluno: a primeira chega deslizando; as próximas se empilham por baixo, alinhadas */
function FolhasDoAluno({ sessao }: { sessao: Sessao }) {
  const st = STUDENT[sessao.id];
  if (!st) return null;
  return (
    <div className="relative h-[132px] w-[100px]">
      {Array.from({ length: Math.min(sessao.paginas, 3) - 1 }).map((_, k) => (
        <motion.div
          key={`atras-${k}`}
          className="absolute inset-0"
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, x: (k + 1) * 6, y: (k + 1) * 6 }}
          transition={{ type: "spring", stiffness: 200, damping: 20 }}
        >
          <ExamThumb st={st} corrigida={false} />
        </motion.div>
      ))}
      <motion.div
        key={sessao.id}
        layoutId={`prova-${sessao.id}`}
        className="absolute inset-0"
        initial={{ opacity: 0, x: -60 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 20 }}
      >
        <ExamThumb st={st} corrigida={false} />
      </motion.div>
    </div>
  );
}

function Conferir({ sessao, onOutraPagina, onConcluir }: { sessao: Sessao; onOutraPagina: () => void; onConcluir: () => void }) {
  const [agora, setAgora] = useState(0);
  useEffect(() => {
    setAgora(0);
    const iv = setInterval(() => setAgora(Date.now() - sessao.inicio), 120);
    return () => clearInterval(iv);
  }, [sessao]);

  const st = STUDENT[sessao.id];
  const vistas = frasesDa(sessao).filter((f) => f.t <= agora);
  const atual = vistas[vistas.length - 1];
  const pronto = !!atual?.fim;
  const identificado = sessao.paginas > 1 || agora >= 1600;

  return (
    <Momento titulo={identificado ? st.nome : "Lendo a prova…"}>
      {/* uma linha só: o que está acontecendo agora */}
      <p className="mt-1 flex items-center gap-2 text-sm">
        <span className={cx("h-1.5 w-1.5 shrink-0 rounded-full", pronto ? "bg-sage" : "bg-brand")} />
        <span className={pronto ? "text-ink-soft" : "shimmer font-medium"}>{atual?.texto}</span>
        {sessao.paginas > 1 && <span className="font-hand text-[19px] leading-none text-pencil">· {sessao.paginas} folhas</span>}
      </p>

      {/* a pergunta que leva ao próximo passo */}
      <AnimatePresence>
        {pronto && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: CALMO }} className="mt-4">
            <p className="text-sm font-semibold">Tem mais folhas?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="primary" onClick={onConcluir} className="min-h-11 px-5">
                Não, próxima prova
              </Button>
              <Button variant="soft" onClick={onOutraPagina} className="min-h-11 px-5">
                Sim, outra folha
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Momento>
  );
}

/* --------------------------- a pilha da turma --------------------------- */

const COR_ETAPA: Record<string, string> = {
  recebida: "bg-line-strong",
  lendo: "bg-brand",
  corrigindo: "bg-brand",
  pronta: "bg-sage",
};

function ListaProvas({ concluidos, status, total }: { concluidos: string[]; status: Record<string, string>; total: number }) {
  const provas = concluidos.filter((id) => STUDENT[id]);
  const faltam = Math.max(total - provas.length, 0);

  return (
    <section className="mt-14">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl font-medium tracking-tight">Na pilha</h2>
        {faltam > 0 && <span className="font-hand text-[22px] leading-none text-pencil">faltam {faltam}</span>}
      </div>

      {provas.length === 0 ? (
        <div className="card grid place-items-center px-6 py-10 text-center text-sm text-ink-soft">Vazia por enquanto.</div>
      ) : (
        <div className="grid grid-cols-3 gap-x-5 gap-y-7 sm:grid-cols-5 lg:grid-cols-6">
          {provas.map((id) => {
            const st = STUDENT[id];
            const s = status[id] ?? "recebida";
            return (
              <Link key={id} href={`/avaliacao/${PROVA.id}/correcao?aluno=${id}`} className="group block" aria-label={`${st.nome}: ${etapa(s)}`}>
                {/* a mesma folha do cartão desliza até aqui (layoutId) */}
                <motion.div layoutId={`prova-${id}`} transition={{ type: "spring", stiffness: 170, damping: 22 }} whileHover={{ y: -2 }}>
                  <ExamThumb st={st} corrigida={s === "pronta"} />
                </motion.div>
                <p className="mt-2 flex items-center gap-1.5 font-hand text-[19px] leading-none text-pencil">
                  <span className={cx("h-2 w-2 shrink-0 rounded-full", COR_ETAPA[s] ?? "bg-line-strong")} title={etapa(s)} />
                  <span className="truncate">{st.nome.split(" ")[0]}</span>
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
