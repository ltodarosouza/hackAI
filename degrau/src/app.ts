/** API do Degrau, exportada para a Vercel e para o servidor local. Contrato em docs/api.md. */
import path from "node:path";
import { waitUntil } from "@vercel/functions";
import { Hono, type Context } from "hono";
import { lerArquivo } from "./armazem.ts";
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
import { MODELO_PLANO, PASTA_RESULTADOS } from "./config.ts";
import { desempenhoProva, desempenhoTurma, historicoAluno, mapaAvaliacao } from "./desempenho.ts";
import { ErroRespostaIA } from "./featherless.ts";
import { montarPlano } from "./etapas/plano.ts";
import { montarTurma } from "./etapas/turma.ts";
import { corrigirAoVivo, prepararPaginas, provaEmCorrecao, type AvancoCorrecao, type Pagina } from "./pipeline.ts";
import { PedidoPlano, QuestaoAvaliacao, type CorrecaoProva, type RespostaPlano } from "./schemas.ts";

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

/** Caminho local da imagem tratada (as fotos ficam em resultados/, pelo armazem). */
async function imagemLocal(arquivo: string) {
  if (path.basename(arquivo) !== arquivo) throw new Error("arquivo inválido");
  const caminho = path.join(PASTA_RESULTADOS, arquivo);
  if (!(await lerArquivo(`resultados/${arquivo}`))) throw new Error(arquivo);
  return caminho;
}

/**
 * Roda o agente e salva cada avanço na prova. As gravações vão em fila (uma de cada vez)
 * e só trocam os campos da correção: um PATCH de vínculo no meio do caminho não se perde.
 */
let filaDoAgente: Promise<void> = Promise.resolve();

/** Uma prova por vez nesta instância: a Featherless limita chamadas simultâneas. */
function rodarCorrecao(base: CorrecaoProva, paginas: Pagina[]) {
  const vez = filaDoAgente.then(() => corrigirESalvar(base, paginas));
  filaDoAgente = vez.catch(() => {});
  return vez;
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
// Plano de aulas: a ordem vem pronta do front; o modelo escreve o roteiro.
// O mesmo pedido devolve o mesmo plano sem chamar o modelo de novo (enquanto a instância viver).
const planosProntos = new Map<string, RespostaPlano>();
const MAX_PLANOS_GUARDADOS = 50;

app.post("/api/plano", async (c) => {
  let corpo: unknown;
  try {
    corpo = await c.req.json();
  } catch {
    return c.json({ erro: "Envie o pedido do plano em JSON." }, 400);
  }
  const pedido = PedidoPlano.safeParse(corpo);
  if (!pedido.success) {
    const problema = pedido.error.issues[0];
    return c.json({ erro: `Pedido do plano inválido: ${problema?.path.join(".") ?? ""} ${problema?.message ?? ""}`.trim() }, 400);
  }

  const chave = JSON.stringify(pedido.data);
  const pronto = planosProntos.get(chave);
  if (pronto) return c.json(pronto);

  try {
    const plano: RespostaPlano = { aulas: await montarPlano(pedido.data), fonte: "agente", modelo: MODELO_PLANO };
    if (planosProntos.size >= MAX_PLANOS_GUARDADOS) planosProntos.delete(planosProntos.keys().next().value!);
    planosProntos.set(chave, plano);
    return c.json(plano);
  } catch (e) {
    if (e instanceof ErroRespostaIA) console.error(`[plano] ${e.name}: ${e.motivo}`);
    else console.error(e);
    const mensagem = (e as Error).message;
    return c.json({ erro: mensagem.includes("FEATHERLESS_API_KEY") ? mensagem : "Não consegui montar o plano de aulas: " + mensagem }, 500);
  }
});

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
