"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BookOpen, Home, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { PROVA } from "@/lib/data";
import { alunosDaTurma, useConta } from "@/lib/conta";
import { cx, spring } from "./ui";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link href="/" aria-label="Raiz — Início" className={cx("flex items-center gap-2.5 rounded-xl", FOCUS)}>
      <span className="relative grid h-9 w-9 place-items-center rounded-[12px] bg-ink text-white shadow-lift">
        {/* raiz: um nó com ramificações para baixo */}
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="5" r="2.6" fill="#fff" />
          <path d="M10 7.5v4M10 11.5l-4.5 4M10 11.5l4.5 4M10 11.5v5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="14.5" cy="15.5" r="1.8" fill="#d9412f" />
        </svg>
      </span>
      {!compact && <span className="font-display text-[22px] font-semibold tracking-tight">Raiz</span>}
    </Link>
  );
}

const STORAGE_KEY = "raiz:sidebar-recolhida";

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const reduce = useReducedMotion();

  // lembra a escolha; lê depois de montar para não divergir do HTML do servidor
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {}
  }, []);
  const toggle = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(STORAGE_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 72 : 248 }}
      transition={reduce ? { duration: 0 } : spring}
      className={cx(
        "no-print sticky top-0 hidden h-screen shrink-0 flex-col gap-6 overflow-x-hidden overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-r border-line bg-paper/80 py-6 backdrop-blur lg:flex",
        collapsed ? "px-3" : "px-4",
      )}
    >
      <Suspense fallback={null}>
        <SidebarContent pillId="nav-pill" collapsed={collapsed} onToggle={toggle} />
      </Suspense>
    </motion.aside>
  );
}

/** celular/tablet: barra no topo com menu em gaveta */
export function MobileBar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="no-print lg:hidden">
      <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Logo />
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          className={cx("grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-ink-soft hover:text-ink", FOCUS)}
        >
          <Menu size={19} />
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="fixed inset-0 z-[70] bg-ink/30"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={spring}
              className="fixed inset-y-0 left-0 z-[71] flex w-[280px] flex-col gap-8 overflow-y-auto bg-paper px-4 py-6 shadow-lift"
            >
              <button
                onClick={() => setOpen(false)}
                aria-label="Fechar menu"
                className={cx("absolute right-3 top-4 grid h-11 w-11 place-items-center rounded-full text-ink-faint hover:bg-paper-deep", FOCUS)}
              >
                <X size={18} />
              </button>
              <Suspense fallback={null}>
                <SidebarContent pillId="nav-pill-mobile" />
              </Suspense>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

const ETAPAS = [
  { slug: "captura", label: "Captura" },
  { slug: "correcao", label: "Correção" },
  { slug: "mapa", label: "Mapa da turma" },
  { slug: "grupos", label: "Grupos" },
  { slug: "relatorio", label: "Relatório" },
];

