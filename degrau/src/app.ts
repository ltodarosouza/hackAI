/** API do Degrau, exportada para a Vercel e para o servidor local. Contrato em docs/api.md. */
import fs from "node:fs/promises";
import path from "node:path";
import { waitUntil } from "@vercel/functions";
import { Hono, type Context } from "hono";
import { lerArquivo, lerJson, salvar, salvarJson, usaNuvem, usuarioDoToken } from "./armazem.ts";
import {
  apagarProva,
  criarAvaliacao,
  criarTurma,
  ErroCadastro,
  lerAluno,
  lerAvaliacao,
  lerProva,
  lerTurma,
  listarAlunos,
  listarAvaliacoes,
  listarProvas,
  listarTurmas,
  salvarProva,
  vincularProva,
} from "./cadastro.ts";
import { MODELO_DIAGNOSTICO, MODELO_PLANO, PASTA_RESULTADOS } from "./config.ts";
import { desempenhoProva, desempenhoTurma, historicoAluno, mapaAvaliacao } from "./desempenho.ts";
import { ErroRespostaIA } from "./featherless.ts";
import { montarDiagnostico } from "./etapas/diagnosticoTurma.ts";
import { montarPlano } from "./etapas/plano.ts";
import { montarTurma } from "./etapas/turma.ts";
import { corrigirAoVivo, prepararPaginas, provaEmCorrecao, type AvancoCorrecao, type Pagina } from "./pipeline.ts";
import { ContaProfessor, PedidoDiagnostico, PedidoPlano, QuestaoAvaliacao, type CorrecaoProva, type RespostaDiagnostico, type RespostaPlano } from "./schemas.ts";

const TAMANHO_MAX_FOTO = 4 * 1024 * 1024;
const app = new Hono();

app.onError((e, c) => {
  if (e instanceof ErroCadastro) return c.json({ erro: e.message }, e.status);
  console.error(e);
  return c.json({ erro: "Erro interno: " + e.message }, 500);
});

const naoAchou = (c: Context, o: string) => c.json({ erro: `${o} não encontrada.` }, 404);
const corpo = async (c: Context): Promise<Record<string, unknown>> => {
  try {
    const j = await c.req.json();
    return j && typeof j === "object" ? j : {};
  } catch {
    return {};
  }
};
const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

