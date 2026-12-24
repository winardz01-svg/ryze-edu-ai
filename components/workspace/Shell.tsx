"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  Activity,
  BookOpen,
  ChevronLeft,
  ChevronRight,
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

/** The five primary areas shown in the pill navigation bar. */
const PILL_NAV: NavItem[] = [
  WORKSPACE_NAV[0],
  WORKSPACE_NAV[1],
  WORKSPACE_NAV[2],
  WORKSPACE_NAV[3],
  RECORD_NAV[0],
];

const COLLAPSE_KEY = "tracelearn:sidebar-collapsed:v1";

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
  collapsed = false,
  onSelect,
}: {
  item: NavItem;
  active: boolean;
  badge?: number;
  collapsed?: boolean;
  onSelect: (id: WorkspaceViewId) => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      aria-current={active ? "page" : undefined}
      title={collapsed ? `${item.label} — ${item.hint}` : undefined}
      className={`group relative flex w-full items-center rounded-lg px-3 py-2.5 text-left transition-colors ${
        collapsed ? "justify-center" : "gap-3"
      } ${
        active
          ? "ws-nav-active bg-[var(--ink)] text-[var(--ivory)]"
          : "text-[var(--ink)] hover:bg-[var(--accent-wash)]"
      }`}
    >
      <Icon
        className={`h-[18px] w-[18px] shrink-0 ${
          active ? "text-[var(--accent-soft)]" : "text-[var(--muted)] group-hover:text-[var(--accent-ink)]"
        }`}
        aria-hidden
      />
      {!collapsed && (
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
      )}
      {!collapsed && badge && badge > 0 ? (
        <span
          aria-label={`${badge} open learning gaps`}
          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
            active ? "bg-[var(--accent)] text-[var(--ink)]" : "bg-[var(--bad-wash)] text-[var(--bad)]"
          }`}
        >
          {badge}
        </span>
      ) : null}
      {collapsed && badge && badge > 0 ? (
        <span
          aria-label={`${badge} open learning gaps`}
          className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[var(--bad)]"
        />
      ) : null}
    </button>
  );
}

function NavList({
  view,
  openGaps,
  collapsed = false,
  onSelect,
}: {
  view: WorkspaceViewId;
  openGaps: number;
  collapsed?: boolean;
  onSelect: (id: WorkspaceViewId) => void;
}) {
  return (
    <nav aria-label="Workspace" className="flex flex-col gap-1">
      {!collapsed && <p className="ws-label px-3 pb-1.5 pt-1">Workspace</p>}
      {WORKSPACE_NAV.map((item) => (
        <NavButton
          key={item.id}
          item={item}
          active={view === item.id}
          collapsed={collapsed}
          onSelect={onSelect}
        />
      ))}
      <div aria-hidden className={`my-3 h-px bg-[var(--line)] ${collapsed ? "mx-2" : "mx-3"}`} />
      {!collapsed && <p className="ws-label px-3 pb-1.5">Study record</p>}
      {RECORD_NAV.map((item) => (
        <NavButton
          key={item.id}
          item={item}
          active={view === item.id}
          collapsed={collapsed}
          badge={item.id === "progress" ? openGaps : undefined}
          onSelect={onSelect}
        />
      ))}
    </nav>
  );
}

function PillNav({
  view,
  openGaps,
  onSelect,
}: {
  view: WorkspaceViewId;
  openGaps: number;
  onSelect: (id: WorkspaceViewId) => void;
}) {
  return (
    <div className="no-print sticky top-[59px] z-20 -mx-4 mb-6 border-b border-[var(--line)] bg-[var(--ivory)]/92 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10">
      <nav
        aria-label="Primary workspace areas"
        className="no-scrollbar mx-auto flex max-w-[1180px] items-center gap-1 overflow-x-auto rounded-full border border-[var(--line)] bg-[var(--paper)] p-1 shadow-[0_10px_30px_-24px_rgba(22,21,17,0.55)]"
      >
        {PILL_NAV.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          const badge = item.id === "progress" ? openGaps : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? "page" : undefined}
              className={`relative flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:text-[13px] ${
                active ? "text-[var(--ivory)]" : "text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="workspace-pill-active"
                  className="absolute inset-0 rounded-full bg-[var(--ink)]"
                  transition={{ type: "spring", stiffness: 520, damping: 38, mass: 0.7 }}
                  style={{ zIndex: -1 }}
                />
              )}
              <Icon
                className={`relative h-3.5 w-3.5 shrink-0 ${active ? "text-[var(--accent-soft)]" : ""}`}
                aria-hidden
              />
              <span className="relative whitespace-nowrap">{item.label}</span>
              {badge > 0 && (
                <span
                  aria-label={`${badge} open learning gaps`}
                  className={`relative ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    active ? "bg-[var(--accent)] text-[var(--ink)]" : "bg-[var(--bad-wash)] text-[var(--bad)]"
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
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
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarReady, setSidebarReady] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        if (window.localStorage.getItem(COLLAPSE_KEY) === "1") setCollapsed(true);
      } catch {
        // Storage can be blocked. The default expanded sidebar still works.
      }
      setSidebarReady(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!sidebarReady) return;
    try {
      window.localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      // Ignore storage failures.
    }
  }, [collapsed, sidebarReady]);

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
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen">
        {/* Desktop sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-[var(--line)] bg-[var(--paper)] transition-[width] duration-300 ease-out lg:flex ${
            collapsed ? "w-[76px]" : "w-[252px]"
          }`}
        >
          <div className={`border-b border-[var(--line)] ${collapsed ? "px-3 py-4" : "px-5 py-5"}`}>
            <div className="flex items-center justify-between gap-2">
              {collapsed ? (
                <Link href="/" aria-label="TraceLearn home" className="mx-auto">
                  <span className="serif text-2xl leading-none text-[var(--ink)]">
                    T<span className="text-[var(--accent)]">.</span>
                  </span>
                </Link>
              ) : (
                <Link href="/" aria-label="TraceLearn home" className="inline-block">
                  <Wordmark />
                </Link>
              )}
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  aria-label="Collapse sidebar"
                  title="Collapse sidebar"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
            {!collapsed && <p className="ws-label mt-2">IB study workspace</p>}
            {collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="mt-3 flex h-8 w-full items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
          <div className={`flex-1 overflow-y-auto py-4 ${collapsed ? "px-2.5" : "px-3"}`}>
            <NavList view={view} openGaps={openGaps} collapsed={collapsed} onSelect={select} />
          </div>
          <div className={`border-t border-[var(--line)] ${collapsed ? "px-3 py-4" : "px-5 py-4"}`}>
            {collapsed ? (
              <Link
                href="/"
                title="Back to landing page"
                aria-label="Back to landing page"
                className="flex h-8 w-full items-center justify-center rounded-lg text-xs font-semibold text-[var(--muted)] transition-colors hover:bg-[var(--accent-wash)] hover:text-[var(--ink)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden />
              </Link>
            ) : (
              <>
                <p className="text-[11px] leading-relaxed text-[var(--muted)]">
                  No account. Progress and study packs stay in this browser only.
                </p>
                <Link
                  href="/"
                  className="mt-2 inline-block text-xs font-semibold text-[var(--ink)] underline decoration-[var(--line-strong)] underline-offset-4 transition-colors hover:text-[var(--accent-ink)]"
                >
                  Back to landing page
                </Link>
              </>
            )}
          </div>
        </aside>

        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--ivory)]/95 px-4 py-3 backdrop-blur-sm lg:hidden">
          <Link href="/" aria-label="TraceLearn home">
            <Wordmark />
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden truncate text-xs font-semibold text-[var(--muted)] sm:inline">
              {currentLabel}
            </span>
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
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              className="fixed inset-0 z-50 lg:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Workspace navigation"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMenuOpen(false)}
                className="absolute inset-0 bg-[var(--ink)]/45"
              />
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 460, damping: 42 }}
                className="absolute inset-y-0 left-0 flex w-[86%] max-w-[320px] flex-col border-r border-[var(--line)] bg-[var(--paper)] shadow-2xl"
              >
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
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main column */}
        <div
          className={`flex min-h-screen flex-col transition-[padding] duration-300 ease-out ${
            collapsed ? "lg:pl-[76px]" : "lg:pl-[252px]"
          }`}
        >
          <main
            id="top"
            className="ws-app-enter mx-auto w-full max-w-[1180px] flex-1 px-4 pb-8 pt-0 sm:px-6 lg:px-10"
            style={{ "--dir": dir } as CSSProperties}
          >
            <PillNav view={view} openGaps={openGaps} onSelect={select} />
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
    </MotionConfig>
  );
}
