"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BookOpenCheck,
  Check,
  ChevronsUpDown,
  FileText,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Stethoscope,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { alunosDaTurma, useConta, type Turma } from "@/lib/conta";
import { corDaTurma, rotaAlunos, rotaDiagnostico, rotaGrupos, rotaPlano, rotaTurma, useTurmaAtual } from "@/lib/rotas";
import { NovaTurmaButton } from "./nova-turma";
import { cx, spring } from "./ui";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const LARGURA_MENU = 264;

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

/** sigla curta da turma para os quadradinhos: "2º B" → "2ºB" */
const sigla = (nome: string) => nome.replace(/\s+/g, "").slice(0, 4);

/** "12 alunos", "1 aluno" ou "sem alunos" */
function contaAlunos(t: Turma) {
  const n = alunosDaTurma(t);
  if (n === 0) return "sem alunos";
  return n === 1 ? "1 aluno" : `${n} alunos`;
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
      <SidebarContent pillId="nav-pill" collapsed={collapsed} onToggle={toggle} />
    </motion.aside>
  );
}

/** chip com a cor e o nome da turma atual, para o celular mostrar onde o professor está */
function ChipTurma({ turma }: { turma: Turma }) {
  return (
    <span className="flex min-w-0 max-w-[9.5rem] items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-ink">
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: corDaTurma(turma.id) }} />
      <span className="truncate">{turma.nome}</span>
    </span>
  );
}

