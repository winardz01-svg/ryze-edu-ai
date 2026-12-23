"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  Activity,
  BookOpen,
  Heart,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Network,
  TrendingUp,
  X,
  type LucideIcon,
} from "lucide-react";

export type WorkspaceViewId =
  | "dashboard"
  | "study"
  | "diagnosis"
  | "mindmap"
  | "progress"
  | "wellbeing"
  | "how";

interface NavItem {
  id: WorkspaceViewId;
  label: string;
  hint: string;
  icon: LucideIcon;
}

const WORKSPACE_NAV: NavItem[] = [
  { id: "dashboard", label: "Dashboard", hint: "Today's overview", icon: LayoutDashboard },
  { id: "study", label: "AI Council", hint: "Summaries, quiz, tutor, analogy", icon: BookOpen },
  { id: "diagnosis", label: "Reasoning Diagnosis", hint: "Find the gap in your thinking", icon: Activity },
  { id: "mindmap", label: "Mind Maps", hint: "See how ideas connect", icon: Network },
];

const RECORD_NAV: NavItem[] = [
  { id: "progress", label: "Progress", hint: "Quiz results and misconceptions", icon: TrendingUp },
  { id: "wellbeing", label: "Well-being", hint: "Pacing, reflection, workload", icon: Heart },
  { id: "how", label: "How it works", hint: "How the council studies with you", icon: Lightbulb },
];

function Wordmark() {
  return (
    <span className="serif inline-flex items-baseline text-[26px] leading-none tracking-[-0.02em] text-[var(--ink)]">
      Trace<span className="italic">Learn</span>
      <span className="text-[var(--accent)]">.</span>
    </span>
  );
}

function NavButton({
  item,
  active,
  badge,
  onSelect,
}: {
  item: NavItem;
  active: boolean;
  badge?: number;
  onSelect: (id: WorkspaceViewId) => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      aria-current={active ? "page" : undefined}
      className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
        active
          ? "ws-nav-active bg-[var(--ink)] text-[var(--ivory)]"
          : "text-[var(--ink)] hover:bg-[var(--accent-wash)]"
      }`}
    >
      <Icon
        className={`h-[18px] w-[18px] shrink-0 ${active ? "text-[var(--accent-soft)]" : "text-[var(--muted)] group-hover:text-[var(--accent-ink)]"}`}
        aria-hidden
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold leading-tight">{item.label}</span>
        <span
          className={`mt-0.5 hidden truncate text-[11px] leading-tight xl:block ${
            active ? "text-[var(--ivory)]/65" : "text-[var(--muted)]"
          }`}
        >
          {item.hint}
        </span>
      </span>
      {badge && badge > 0 ? (
        <span
          aria-label={`${badge} open learning gaps`}
          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
            active ? "bg-[var(--accent)] text-[var(--ink)]" : "bg-[var(--bad-wash)] text-[var(--bad)]"
          }`}
        >
          {badge}
        </span>
      ) : null}
    </button>
  );
}

function NavList({
  view,
  openGaps,
  onSelect,
}: {
  view: WorkspaceViewId;
  openGaps: number;
  onSelect: (id: WorkspaceViewId) => void;
}) {
  return (
    <nav aria-label="Workspace" className="flex flex-col gap-1">
      <p className="ws-label px-3 pb-1.5 pt-1">Workspace</p>
      {WORKSPACE_NAV.map((item) => (
        <NavButton key={item.id} item={item} active={view === item.id} onSelect={onSelect} />
      ))}
      <p className="ws-label px-3 pb-1.5 pt-5">Study record</p>
      {RECORD_NAV.map((item) => (
        <NavButton
          key={item.id}
          item={item}
          active={view === item.id}
          badge={item.id === "progress" ? openGaps : undefined}
          onSelect={onSelect}
        />
      ))}
    </nav>
  );
}

export function WorkspaceShell({
  view,
  dir,
  openGaps,
  onNavigate,
  children,
}: {
  view: WorkspaceViewId;
  dir: 1 | -1;
  openGaps: number;
  onNavigate: (id: WorkspaceViewId) => void;
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  function select(id: WorkspaceViewId) {
    setMenuOpen(false);
    onNavigate(id);
  }

  const currentLabel =
    [...WORKSPACE_NAV, ...RECORD_NAV].find((item) => item.id === view)?.label ?? "Dashboard";

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[252px] flex-col border-r border-[var(--line)] bg-[var(--paper)] lg:flex">
        <div className="border-b border-[var(--line)] px-5 py-5">
          <a href="/" aria-label="TraceLearn home" className="inline-block">
            <Wordmark />
          </a>
          <p className="ws-label mt-2">IB study workspace</p>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <NavList view={view} openGaps={openGaps} onSelect={select} />
        </div>
        <div className="border-t border-[var(--line)] px-5 py-4">
          <p className="text-[11px] leading-relaxed text-[var(--muted)]">
            No account. Progress and study packs stay in this browser only.
          </p>
          <a
            href="/"
            className="mt-2 inline-block text-xs font-semibold text-[var(--ink)] underline decoration-[var(--line-strong)] underline-offset-4 transition-colors hover:text-[var(--accent-ink)]"
          >
            Back to landing page
          </a>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--ivory)]/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <a href="/" aria-label="TraceLearn home">
          <Wordmark />
        </a>
        <div className="flex items-center gap-2">
          <span className="hidden truncate text-xs font-semibold text-[var(--muted)] sm:inline">{currentLabel}</span>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
            className="ws-btn ws-btn-secondary min-h-10 px-3 py-2 text-sm"
          >
            <Menu className="h-4 w-4" aria-hidden />
            Menu
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Workspace navigation">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-[var(--ink)]/45"
          />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-[320px] flex-col border-r border-[var(--line)] bg-[var(--paper)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
              <Wordmark />
              <button
                type="button"
                autoFocus
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="ws-btn ws-btn-secondary h-9 w-9 p-0"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              <NavList view={view} openGaps={openGaps} onSelect={select} />
            </div>
            <div className="border-t border-[var(--line)] px-5 py-4 text-[11px] leading-relaxed text-[var(--muted)]">
              Progress stays in this browser only.
            </div>
          </div>
        </div>
      )}

      {/* Main column */}
      <div className="flex min-h-screen flex-col lg:pl-[252px]">
        <main
          id="top"
          className="ws-app-enter mx-auto w-full max-w-[1180px] flex-1 px-4 pb-8 pt-5 sm:px-6 lg:px-10 lg:pt-9"
          style={{ "--dir": dir } as CSSProperties}
        >
          {children}
        </main>
        <footer className="no-print border-t border-[var(--line)] px-4 py-6 sm:px-6 lg:px-10">
          <div className="mx-auto flex max-w-[1180px] flex-col gap-1.5 text-xs leading-relaxed text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between">
            <p className="font-semibold text-[var(--ink)]">TraceLearn — a Ryze Hacks 2026 project</p>
            <p>Notes you paste are sent to AI models via OpenRouter. AI can make mistakes.</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