// ===========================================================================
// Conta do professor (login pelo Supabase Auth): nome e turmas em contas/<id do usuário>.json
// ===========================================================================
async function usuario(c: Context) {
  const token = c.req.header("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return usuarioDoToken(token);
}

app.get("/api/conta", async (c) => {
  if (!usaNuvem()) return c.json({ erro: "Login indisponível: o Supabase não está configurado." }, 501);
  const u = await usuario(c);
  if (!u) return c.json({ erro: "Faça login de novo." }, 401);
  const conta = await lerJson(`contas/${u.id}.json`, ContaProfessor);
  return conta ? c.json(conta) : c.json({ erro: "Conta ainda sem dados." }, 404);
});

app.put("/api/conta", async (c) => {
  if (!usaNuvem()) return c.json({ erro: "Login indisponível: o Supabase não está configurado." }, 501);
  const u = await usuario(c);
  if (!u) return c.json({ erro: "Faça login de novo." }, 401);
  const r = ContaProfessor.safeParse({ ...(await corpo(c)), email: u.email });
  if (!r.success) return c.json({ erro: "Conta inválida: " + r.error.issues[0]?.message }, 400);
  await salvarJson(`contas/${u.id}.json`, r.data);
  return c.json(r.data);
});

// ===========================================================================
// Turmas
// ===========================================================================
app.get("/api/turmas", async (c) => {
  const [turmas, alunos, avaliacoes] = await Promise.all([listarTurmas(), listarAlunos(), listarAvaliacoes()]);
  return c.json(
    turmas
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .map((t) => ({
        ...t,
        alunos: alunos.filter((a) => a.turmaId === t.id).length,
        avaliacoes: avaliacoes.filter((a) => a.turmaId === t.id).length,
        ultimaAvaliacao: avaliacoes.find((a) => a.turmaId === t.id) ?? null,
      })),
  );
});

app.post("/api/turmas", async (c) => {
  const nome = texto((await corpo(c)).nome);
  if (!nome) return c.json({ erro: "Envie o nome da turma em 'nome'." }, 400);
  const { turma, criada } = await criarTurma(nome);
  return c.json(turma, criada ? 201 : 200);
});

app.get("/api/turmas/:id", async (c) => {
  const turma = await lerTurma(c.req.param("id"));
  if (!turma) return naoAchou(c, "Turma");
  const [alunos, avaliacoes] = await Promise.all([listarAlunos(turma.id), listarAvaliacoes(turma.id)]);
  return c.json({ ...turma, alunos: alunos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")), avaliacoes });
});

app.get("/api/turmas/:id/alunos", async (c) => {
  const turma = await lerTurma(c.req.param("id"));
  if (!turma) return naoAchou(c, "Turma");
  return c.json((await listarAlunos(turma.id)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
});

app.get("/api/turmas/:id/avaliacoes", async (c) => {
  const turma = await lerTurma(c.req.param("id"));
  if (!turma) return naoAchou(c, "Turma");
  return c.json(await listarAvaliacoes(turma.id));
});

app.post("/api/turmas/:id/avaliacoes", async (c) => {
  const turma = await lerTurma(c.req.param("id"));
  if (!turma) return naoAchou(c, "Turma");
  const b = await corpo(c);
  const data = texto(b.data);
  if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) return c.json({ erro: "Use a data no formato AAAA-MM-DD." }, 400);
  const questoes = QuestaoAvaliacao.array().safeParse(b.questoes ?? []);
  if (!questoes.success) return c.json({ erro: "Questões inválidas: " + questoes.error.issues[0]?.message }, 400);
  const avaliacao = await criarAvaliacao(turma.id, { titulo: texto(b.titulo) ?? "", data, questoes: questoes.data });
  return c.json(avaliacao, 201);
});

/** Visão geral da turma ao longo do tempo: cada avaliação e cada aluno. */
app.get("/api/turmas/:id/desempenho", async (c) => {
  const turma = await lerTurma(c.req.param("id"));
  if (!turma) return naoAchou(c, "Turma");
  const [alunos, avaliacoes, provas] = await Promise.all([listarAlunos(turma.id), listarAvaliacoes(turma.id), listarProvas()]);
  return c.json(desempenhoTurma(turma, alunos, avaliacoes, provas.filter((p) => p.turmaId === turma.id && corrigida(p))));
});

// ===========================================================================
// Avaliações
// ===========================================================================
app.get("/api/avaliacoes/:id", async (c) => {
  const av = await lerAvaliacao(c.req.param("id"));
  if (!av) return naoAchou(c, "Avaliação");
  const provas = (await listarProvas()).filter((p) => p.avaliacaoId === av.id);
  return c.json({ ...av, provas: provas.map((p) => ({ id: p.id, alunoId: p.alunoId ?? null, aluno: p.aluno, degrau: p.degrau, criadaEm: p.criadaEm ?? null, pendente: p.pendente ?? null, estado: p.estado ?? "pronta" })) });
});

/** O que o mapa da turma consome: desempenho por aluno, por questão e por degrau. */
app.get("/api/avaliacoes/:id/mapa", async (c) => {
  const av = await lerAvaliacao(c.req.param("id"));
  if (!av) return naoAchou(c, "Avaliação");
  const [turma, alunos, provas] = await Promise.all([lerTurma(av.turmaId), listarAlunos(av.turmaId), listarProvas()]);
  if (!turma) return naoAchou(c, "Turma");
  return c.json(mapaAvaliacao(turma, av, alunos, provas.filter((p) => p.avaliacaoId === av.id && corrigida(p))));
});

// ===========================================================================
// Alunos
// ===========================================================================
app.get("/api/alunos/:id", async (c) => {
  const aluno = await lerAluno(c.req.param("id"));
  if (!aluno) return c.json({ erro: "Aluno não encontrado." }, 404);
  const [provas, avaliacoes] = await Promise.all([listarProvas(), listarAvaliacoes(aluno.turmaId)]);
  return c.json(historicoAluno(aluno, provas.filter((p) => p.alunoId === aluno.id && corrigida(p)), avaliacoes));
});

// ===========================================================================
// Provas
// ===========================================================================
const MAX_PAGINAS = 8;

/** Entra no desempenho só a prova que a IA terminou de corrigir. */
const corrigida = (p: CorrecaoProva) => !p.pendente && (p.estado ?? "pronta") === "pronta";

/** Na Vercel a função continua viva depois da resposta até a promessa terminar. */
function emSegundoPlano(tarefa: Promise<unknown>) {
  try {
    waitUntil(tarefa);
  } catch {
    // fora da Vercel: o processo do servidor continua rodando a tarefa
  }
}

const vinculoDe = (p: CorrecaoProva) => ({ turmaId: p.turmaId, avaliacaoId: p.avaliacaoId, alunoId: p.alunoId, aluno: p.aluno, criadaEm: p.criadaEm });

/** O pipeline grava as páginas tratadas no disco da instância; na nuvem elas também vão para o armazem. */
async function subirPaginas(paginas: Pagina[]) {
  if (!usaNuvem()) return;
  await Promise.all(paginas.map(async (p) => salvar(`resultados/${p.imagem.arquivo}`, await fs.readFile(p.caminho), "image/jpeg")));
}

/** Caminho local da imagem tratada; na nuvem baixa do armazem se esta instância não tiver a cópia. */
async function imagemLocal(arquivo: string) {
  if (path.basename(arquivo) !== arquivo) throw new Error("arquivo inválido");
  const caminho = path.join(PASTA_RESULTADOS, arquivo);
  const conteudo = await lerArquivo(`resultados/${arquivo}`);
  if (!conteudo) throw new Error(arquivo);
  if (usaNuvem()) {
    await fs.mkdir(PASTA_RESULTADOS, { recursive: true });
    await fs.writeFile(caminho, conteudo);
  }
  return caminho;
}

/** Quantas provas esta instância corrige ao mesmo tempo (as outras esperam na fila). */
const PROVAS_SIMULTANEAS = Math.max(1, Number(process.env.DEGRAU_PROVAS_SIMULTANEAS ?? 3));
let rodando = 0;
const esperando: (() => void)[] = [];

/**
 * Roda o agente e salva cada avanço na prova. As gravações vão em fila (uma de cada vez)
 * e só trocam os campos da correção: um PATCH de vínculo no meio do caminho não se perde.
 */
async function rodarCorrecao(base: CorrecaoProva, paginas: Pagina[]) {
  // quem sai passa a vaga direto para o próximo da fila (sem abrir brecha para furar a fila)
  if (rodando >= PROVAS_SIMULTANEAS) await new Promise<void>((liberar) => esperando.push(liberar));
  else rodando++;
  try {
    return await corrigirESalvar(base, paginas);
  } finally {
    const proximo = esperando.shift();
    if (proximo) proximo();
    else rodando--;
  }
}

async function corrigirESalvar(base: CorrecaoProva, paginas: Pagina[]) {
  const id = base.id;
  let ultima = base;
  let fila = Promise.resolve();
  const publicar = (avanco: Partial<AvancoCorrecao>) =>
    (fila = fila.then(async () => {
      try {
        const atual = (await lerProva(id)) ?? ultima;
        const nova: CorrecaoProva = { ...atual, ...avanco };
        // sem aluno escolhido, vale o nome que o agente leu no cabeçalho
        // Uma prova com aluno explícito já tem vínculo definitivo; o texto lido
        // só pode identificar provas que chegaram sem aluno.
        const nomeLido = !atual.alunoId && atual.turmaId && nova.leitura.aluno?.trim();
        ultima = nomeLido ? await vincularProva(nova, {}) : nova;
        if (!nomeLido) await salvarProva(nova);
      } catch (e) {
        console.error(`[${id}] não consegui salvar o avanço:`, e);
      }
    }));

  try {
    await corrigirAoVivo(paginas, publicar, (e, d) => console.log(`[${id}] ${e} ${d ?? ""}`));
  } catch (e) {
    if (e instanceof ErroRespostaIA) console.error(`[${id}] ${e.name}: ${e.motivo}`);
    else console.error(e);
    // A foto continua na plataforma, como prova pendente.
    await publicar({ estado: "erro", pendente: (e as Error).message, andamento: "A correção parou" });
  }
  await fila;
}

app.post("/api/provas", async (c) => {
  const form = await c.req.formData();
  // Várias fotos no campo 'foto' = páginas da mesma prova, na ordem.
  const fotos = form.getAll("foto").filter((f): f is File => f instanceof File);
  if (!fotos.length) return c.json({ erro: "Envie a foto no campo 'foto'." }, 400);
  if (fotos.length > MAX_PAGINAS) return c.json({ erro: `Envie no máximo ${MAX_PAGINAS} fotos por prova.` }, 400);
  if (fotos.some((f) => !f.type.startsWith("image/"))) return c.json({ erro: "Envie só imagens (JPG ou PNG)." }, 400);
  if (fotos.reduce((t, f) => t + f.size, 0) > TAMANHO_MAX_FOTO) {
    return c.json({ erro: fotos.length > 1 ? "As fotos juntas passam de 4 MB. Envie fotos menores." : "A imagem passa de 4 MB. Envie uma foto menor." }, 413);
  }
  const campo = (k: string) => texto(form.get(k));
  const alvo = { turmaId: campo("turmaId"), avaliacaoId: campo("avaliacaoId"), alunoId: campo("alunoId"), nome: campo("aluno") };

  // Confere o vínculo ANTES de começar a correção.
  if (alvo.avaliacaoId && !(await lerAvaliacao(alvo.avaliacaoId))) return naoAchou(c, "Avaliação");
  if (alvo.turmaId && !(await lerTurma(alvo.turmaId))) return naoAchou(c, "Turma");
  if (alvo.alunoId && !(await lerAluno(alvo.alunoId))) return c.json({ erro: "Aluno não encontrado." }, 404);

  const id = `prova-${Date.now()}`;
  let paginas: Pagina[];
  try {
    paginas = await prepararPaginas(await Promise.all(fotos.map(async (f) => Buffer.from(await f.arrayBuffer()))), id);
    await subirPaginas(paginas);
  } catch (e) {
    console.error(e);
    return c.json({ erro: "Não consegui abrir esta imagem: " + (e as Error).message }, 400);
  }

  // Responde na hora: a tela já abre a prova e acompanha o agente corrigindo.
  const prova = await vincularProva({ ...provaEmCorrecao(id, paginas, alvo.nome), andamento: "Na fila do agente" }, alvo);
  emSegundoPlano(rodarCorrecao(prova, paginas));
  return c.json(prova, 202);
});

/** Corrige de novo uma prova que parou (sem chave da IA, foto ilegível...). */
app.post("/api/provas/:id/corrigir", async (c) => {
  const p = await lerProva(c.req.param("id"));
  if (!p) return naoAchou(c, "Prova");
  if (p.estado === "corrigindo") return c.json(p, 202);
  let paginas: Pagina[];
  try {
    paginas = await Promise.all((p.paginas ?? [p.imagem]).map(async (imagem) => ({ imagem, caminho: await imagemLocal(imagem.arquivo) })));
  } catch (e) {
    return c.json({ erro: "Não achei as fotos desta prova: " + (e as Error).message }, 404);
  }
  const reiniciada: CorrecaoProva = { ...provaEmCorrecao(p.id, paginas, p.aluno), ...vinculoDe(p) };
  await salvarProva(reiniciada);
  emSegundoPlano(rodarCorrecao(reiniciada, paginas));
  return c.json(reiniciada, 202);
});

/** Filtros opcionais: ?turmaId=&avaliacaoId=&alunoId=&semAluno=1 */
app.get("/api/provas", async (c) => {
  const q = c.req.query();
  const provas = (await listarProvas()).filter(
    (p) =>
      (!q.turmaId || p.turmaId === q.turmaId) &&
      (!q.avaliacaoId || p.avaliacaoId === q.avaliacaoId) &&
      (!q.alunoId || p.alunoId === q.alunoId) &&
      (!q.semAluno || !p.alunoId),
  );
  return c.json(provas.map((p) => ({ id: p.id, aluno: p.aluno, degrau: p.degrau, turmaId: p.turmaId ?? null, avaliacaoId: p.avaliacaoId ?? null, alunoId: p.alunoId ?? null, criadaEm: p.criadaEm ?? null, pendente: p.pendente ?? null, estado: p.estado ?? "pronta" })));
});

app.get("/api/provas/:id", async (c) => {
  const p = await lerProva(c.req.param("id"));
  return p ? c.json(p) : naoAchou(c, "Prova");
});

app.get("/api/provas/:id/desempenho", async (c) => {
  const p = await lerProva(c.req.param("id"));
  return p ? c.json(desempenhoProva(p)) : naoAchou(c, "Prova");
});

/** Corrige o vínculo: { alunoId } ou { aluno: "Nome" }, e/ou { avaliacaoId } / { turmaId }. */
app.patch("/api/provas/:id", async (c) => {
  const p = await lerProva(c.req.param("id"));
  if (!p) return naoAchou(c, "Prova");
  const b = await corpo(c);
  return c.json(await vincularProva(p, { turmaId: texto(b.turmaId), avaliacaoId: texto(b.avaliacaoId), alunoId: texto(b.alunoId), nome: texto(b.aluno) }));
});

app.delete("/api/provas/:id", async (c) => {
  const p = await lerProva(c.req.param("id"));
  if (!p) return naoAchou(c, "Prova");
  await apagarProva(p.id);
  return c.body(null, 204);
});

/** Legado: junta todas as provas salvas numa turma só. Prefira /api/avaliacoes/:id/mapa. */
app.get("/api/turma", async (c) => c.json(montarTurma(c.req.query("nome") ?? "1º ano B", await listarProvas())));

// ===========================================================================
// Agentes de texto (só para o professor): diagnóstico da turma e plano de aulas.
// O front manda os dados prontos (contagens e trechos, sem nomes); o modelo escreve.
// O mesmo pedido devolve a mesma resposta sem chamar o modelo de novo (enquanto a instância viver).
// ===========================================================================
const MAX_GUARDADOS = 50;

function rotaDeAgente<P, R>(opcoes: {
  nome: string;
  oQue: string;
  validar: (corpo: unknown) => { success: true; data: P } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };
  montar: (pedido: P) => Promise<R>;
}) {
  const prontos = new Map<string, R>();
  return async (c: Context) => {
    let corpo: unknown;
    try {
      corpo = await c.req.json();
    } catch {
      return c.json({ erro: `Envie o pedido do ${opcoes.oQue} em JSON.` }, 400);
    }
    const pedido = opcoes.validar(corpo);
    if (!pedido.success) {
      const problema = pedido.error.issues[0];
      return c.json({ erro: `Pedido do ${opcoes.oQue} inválido: ${problema?.path.join(".") ?? ""} ${problema?.message ?? ""}`.trim() }, 400);
    }

    const chave = JSON.stringify(pedido.data);
    const pronto = prontos.get(chave);
    if (pronto) return c.json(pronto);

    try {
      const resposta = await opcoes.montar(pedido.data);
      if (prontos.size >= MAX_GUARDADOS) prontos.delete(prontos.keys().next().value!);
      prontos.set(chave, resposta);
      return c.json(resposta);
    } catch (e) {
      if (e instanceof ErroRespostaIA) console.error(`[${opcoes.nome}] ${e.name}: ${e.motivo}`);
      else console.error(e);
      const mensagem = (e as Error).message;
      return c.json({ erro: mensagem.includes("OPENROUTER_API_KEY") ? mensagem : `Não consegui montar o ${opcoes.oQue}: ` + mensagem }, 500);
    }
  };
}

/** Diagnóstico da turma: padrões de erro e de onde vem cada um. */
app.post(
  "/api/diagnostico",
  rotaDeAgente({
    nome: "diagnostico-turma",
    oQue: "diagnóstico",
    validar: (b) => PedidoDiagnostico.safeParse(b),
    montar: async (p): Promise<RespostaDiagnostico> => ({ diagnostico: await montarDiagnostico(p), fonte: "agente", modelo: MODELO_DIAGNOSTICO }),
  }),
);

/** Plano de aulas: a ordem vem pronta do front; o modelo escreve o roteiro. */
app.post(
  "/api/plano",
  rotaDeAgente({
    nome: "plano",
    oQue: "plano de aulas",
    validar: (b) => PedidoPlano.safeParse(b),
    montar: async (p): Promise<RespostaPlano> => ({ aulas: await montarPlano(p), fonte: "agente", modelo: MODELO_PLANO }),
  }),
);

// ===========================================================================
// Imagens tratadas
// ===========================================================================
// Imagem tratada de cada prova, guardada pelo armazem.
const servirResultado = async (c: Context) => {
  const arquivo = c.req.param("arquivo") ?? "";
  if (path.basename(arquivo) !== arquivo) return c.notFound();
  const dados = await lerArquivo(`resultados/${arquivo}`);
  if (!dados) return c.notFound();
  return c.body(new Uint8Array(dados), 200, { "content-type": arquivo.endsWith(".png") ? "image/png" : arquivo.endsWith(".json") ? "application/json" : "image/jpeg" });
};
app.get("/resultados/:arquivo", servirResultado);
app.get("/api/resultados/:arquivo", servirResultado);

export default app;