/** celular/tablet: barra no topo com menu em gaveta */
export function MobileBar() {
  const path = usePathname();
  const { turma, daUrl } = useTurmaAtual();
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
      <div className="flex items-center justify-between gap-3 border-b border-line bg-paper px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Logo />
          {daUrl && turma && <ChipTurma turma={turma} />}
        </div>
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink-soft hover:text-ink", FOCUS)}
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
              <SidebarContent pillId="nav-pill-mobile" />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Seletor de turma (estilo "trocar de workspace"). Ao clicar, abre uma lista
 * com todas as turmas da conta e o botão de nova turma.
 */
function SeletorTurma({
  turma,
  turmas,
  daUrl,
  collapsed,
}: {
  turma: Turma | null;
  turmas: Turma[];
  daUrl: boolean;
  collapsed: boolean;
}) {
  const path = usePathname();
  const [aberto, setAberto] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // o menu é portal no <body> (a barra lateral tem backdrop-blur, que prenderia o "fixed")
  const abrir = () => {
    const r = triggerRef.current?.getBoundingClientRect();
    if (r) {
      setPos(
        collapsed
          ? {
              top: Math.max(8, Math.min(r.top, window.innerHeight - 320)),
              left: Math.min(r.right + 8, window.innerWidth - LARGURA_MENU - 8),
            }
          : {
              top: r.bottom + 8,
              left: Math.max(8, Math.min(r.left, window.innerWidth - LARGURA_MENU - 8)),
            },
      );
    }
    setAberto(true);
  };

  // fecha ao trocar de página ou ao recolher/expandir a barra
  useEffect(() => setAberto(false), [path, collapsed]);

  // fecha com Esc e com clique fora; enquanto um modal (ex.: "Nova turma") estiver aberto, não reage
  useEffect(() => {
    if (!aberto) return;
    const dentro = (alvo: EventTarget | null) =>
      !!alvo && ((wrapRef.current?.contains(alvo as Node) ?? false) || (menuRef.current?.contains(alvo as Node) ?? false));
    const modalAberto = () => Array.from(document.querySelectorAll("[aria-modal]")).some((el) => !el.contains(wrapRef.current));

    const onDown = (e: PointerEvent) => {
      if (!dentro(e.target) && !modalAberto()) setAberto(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || modalAberto()) return;
      // captura no window: fecha só o menu, sem fechar também a gaveta do celular
      e.stopPropagation();
      setAberto(false);
      triggerRef.current?.focus();
    };
    const onScroll = (e: Event) => {
      if (!dentro(e.target)) setAberto(false);
    };
    const onResize = () => setAberto(false);

    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [aberto]);

  const cor = turma ? corDaTurma(turma.id) : undefined;
  const rotuloTrigger = turma ? `Turma ${turma.nome}, trocar de turma` : "Criar turma";

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (aberto ? setAberto(false) : abrir())}
        aria-haspopup="true"
        aria-expanded={aberto}
        aria-controls={aberto ? menuId : undefined}
        title={collapsed ? rotuloTrigger : undefined}
        style={collapsed && cor ? { backgroundColor: cor } : undefined}
        className={cx(
          "transition-colors",
          collapsed
            ? "grid h-11 w-11 place-items-center rounded-xl border border-line bg-surface text-[11px] font-bold text-ink hover:border-line-strong"
            : "flex min-h-11 w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left hover:border-line-strong",
          FOCUS,
        )}
      >
        {collapsed ? (
          <>
            <span className="leading-none">{turma ? sigla(turma.nome) : <Plus size={18} aria-hidden />}</span>
            <span className="sr-only">{rotuloTrigger}</span>
          </>
        ) : (
          <>
            <span
              aria-hidden
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper-deep text-xs font-bold text-ink"
              style={cor ? { backgroundColor: cor } : undefined}
            >
              {turma ? sigla(turma.nome) : <Plus size={16} />}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Turma</span>
              <span className="block truncate font-display text-[19px] font-semibold tracking-tight text-ink">
                {turma ? turma.nome : "Nenhuma"}
              </span>
              <span className="block text-xs text-ink-faint">{turma ? contaAlunos(turma) : "crie a primeira turma"}</span>
            </span>
            <ChevronsUpDown size={16} className="shrink-0 text-ink-faint" aria-hidden />
          </>
        )}
      </button>

      {aberto &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            style={{ top: pos.top, left: pos.left, width: LARGURA_MENU }}
            className="fixed z-[80] max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-lift"
          >
            <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Suas turmas</p>
            {turmas.length === 0 && <p className="px-2.5 pb-2 text-sm text-ink-soft">Você ainda não tem turmas.</p>}
            <ul className="flex flex-col gap-0.5">
              {turmas.map((t) => {
                const atual = turma?.id === t.id;
                return (
                  <li key={t.id}>
                    <Link
                      href={rotaTurma(t.id)}
                      aria-current={atual ? "true" : undefined}
                      onClick={() => setAberto(false)}
                      className={cx(
                        "flex min-h-11 items-center gap-3 rounded-xl px-2.5 text-sm transition-colors hover:bg-paper-deep",
                        atual ? "font-semibold text-ink" : "text-ink-soft hover:text-ink",
                        FOCUS,
                      )}
                    >
                      <span
                        aria-hidden
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[10px] font-bold text-ink"
                        style={{ backgroundColor: corDaTurma(t.id) }}
                      >
                        {sigla(t.nome)}
                      </span>
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate">{t.nome}</span>
                        <span className="block text-xs font-normal text-ink-faint">{contaAlunos(t)}</span>
                      </span>
                      {atual && (
                        <>
                          <Check size={16} className="shrink-0 text-ink" aria-hidden />
                          <span className="sr-only">(turma atual)</span>
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-1 border-t border-line pt-1">
              <NovaTurmaButton variant="ghost" className="w-full justify-start" />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function SidebarContent({ pillId, collapsed = false, onToggle }: { pillId: string; collapsed?: boolean; onToggle?: () => void }) {
  const path = usePathname();
  const { conta, sair } = useConta();
  const { turma, daUrl } = useTurmaAtual();
  const turmas = conta?.turmas ?? [];
  const iniciais = (conta?.nome ?? "")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  // itens da turma escolhida; só ficam marcados quando a URL é de fato desta turma
  type ItemTurma = { href: string; label: string; icon: LucideIcon; ativo: boolean };
  const itensTurma: ItemTurma[] = turma
    ? [
        {
          href: rotaTurma(turma.id),
          label: "Provas",
          icon: FileText,
          ativo: daUrl && (path === rotaTurma(turma.id) || path.startsWith(`/t/${turma.id}/provas/`)),
        },
        { href: rotaAlunos(turma.id), label: "Alunos", icon: GraduationCap, ativo: daUrl && path === rotaAlunos(turma.id) },
        { href: rotaGrupos(turma.id), label: "Grupos", icon: Users, ativo: daUrl && path === rotaGrupos(turma.id) },
        {
          href: rotaDiagnostico(turma.id),
          label: "Diagnóstico",
          icon: Stethoscope,
          ativo: daUrl && path === rotaDiagnostico(turma.id),
        },
        { href: rotaPlano(turma.id), label: "Plano de aulas", icon: BookOpenCheck, ativo: daUrl && path === rotaPlano(turma.id) },
      ]
    : [];

  const linha = (ativa: boolean) =>
    cx(
      "relative flex min-h-11 items-center rounded-xl text-sm transition-colors",
      collapsed ? "w-11 justify-center" : "gap-3 px-3",
      ativa ? "font-semibold text-ink" : "text-ink-soft hover:bg-paper-deep hover:text-ink",
      FOCUS,
    );
  // marcador do item atual: uma barrinha de tinta que desliza entre os itens
  // (na navegação da turma ela cai sobre a linha colorida à esquerda)
  const marca = (pos: string) => (
    <motion.span
      layoutId={`${pillId}-marca`}
      aria-hidden
      className={cx("absolute bottom-2.5 top-2.5 w-[3px] rounded-full bg-ink", pos)}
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

      <nav aria-label="Principal" className={cx("flex flex-col gap-1", collapsed && "items-center")}>
        <Link
          href="/"
          aria-current={path === "/" ? "page" : undefined}
          title={collapsed ? "Início" : undefined}
          className={linha(path === "/")}
        >
          {path === "/" && marca("left-0")}
          <Home size={18} className="relative shrink-0" aria-hidden />
          {collapsed ? <span className="sr-only">Início</span> : <span className="relative">Início</span>}
        </Link>
      </nav>

      <div className={cx("flex flex-col", collapsed ? "items-center gap-2" : "gap-3")}>
        <SeletorTurma turma={turma} turmas={turmas} daUrl={daUrl} collapsed={collapsed} />

        {turma && !collapsed && (
          // cascata da turma: tronco vertical + cotovelo arredondado até cada item (mesmo formato da antiga cascata de Avaliações)
          <nav aria-label={`Navegação da turma ${turma.nome}`}>
            <ul>
              {itensTurma.map((it, i) => {
                const ultimo = i === itensTurma.length - 1;
                return (
                  <li key={it.label} className="relative">
                    <span
                      aria-hidden
                      className={cx(
                        "absolute left-[21px] top-0 h-1/2 w-3 rounded-bl-xl border-b border-l transition-colors",
                        it.ativo ? "border-ink" : "border-line-strong",
                      )}
                    />
                    {!ultimo && <span aria-hidden className="absolute bottom-0 left-[21px] top-1/2 w-px bg-line-strong" />}
                    <Link
                      href={it.href}
                      aria-current={it.ativo ? "page" : undefined}
                      className={cx(
                        "relative ml-9 flex min-h-11 items-center rounded-xl px-3 text-sm transition-colors",
                        it.ativo ? "font-semibold text-ink" : "text-ink-soft hover:bg-paper-deep hover:text-ink",
                        FOCUS,
                      )}
                    >
                      {it.ativo && marca("left-0")}
                      {it.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        {turma && collapsed && (
          <nav aria-label={`Navegação da turma ${turma.nome}`} className="flex flex-col items-center gap-0.5">
            {itensTurma.map((it) => {
              const Icone = it.icon;
              return (
                <Link
                  key={it.label}
                  href={it.href}
                  aria-current={it.ativo ? "page" : undefined}
                  title={collapsed ? it.label : undefined}
                  className={linha(it.ativo)}
                >
                  {it.ativo && marca("left-0")}
                  <Icone size={18} className="relative shrink-0" aria-hidden />
                  <span className="sr-only">{it.label}</span>
                </Link>
              );
            })}
          </nav>
        )}
      </div>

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
