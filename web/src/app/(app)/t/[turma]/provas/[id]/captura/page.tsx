"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { Camera, Check, Clock, FileText, Loader2 } from "lucide-react";
import { Fita, POSTIT, etapa } from "@/components/mesa";
import { useDemo, type EnvioReal, type PreviaEnvio } from "@/lib/demo-store";
import { FOLHAS_DA_TURMA, PENDENTES, PROVA, TURMA_ROSTER, type Pendente, type Student } from "@/lib/data";
import { useCaptureUrl } from "@/lib/use-mobile";
import { rotaProvaDemo } from "@/lib/rotas";
import { ExamThumb } from "@/components/exam-paper";
import { Modal } from "@/components/modal";
import { NovaAvaliacaoButton } from "@/components/nova-avaliacao";
import { ProvasExemplo, fotoDeExemplo, temProvaExemplo } from "@/components/provas-exemplo";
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
  /* ---------------- mecânica do envio (igual à da main; não mexer) ---------------- */
  // TODO: remover o cast quando DemoProvider expuser sincronizado tipado.
  const { sincronizado = true } = useDemo() as ReturnType<typeof useDemo> & { sincronizado?: boolean };
  const { status, chegou, envios, previas, demos, turmaIniciada, enviarFoto, enviarFotos, naFila, erroEnvio, podeReenviar, idParaReenviar, tentarDeNovo } = useDemo();
  const searchParams = useSearchParams();
  const params = useParams<{ turma: string }>();
  const router = useRouter();
  const alunoAtalho = searchParams.get("aluno");
  const alunoSelecionadoId = alunoAtalho && TURMA_ROSTER.some((aluno) => aluno.id === alunoAtalho) ? alunoAtalho : null;
  const url = useCaptureUrl(PROVA.id, alunoSelecionadoId ?? undefined);
  const inputFotoRef = useRef<HTMLInputElement>(null);
  const inputCameraRef = useRef<HTMLInputElement>(null);

  const selecionarFoto = (e: React.ChangeEvent<HTMLInputElement>, destinoId?: string | null) => {
    const arquivos = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
    // Com um aluno escolhido, todas as fotos são páginas da prova dele; sem aluno, cada foto é uma prova.
    if (arquivos.length && destinoId && TURMA_ROSTER.some((aluno) => aluno.id === destinoId)) void enviarFoto(arquivos, destinoId);
    else if (arquivos.length) void enviarFotos(arquivos);
    e.target.value = "";
  };

  const liveEnvio = envios.find((envio) => envio.id === chegou || envio.aluno.id === chegou);
  const alunoCorrecao = alunoAtalho ?? liveEnvio?.aluno.id ?? envios[envios.length - 1]?.aluno.id;
  const correcaoHref = `${rotaProvaDemo("correcao")}${alunoCorrecao ? `?aluno=${encodeURIComponent(alunoCorrecao)}` : ""}`;
  const capturaUrl =
    url && alunoSelecionadoId
      ? (() => {
          const destino = new URL(url);
          destino.pathname = rotaProvaDemo("captura");
          destino.searchParams.set("aluno", alunoSelecionadoId);
          return destino.toString();
        })()
      : url;
  const erroDoSelecionado = erroEnvio && (!alunoSelecionadoId || !idParaReenviar || idParaReenviar === alunoSelecionadoId) ? erroEnvio : null;
  const idParaMostrarErro = alunoSelecionadoId ?? idParaReenviar ?? undefined;
  const nomeDoErro = idParaMostrarErro ? TURMA_ROSTER.find((aluno) => aluno.id === idParaMostrarErro)?.nome : undefined;
  const enviadosPorAluno = new Map(envios.map((envio) => [envio.aluno.id, envio]));
  // provas simuladas já contam como anexadas (não aparecem como "aguardando foto")
  const simulados = demos.filter((d) => !enviadosPorAluno.has(d.id));
  const recebidas = envios.length + simulados.length;
  const nomeSelecionado = alunoSelecionadoId ? TURMA_ROSTER.find((a) => a.id === alunoSelecionadoId)?.nome : undefined;

  /* ---------------- o que o professor vê ---------------- */

  // qual prova está sendo fotografada: o professor escolhe ao clicar em fotografar
  const [provaId, setProvaId] = useSessao<string | null>("raiz:captura:prova", alunoSelecionadoId ? PROVA.id : null);
  const prova = PENDENTES.find((p) => p.id === provaId) ?? null;
  const [escolhendo, setEscolhendo] = useState(false);
  const [exemplos, setExemplos] = useState(false);
  // Com um aluno escolhido, a prova de exemplo dele vai num clique; sem aluno, abre a lista.
  const [enviandoExemplo, setEnviandoExemplo] = useState(false);
  const usarExemplo = async () => {
    if (!alunoSelecionadoId || !temProvaExemplo(alunoSelecionadoId)) {
      setExemplos(true);
      return;
    }
    setEnviandoExemplo(true);
    try {
      const foto = await fotoDeExemplo(alunoSelecionadoId);
      if (!provaId) setProvaId(PROVA.id);
      await enviarFoto(foto, alunoSelecionadoId);
    } catch {
      setExemplos(true); // não deu para baixar: deixa escolher na lista
    } finally {
      setEnviandoExemplo(false);
    }
  };
  const botaoExemplo = (
    <Button variant="primary" onClick={() => void usarExemplo()} disabled={enviandoExemplo} className="min-h-12 whitespace-nowrap px-6 text-base">
      {enviandoExemplo ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />}
      {alunoSelecionadoId && temProvaExemplo(alunoSelecionadoId) ? "Usar prova de exemplo" : "Provas de exemplo"}
    </Button>
  );
  const [depoisDeEscolher, setDepoisDeEscolher] = useState<"arquivo" | null>(null);
  const pedirProva = (depois: "arquivo" | null = null) => {
    setDepoisDeEscolher(depois);
    setEscolhendo(true);
  };
  const escolherProva = (p: Pendente) => {
    setProvaId(p.id);
    setEscolhendo(false);
    if (depoisDeEscolher === "arquivo") setTimeout(() => inputFotoRef.current?.click(), 250);
    setDepoisDeEscolher(null);
  };

  // a foto que acabou de sair fica no cartão até o professor dizer se tem mais folhas:
  // abre na hora (prévia) e ganha o nome do aluno quando a correção volta
  // `paraAluno`: a tela do aluno onde a foto foi enviada (null = tela geral). Cada aluno só vê a própria foto.
  type Conferindo = { chave: string; paraAluno: string | null; foto?: string; aluno?: Student; pendente?: boolean; envioId?: string };
  const [conferindoQualquer, setConferindo] = useState<Conferindo | null>(null);
  const conferindo = conferindoQualquer && conferindoQualquer.paraAluno === alunoSelecionadoId ? conferindoQualquer : null;
  const [ultimoOkQualquer, setUltimoOk] = useState<{ nome?: string; outraFolha: boolean; paraAluno: string | null } | null>(null);
  const ultimoOk = ultimoOkQualquer && ultimoOkQualquer.paraAluno === alunoSelecionadoId ? ultimoOkQualquer : null;
  const abrirConferencia = (c: Conferindo) => {
    if (!provaId) setProvaId(PROVA.id);
    setConferindo(c);
    setUltimoOk(null);
  };

  const previasVistas = useRef(new Set(previas.map((p) => p.id)));
  useEffect(() => {
    const nova = previas.find((p) => !previasVistas.current.has(p.id) && p.estado !== "erro");
    previas.forEach((p) => previasVistas.current.add(p.id));
    if (nova) abrirConferencia({ chave: nova.id, paraAluno: nova.alunoId ?? alunoSelecionadoId, foto: nova.foto });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previas]);

  const enviosVistos = useRef(new Set(envios.map((e) => e.id)));
  useEffect(() => {
    const novos = envios.filter((envio) => !enviosVistos.current.has(envio.id));
    novos.forEach((novo) => {
      enviosVistos.current.add(novo.id);
      const dados = { aluno: novo.aluno, foto: novo.foto, pendente: !!novo.correcao.pendente, envioId: novo.id };
      const previa = previas.find((p) => p.envioId === novo.id);
      if (previa && conferindoQualquer?.chave === previa.id) setConferindo({ ...conferindoQualquer, ...dados });
      else if (novo.aluno.id === alunoSelecionadoId || !alunoSelecionadoId) abrirConferencia({ chave: novo.id, paraAluno: alunoSelecionadoId ? novo.aluno.id : null, ...dados });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [envios, previas, conferindoQualquer, alunoSelecionadoId]);

  const falhou = !!conferindo && !conferindo.aluno && previas.some((p) => p.id === conferindo.chave && p.estado === "erro");
  const enviadosIds = new Set([...envios.map((envio) => envio.aluno.id), ...simulados.map((aluno) => aluno.id)]);
  const todosEnviados = TURMA_ROSTER.every((aluno) => enviadosIds.has(aluno.id));
  const proximoAluno = alunoSelecionadoId
    ? TURMA_ROSTER.slice(TURMA_ROSTER.findIndex((aluno) => aluno.id === alunoSelecionadoId) + 1).find((aluno) => !enviadosIds.has(aluno.id))
      ?? TURMA_ROSTER.find((aluno) => !enviadosIds.has(aluno.id))
    : undefined;
  const provaDoSelecionado = alunoSelecionadoId ? envios.find((envio) => envio.aluno.id === alunoSelecionadoId) : undefined;
  const previaDoSelecionado = alunoSelecionadoId
    ? previas.find((previa) => previa.alunoId === alunoSelecionadoId && previa.estado !== "erro")
    : undefined;
  const provaJaEnviadaDoSelecionado = !!provaDoSelecionado || !!previaDoSelecionado;
  const aguardandoSincronizacao = !!alunoSelecionadoId && !sincronizado && !provaJaEnviadaDoSelecionado;
  const trocarAluno = () => router.replace(`/t/${encodeURIComponent(params.turma)}`);
  const responder = (outraFolha: boolean) => {
    setUltimoOk({ nome: conferindo?.aluno?.nome.split(" ")[0], outraFolha, paraAluno: alunoSelecionadoId });
    setConferindo(null);
    if (!outraFolha && alunoSelecionadoId) {
      if (proximoAluno) irPara(proximoAluno.id);
    }
  };

  // "Sim, outra folha" continua fotografando o mesmo aluno, mesmo que ele já tenha prova
  const modo: "escolher" | "fotografar" | "conferir" = conferindo
    ? "conferir"
    : ultimoOk?.outraFolha && prova
      ? "fotografar"
      : provaJaEnviadaDoSelecionado || todosEnviados || !prova
        ? "escolher"
        : "fotografar";
  const irPara = (alunoId: string) => router.replace(`${window.location.pathname}?aluno=${encodeURIComponent(alunoId)}`);
  const total = prova && prova.id !== PROVA.id ? prova.alunos : TURMA_ROSTER.length;
  const faltam = Math.max(total - recebidas, 0);

  // ao chegar uma foto, leva o professor até o cartão
  const agoraRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (conferindo) agoraRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [conferindo]);

  const [arrastando, setArrastando] = useState(false);
  const soltarFotos = (e: React.DragEvent) => {
    e.preventDefault();
    setArrastando(false);
    const arquivos = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"));
    if (!arquivos.length) return;
    if (!provaId) setProvaId(PROVA.id);
    if (alunoSelecionadoId) void enviarFoto(arquivos, alunoSelecionadoId);
    else void enviarFotos(arquivos);
  };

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
            <button onClick={() => pedirProva()} className="min-h-11 shrink-0 text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">
              Trocar
            </button>
          )}
        </motion.header>

        {/* fichas presas com fita: só números que a plataforma sabe */}
        {prova && (
          <div className="mb-10 grid grid-cols-3 gap-x-4 gap-y-6">
            {[
              { valor: recebidas, rotulo: "recebidas", fita: POSTIT.rosa },
              { valor: faltam, rotulo: "faltam", fita: POSTIT.amarelo },
              { valor: total, rotulo: "alunos", fita: POSTIT.azul },
            ].map((f, i) => (
              <motion.div
                key={f.rotulo}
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
          onDrop={soltarFotos}
          className="card relative scroll-mt-28 overflow-hidden p-6 shadow-lift"
        >
          <Trilha atual={modo === "conferir" ? 2 : 1} alcancado={ultimoOk ? 3 : conferindo ? 2 : 1} />

          <div className="mt-5 flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-8">
            {/* o objeto de papel do momento */}
            <div className="flex w-[124px] shrink-0 justify-center sm:ml-2">
              {modo === "escolher" && <PilhaReta />}
              {modo === "fotografar" && (
                <div className="rounded-xl border border-line bg-white p-3" style={{ boxShadow: "var(--shadow-paper)" }}>
                  {capturaUrl ? <QRCodeSVG value={capturaUrl} size={100} fgColor="#0a0a0a" level="M" /> : <div className="h-[100px] w-[100px]" />}
                </div>
              )}
              {modo === "conferir" && conferindo && <FolhaDoEnvio chave={conferindo.chave} foto={conferindo.foto} aluno={conferindo.aluno} />}
            </div>

            <div className="min-w-0 flex-1" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                {modo === "escolher" && (
                  <Momento key={`escolher-${alunoSelecionadoId ?? ""}`} titulo={todosEnviados ? "Todas as provas enviadas" : provaDoSelecionado ? `Prova de ${provaDoSelecionado.aluno.nome} enviada` : "Escolha a prova"}>
                    {todosEnviados ? (
                      <div className="mt-3">
                        <p className="text-sm text-ink-soft" role="status">O agente está corrigindo. Acompanhe na correção.</p>
                        <Link href={correcaoHref} className="mt-4 inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white">Ir para correção</Link>
                      </div>
                    ) : provaJaEnviadaDoSelecionado ? (
                      <div className="mt-3">
                        <p className="text-sm text-ink-soft" role="status">{previaDoSelecionado && !provaDoSelecionado ? "Enviando prova…" : "O agente já está corrigindo."}</p>
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          {proximoAluno && (
                            <Button variant="primary" onClick={() => irPara(proximoAluno.id)} className="min-h-12 px-6 text-base">Próximo: {proximoAluno.nome}</Button>
                          )}
                          <Button variant={proximoAluno ? "soft" : "primary"} onClick={trocarAluno} className="min-h-11 px-5">Escolher outro aluno</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {aguardandoSincronizacao ? (
                          <p className="inline-flex min-h-11 items-center gap-2 text-sm text-ink-faint" role="status"><Loader2 size={16} className="animate-spin" />Carregando provas enviadas…</p>
                        ) : (
                          <>
                            {botaoExemplo}
                            <Button variant="soft" onClick={() => pedirProva("arquivo")} className="min-h-11 px-4">Enviar do computador</Button>
                            <Button variant="ghost" onClick={() => pedirProva()} className="min-h-11 px-4"><Camera size={16} /> Fotografar</Button>
                          </>
                        )}
                      </div>
                    )}
                  </Momento>
                )}

                {modo === "fotografar" && (
                  <Momento
                    key={`fotografar-${ultimoOk?.nome ?? ""}`}
                    titulo={ultimoOk?.outraFolha ? (ultimoOk.nome ? `Próxima folha de ${ultimoOk.nome}` : "Próxima folha") : ultimoOk ? "Próxima prova" : nomeSelecionado ? `Prova de ${nomeSelecionado}` : "Fotografe uma prova"}
                  >
                    {ultimoOk && !ultimoOk.outraFolha ? (
                      <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft" role="status">
                        <span className="grid h-5 w-5 place-items-center rounded-full bg-sage-soft text-sage">
                          <Check size={12} strokeWidth={3} />
                        </span>
                        {ultimoOk.nome ? `${ultimoOk.nome} foi para a pilha` : "Foto na pilha"}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-ink-soft">Aponte o celular para o código.</p>
                    )}
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {/* a prova de exemplo vem primeiro e em destaque */}
                      {aguardandoSincronizacao ? (
                        <p className="inline-flex min-h-11 items-center gap-2 text-sm text-ink-faint" role="status"><Loader2 size={16} className="animate-spin" />Carregando provas enviadas…</p>
                      ) : botaoExemplo}
                      {/* celular: abre a câmera direto */}
                      {!aguardandoSincronizacao && alunoSelecionadoId ? (
                        <Button variant="soft" onClick={() => inputCameraRef.current?.click()} className="min-h-11 px-5 md:hidden">
                          <Camera size={16} /> Abrir câmera
                        </Button>
                      ) : !aguardandoSincronizacao ? (
                        <Link
                          href={`/capturar/${PROVA.id}`}
                          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-paper-deep px-5 text-sm font-semibold text-ink hover:bg-line md:hidden"
                        >
                          <Camera size={16} /> Abrir câmera
                        </Link>
                      ) : null}
                      {!aguardandoSincronizacao && <Button variant="soft" onClick={() => inputFotoRef.current?.click()} className="hidden min-h-11 whitespace-nowrap px-5 md:inline-flex">
                        Enviar do computador
                      </Button>}
                      {!aguardandoSincronizacao && <Button variant="ghost" onClick={() => inputFotoRef.current?.click()} className="min-h-11 whitespace-nowrap px-4 md:hidden">
                        Escolher fotos
                      </Button>}
                    </div>
                  </Momento>
                )}

                {modo === "conferir" && conferindo && (
                  <Momento key={conferindo.chave} titulo={conferindo.aluno ? conferindo.aluno.nome : "Foto enviada"}>
                    <p className="mt-1 flex items-center gap-2 text-sm text-ink-soft">
                      <span className={cx("h-1.5 w-1.5 shrink-0 rounded-full", falhou ? "bg-pen" : conferindo.pendente ? "bg-amber" : conferindo.envioId && status[conferindo.envioId] === "pronta" ? "bg-sage" : "bg-brand")} />
                      <span className={!falhou && !conferindo.pendente && !(conferindo.envioId && status[conferindo.envioId] === "pronta") ? "shimmer" : undefined}>
                        {falhou
                          ? "O envio falhou"
                          : !conferindo.aluno
                            ? "Enviando. Pode seguir."
                            : conferindo.pendente
                              ? "A correção parou; a foto foi salva"
                              : conferindo.envioId && status[conferindo.envioId] === "pronta"
                                ? "Prova corrigida"
                                : "O agente já está corrigindo. Pode levar uns 5 minutos; siga fotografando."}
                      </span>
                    </p>
                    {/* a pergunta que leva ao próximo passo */}
                    <p className="mt-4 text-sm font-semibold">Tem mais folhas?</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button variant="primary" onClick={() => responder(false)} className="min-h-11 px-5">
                        Não, próxima prova
                      </Button>
                      <Button variant="soft" onClick={() => responder(true)} className="min-h-11 px-5">
                        Sim, outra folha
                      </Button>
                    </div>
                  </Momento>
                )}
              </AnimatePresence>

              {(naFila > 0 || erroDoSelecionado || podeReenviar) && (
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  {naFila > 0 && <p className="text-ink-soft">+{naFila} na fila</p>}
                  {erroDoSelecionado && (
                    <p className="text-pen">
                      {nomeDoErro ? `Envio de ${nomeDoErro}: ` : "Envio: "}
                      {erroDoSelecionado}
                    </p>
                  )}
                  {podeReenviar && (!alunoSelecionadoId || !idParaReenviar || idParaReenviar === alunoSelecionadoId) && (
                    <button onClick={() => tentarDeNovo(idParaReenviar ?? alunoSelecionadoId ?? undefined)} className="min-h-11 font-semibold text-ink underline">
                      Tentar de novo{nomeDoErro ? ` · ${nomeDoErro}` : ""}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {alunoSelecionadoId && modo !== "escolher" && (
            <button type="button" onClick={trocarAluno} className="mt-5 min-h-11 text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">
              Escolher outro aluno
            </button>
          )}

          <input type="file" accept="image/*" capture="environment" className="hidden" ref={inputCameraRef} onChange={(e) => selecionarFoto(e, alunoSelecionadoId)} />
          <input type="file" accept="image/*" multiple className="hidden" ref={inputFotoRef} onChange={(e) => selecionarFoto(e, alunoSelecionadoId)} />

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
        {prova && recebidas > 0 && (
          <motion.section initial="hidden" animate="show" custom={0} variants={fadeUp} className="card mt-4 flex flex-wrap items-center justify-between gap-4 px-6 py-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Passo 3</p>
              <p className="mt-1 font-display text-xl font-medium tracking-tight">Terminou de fotografar?</p>
            </div>
            <Link href={correcaoHref} className="inline-flex min-h-11 items-center rounded-full bg-paper-deep px-5 text-sm font-semibold text-ink transition-colors hover:bg-line">
              Ir para correção
            </Link>
          </motion.section>
        )}

        {/* a pilha: fotos enviadas e provas já anexadas */}
        {prova && <Pilha previas={previas} envios={envios} simulados={simulados} status={status} faltam={faltam} naoRealizadas={turmaIniciada} />}
      </div>

      {/* provas respondidas prontas: um clique envia para o aluno */}
      <ProvasExemplo
        open={exemplos}
        somente={alunoSelecionadoId}
        onClose={() => setExemplos(false)}
        enviados={new Set([...envios.map((e) => e.aluno.id), ...simulados.map((d) => d.id)])}
        onEnviar={(foto, alunoId) => {
          if (!provaId) setProvaId(PROVA.id);
          return enviarFoto(foto, alunoId);
        }}
      />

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
      {FOLHAS_DA_TURMA.map((st, i) => (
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

/** a foto que acabou de sair, como uma folha sobre a mesa */
function FolhaDoEnvio({ chave, foto, aluno }: { chave: string; foto?: string; aluno?: Student }) {
  return (
    <motion.div key={chave} className="w-[100px]" initial={{ opacity: 0, x: -60 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 160, damping: 20 }}>
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt={aluno ? `Foto da prova de ${aluno.nome}` : "Foto da prova enviada"} className="aspect-[3/4] w-full rounded-[4px] border border-line object-cover shadow-card" />
      ) : aluno ? (
        <ExamThumb st={aluno} corrigida={false} />
      ) : null}
    </motion.div>
  );
}

/**
 * As folhas de um aluno: uma só fica reta; com mais de uma, as de baixo abrem
 * num leque pequeno (ocupa pouco mais que uma folha) e abrem mais no hover.
 */
const LEQUE = [
  { rest: { rotate: -7, x: -7 }, hover: { rotate: -12, x: -14 } },
  { rest: { rotate: 6, x: 7 }, hover: { rotate: 11, x: 14 } },
];
function Leque({ aluno, fotos, corrigida }: { aluno: Student; fotos: (string | undefined)[]; corrigida: boolean }) {
  const atras = fotos.slice(1, 3);
  return (
    <motion.div initial="rest" animate="rest" whileHover="hover" className="relative">
      {atras.map((foto, i) => (
        <motion.div key={i} variants={LEQUE[i]} transition={softSpring} className="absolute inset-0 origin-bottom">
          <FolhaMini aluno={aluno} foto={foto} corrigida={corrigida} />
        </motion.div>
      ))}
      <motion.div variants={{ rest: { y: 0 }, hover: { y: -3 } }} transition={softSpring} className="relative">
        <FolhaMini aluno={aluno} foto={fotos[0]} corrigida={corrigida} />
      </motion.div>
      {fotos.length > 1 && <span className="sr-only">{fotos.length} folhas</span>}
    </motion.div>
  );
}

function FolhaMini({ aluno, foto, corrigida = false }: { aluno: Student; foto?: string; corrigida?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return foto ? <img src={foto} alt={`Foto da prova de ${aluno.nome}`} className="aspect-[3/4] w-full rounded-[4px] border border-line object-cover shadow-card" /> : <ExamThumb st={aluno} corrigida={corrigida} />;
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

/* --------------------------- a pilha da turma --------------------------- */

const COR_ETAPA: Record<string, string> = {
  recebida: "bg-line-strong",
  lendo: "bg-brand",
  corrigindo: "bg-brand",
  pronta: "bg-sage",
};

function Pilha({
  previas,
  envios,
  simulados,
  status,
  faltam,
  naoRealizadas,
}: {
  previas: PreviaEnvio[];
  envios: EnvioReal[];
  simulados: Student[];
  status: Record<string, string>;
  faltam: number;
  naoRealizadas: boolean;
}) {
  // uma pilha por aluno: várias fotos do mesmo aluno viram um leque, com o nome uma vez só
  const porAluno = new Map<string, { id: string; aluno: Student; fotos: (string | undefined)[]; s: string; pendente: boolean }>();
  for (const e of [...envios].reverse()) {
    const g = porAluno.get(e.aluno.id);
    if (g) g.fotos.push(...e.fotos);
    else porAluno.set(e.aluno.id, { id: e.id, aluno: e.aluno, fotos: [...e.fotos], s: status[e.id] ?? status[e.aluno.id] ?? "recebida", pendente: !!e.correcao.pendente });
  }
  const folhas = [
    // as mais recentes primeiro
    ...porAluno.values(),
    ...simulados.map((a) => ({ id: a.id, aluno: a, fotos: [undefined], s: status[a.id] ?? "pronta", pendente: false })),
  ];

  const corrigindo = previas.filter((p) => p.estado !== "erro");

  return (
    <section className="mt-14">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl font-medium tracking-tight">Na pilha</h2>
        {faltam > 0 && <span className="font-hand text-[22px] leading-none text-pencil">{naoRealizadas ? `${faltam} não realizadas` : `faltam ${faltam}`}</span>}
      </div>

      {corrigindo.length > 0 && (
        <p className="mb-4 flex items-start gap-2 rounded-2xl bg-amber-soft px-4 py-3 text-sm text-ink">
          <Clock size={16} className="mt-0.5 shrink-0 text-amber" aria-hidden />
          <span>
            <b className="font-semibold">A correção de cada prova pode levar até 5 minutos.</b> A IA lê o raciocínio linha a linha. Pode
            seguir fotografando as outras, recarregar ou sair desta tela: a correção continua no servidor.
          </span>
        </p>
      )}

      {folhas.length === 0 && corrigindo.length === 0 ? (
        <div className="card grid place-items-center px-6 py-10 text-center text-sm text-ink-soft">Vazia por enquanto.</div>
      ) : (
        <div className="grid grid-cols-3 gap-x-7 gap-y-7 px-2 sm:grid-cols-5 lg:grid-cols-6">
          {/* fotos que ainda estão subindo para o agente */}
          {corrigindo.map((p) => (
            <div key={p.id} aria-label={p.estado === "enviando" ? "Enviando" : "Na fila"}>
              <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-[4px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.foto} alt="Foto da prova enviada" className="aspect-[3/4] w-full rounded-[4px] border border-line object-cover opacity-80 shadow-card" />
                {p.estado === "enviando" && (
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 h-10 bg-gradient-to-b from-transparent via-brand/25 to-transparent"
                    animate={{ top: ["0%", "88%", "0%"] }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
              </motion.div>
              <p className="mt-2 flex items-center gap-1.5 font-hand text-[19px] leading-none text-pencil">
                <span className="h-2 w-2 shrink-0 rounded-full bg-brand" />
                {p.estado === "enviando" ? "enviando" : "na fila"}
              </p>
            </div>
          ))}
          {folhas.map((f) => (
            <Link key={f.id} href={`${rotaProvaDemo("correcao")}?aluno=${encodeURIComponent(f.id)}`} className="group block" aria-label={`${f.aluno.nome}${f.fotos.length > 1 ? `, ${f.fotos.length} folhas` : ""}: ${f.pendente ? "correção parou" : etapa(f.s)}`}>
              <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 200, damping: 22 }}>
                <Leque aluno={f.aluno} fotos={f.fotos} corrigida={f.s === "pronta"} />
              </motion.div>
              <p className="mt-2 flex items-center gap-1.5 font-hand text-[19px] leading-none text-pencil">
                <span className={cx("h-2 w-2 shrink-0 rounded-full", f.pendente ? "bg-amber" : COR_ETAPA[f.s] ?? "bg-line-strong")} />
                <span className="truncate">{f.aluno.nome.split(" ")[0]}</span>
              </p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
