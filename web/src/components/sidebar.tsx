"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Home, LifeBuoy, LogOut, Menu, Settings, Users, X } from "lucide-react";
import { PROVA } from "@/lib/data";
import { alunosDaTurma, useConta } from "@/lib/conta";
import { cx, spring } from "./ui";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 place-items-center rounded-[12px] bg-ink text-white shadow-lift">
        {/* raiz: um nó com ramificações para baixo */}
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
          <circle cx="10" cy="5" r="2.6" fill="#fff" />
          <path d="M10 7.5v4M10 11.5l-4.5 4M10 11.5l4.5 4M10 11.5v5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="14.5" cy="15.5" r="1.8" fill="#d9412f" />
        </svg>
      </span>
      <span className="font-display text-[22px] font-semibold tracking-tight">Raiz</span>
    </Link>
  );
}

export function Sidebar() {
  return (
    <aside className="no-print sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col gap-8 border-r border-line bg-paper/80 px-4 py-6 backdrop-blur lg:flex">
      <SidebarContent pillId="nav-pill" />
    </aside>
  );
}

/** celular/tablet: barra no topo com menu em gaveta */
export function MobileBar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);

  return (
    <div className="no-print lg:hidden">
      <div className="flex items-center justify-between border-b border-line bg-paper px-4 py-3">
        <Logo />
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-ink-soft"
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
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={spring}
              className="fixed inset-y-0 left-0 z-[71] flex w-[280px] flex-col gap-8 overflow-y-auto bg-paper px-4 py-6 shadow-lift"
            >
              <button
                onClick={() => setOpen(false)}
                aria-label="Fechar menu"
                className="absolute right-3 top-5 grid h-9 w-9 place-items-center rounded-full text-ink-faint hover:bg-paper-deep"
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

function SidebarContent({ pillId }: { pillId: string }) {
  const path = usePathname();
  const { conta, sair } = useConta();
  const turmas = conta?.turmas ?? [];
  const iniciais = (conta?.nome ?? "")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  const nav = [
    { href: "/", label: "Início", icon: Home },
    { href: `/avaliacao/${PROVA.id}/captura`, label: "Avaliações", icon: BookOpen, match: "/avaliacao" },
    { href: "#", label: "Alunos", icon: Users },
  ];

  return (
    <>
      <div className="px-2">
        <Logo />
      </div>

      <nav className="flex flex-col gap-1">
        {nav.map((n) => {
          const active = n.match ? path.startsWith(n.match) : path === n.href;
          return (
            <Link
              key={n.label}
              href={n.href}
              className={cx(
                "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "text-ink" : "text-ink-soft hover:text-ink",
              )}
            >
              {active && (
                <motion.span
                  layoutId={pillId}
                  className="absolute inset-0 rounded-xl bg-surface shadow-card"
                  transition={spring}
                />
              )}
              <n.icon size={18} className="relative" />
              <span className="relative">{n.label}</span>
            </Link>
          );
        })}
      </nav>

      <div>
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Turmas</p>
        <div className="flex flex-col gap-0.5">
          {turmas.map((t) => {
            const ativa = t.nome === PROVA.turma;
            const n = alunosDaTurma(t);
            return (
              <Link
                key={t.id}
                href={ativa ? `/avaliacao/${PROVA.id}/captura` : "/"}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-ink-soft hover:bg-surface hover:text-ink"
              >
                <span className="flex items-center gap-2.5">
                  <span className={cx("h-2 w-2 rounded-full", ativa ? "bg-amber" : "bg-line-strong")} />
                  {t.nome}
                </span>
                <span className="text-xs tabular-nums text-ink-faint" title={n ? `${n} alunos` : "Sem alunos ainda"}>
                  {n || "—"}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-1">
        <a className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-soft hover:text-ink" href="#">
          <LifeBuoy size={17} /> Ajuda
        </a>
        <a className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-ink-soft hover:text-ink" href="#">
          <Settings size={17} /> Configurações
        </a>
        <div className="card mt-3 flex items-center gap-3 p-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">{iniciais || "?"}</span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-semibold">{conta?.nome || "Professor(a)"}</p>
            <p className="truncate text-xs text-ink-faint">{conta?.email}</p>
          </div>
          <button
            onClick={sair}
            aria-label="Sair"
            title="Sair"
            className="-mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-faint hover:bg-paper-deep hover:text-ink"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </>
  );
}