function SidebarContent({ pillId, collapsed = false, onToggle }: { pillId: string; collapsed?: boolean; onToggle?: () => void }) {
  const path = usePathname();
  const { conta, sair } = useConta();
  const turmas = conta?.turmas ?? [];
  const iniciais = (conta?.nome ?? "")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  const turmaId = useSearchParams().get("turma");
  const emLista = path === "/avaliacoes";
  const emAvaliacao = path.startsWith("/avaliacao/");
  const base = `/avaliacao/${PROVA.id}`;

  const itens = [
    { href: "/avaliacoes", label: "Todas", todas: true },
    ...ETAPAS.map((e) => ({ href: `${base}/${e.slug}`, label: e.label, todas: false })),
  ];
  const ativoDe = (it: (typeof itens)[number]) => (it.todas ? emLista && !turmaId : path === it.href);
  const secaoAtiva = (emLista && !turmaId) || emAvaliacao;

  const linha = (ativa: boolean) =>
    cx(
      "relative flex min-h-11 items-center rounded-xl text-sm transition-colors",
      collapsed ? "justify-center" : "gap-3 px-3",
      ativa ? "font-semibold text-ink" : "text-ink-soft hover:bg-paper-deep hover:text-ink",
      FOCUS,
    );
  // marcador do item atual: uma barrinha de tinta na borda esquerda que desliza entre os itens
  const marca = (
    <motion.span
      layoutId={`${pillId}-marca`}
      aria-hidden
      className="absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-full bg-ink"
      transition={spring}
    />
  );

  return (
    <>
      <div className={cx("flex gap-2", collapsed ? "flex-col items-center" : "items-center justify-between px-2")}>
        <Logo compact={collapsed} />
        {onToggle && (
          <button
            onClick={onToggle}
            aria-label={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
            className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-faint hover:bg-paper-deep hover:text-ink", FOCUS)}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        )}
      </div>

      <nav aria-label="Principal" className="flex flex-col gap-1">
        <Link href="/" aria-current={path === "/" ? "page" : undefined} title={collapsed ? "Início" : undefined} className={linha(path === "/")}>
          {path === "/" && marca}
          <Home size={18} className="relative shrink-0" aria-hidden />
          {collapsed ? <span className="sr-only">Início</span> : <span className="relative">Início</span>}
        </Link>

        {collapsed ? (
          <Link
            href="/avaliacoes"
            aria-current={secaoAtiva ? "page" : undefined}
            title="Avaliações"
            className={linha(secaoAtiva)}
          >
            {secaoAtiva && marca}
            <BookOpen size={18} className="relative shrink-0" aria-hidden />
            <span className="sr-only">Avaliações</span>
          </Link>
        ) : (
          <div role="group" aria-labelledby={`${pillId}-aval`}>
            {/* rótulo do grupo: não clica, a cascata fica sempre à vista */}
            <p className="flex min-h-11 items-center gap-3 px-3 text-sm font-medium text-ink">
              <BookOpen size={18} className="shrink-0" aria-hidden />
              <span id={`${pillId}-aval`}>Avaliações</span>
            </p>

            <ul>
              {itens.map((it, i) => {
                const ativo = ativoDe(it);
                const ultimo = i === itens.length - 1;
                return (
                  <li key={it.label} className="relative">
                    {/* linha de árvore: tronco vertical + cotovelo arredondado até o item */}
                    <span
                      aria-hidden
                      className={cx(
                        "absolute left-[21px] top-0 h-1/2 w-3 rounded-bl-xl border-b border-l transition-colors",
                        ativo ? "border-ink" : "border-line-strong",
                      )}
                    />
                    {!ultimo && <span aria-hidden className="absolute bottom-0 left-[21px] top-1/2 w-px bg-line-strong" />}
                    <Link
                      href={it.href}
                      aria-current={ativo ? "page" : undefined}
                      className={cx(
                        "relative ml-9 flex min-h-11 items-center rounded-xl px-3 text-sm transition-colors",
                        ativo ? "font-semibold text-ink" : "text-ink-soft hover:bg-paper-deep hover:text-ink",
                        FOCUS,
                      )}
                    >
                      {ativo && marca}
                      {it.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>

      <nav aria-labelledby={`${pillId}-turmas`}>
        {collapsed ? (
          <span id={`${pillId}-turmas`} className="sr-only">Turmas</span>
        ) : (
          <p id={`${pillId}-turmas`} className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
            Turmas
          </p>
        )}
        <div className="flex flex-col gap-0.5">
          {turmas.map((t) => {
            const active = emLista && turmaId === t.id;
            const emAndamento = t.nome === PROVA.turma;
            const n = alunosDaTurma(t);
            return (
              <Link
                key={t.id}
                href={`/avaliacoes?turma=${t.id}`}
                aria-current={active ? "page" : undefined}
                title={collapsed ? t.nome : undefined}
                className={cx(
                  "relative flex min-h-11 items-center rounded-xl text-sm transition-colors",
                  collapsed ? "justify-center" : "justify-between px-3",
                  active ? "font-semibold text-ink" : "text-ink-soft hover:bg-paper-deep hover:text-ink",
                  FOCUS,
                )}
              >
                {active && marca}
                <span className="flex items-center gap-2.5">
                  {/* amarelo = tem prova em andamento (e o texto diz o mesmo para leitores de tela) */}
                  <span className={cx("h-2 w-2 rounded-full", emAndamento ? "bg-amber" : "bg-line-strong")} aria-hidden />
                  <span className={collapsed ? "text-xs" : undefined}>{collapsed ? t.nome.replace(" ", "") : t.nome}</span>
                  {emAndamento && <span className="sr-only">, prova em andamento</span>}
                </span>
                {!collapsed && (
                  <span className="text-xs tabular-nums text-ink-faint" title={n ? `${n} alunos` : "Sem alunos ainda"}>
                    {n || "—"}
                    {n > 0 && <span className="sr-only"> alunos</span>}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className={cx("mt-auto flex items-center", collapsed ? "flex-col gap-2" : "card gap-3 p-3")}>
        <span
          title={collapsed ? conta?.nome : undefined}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper-deep text-sm font-semibold text-ink"
        >
          {iniciais || "?"}
        </span>
        {!collapsed && (
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold">{conta?.nome || "Professor(a)"}</p>
            <p className="truncate text-xs text-ink-faint">{conta?.email}</p>
          </div>
        )}
        <button
          onClick={sair}
          aria-label="Sair"
          title="Sair"
          className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-faint hover:bg-paper-deep hover:text-ink", !collapsed && "-mr-1", FOCUS)}
        >
          <LogOut size={17} />
        </button>
      </div>
    </>
  );
}
