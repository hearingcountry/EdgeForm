import * as React from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowDown01Icon,
  Cancel01Icon,
  DashboardSquare01Icon,
  Globe02Icon,
  Logout01Icon,
  Menu01Icon,
  MoreHorizontalIcon,
  Search01Icon,
  SidebarLeft01Icon,
  UserRemove01Icon,
} from "@hugeicons/core-free-icons";
import type { FormSummary, User } from "@/shared/types";
import { cn } from "@/client/lib/utils";
import { useLogout } from "@/client/features/auth/hooks/useAuth";
import { DeleteAccountDialog } from "@/client/features/auth/components/delete-account-dialog";
import { BrandLogo } from "./brand-logo";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

interface AppShellProps {
  user: User;
  title: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  hidePageHeader?: boolean;
  forms?: FormSummary[];
  onCreateForm?: () => void;
  onFocusSearch?: () => void;
  children: React.ReactNode;
}

const FORM_BADGE_TONES = [
  "bg-[#7c3aed] text-white",
  "bg-[#0369a1] text-white",
  "bg-[#047857] text-white",
  "bg-[#c2410c] text-white",
  "bg-[#e11d74] text-white",
] as const;

function getFormBadgeTone(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return FORM_BADGE_TONES[hash % FORM_BADGE_TONES.length]!;
}

/**
 * AppShell — luminous collapsible Studio Sidebar (264px <-> 64px icon rail)
 * combining soft-tray depth, tactile glossy electric-blue active pills, quick search,
 * direct form switching, and crisp bottom workspace dock.
 */
export function AppShell({
  user,
  title,
  subtitle,
  headerActions,
  hidePageHeader = false,
  forms = [],
  onCreateForm,
  onFocusSearch,
  children,
}: AppShellProps) {
  const location = useLocation();
  const logout = useLogout();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = React.useState(false);
  const [workspaceOpen, setWorkspaceOpen] = React.useState(true);
  const [formsOpen, setFormsOpen] = React.useState(true);
  const [collapsed, setCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem("edgeform-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("edgeform-sidebar-collapsed", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  React.useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const isDashboard = location.pathname === "/dashboard";
  const initials = (user.name || user.email).slice(0, 2).toUpperCase();
  const visibleForms = forms.slice(0, 6);
  const liveCount = forms.filter((f) => f.status === "published").length;

  const isMac =
    typeof navigator !== "undefined" &&
    /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent);
  const shortcutLabel = isMac ? "⌘K" : "Ctrl K";

  const renderAccountMenu = () => (
    <DropdownMenuContent align="end" side="top" className="w-56">
      <DropdownMenuGroup>
        <DropdownMenuLabel className="font-normal">
          <div className="truncate text-sm font-medium text-foreground">
            {user.name}
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {user.email}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => logout.mutate()}
        >
          <HugeiconsIcon icon={Logout01Icon} className="size-4" />
          <span>Sign out</span>
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={() => setDeleteAccountOpen(true)}>
          <HugeiconsIcon icon={UserRemove01Icon} className="size-4" />
          <span>Hapus akun</span>
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </DropdownMenuContent>
  );

  // Sleek 64px Collapsed Icon Rail
  const renderCollapsedRail = () => (
    <div className="flex h-full flex-col items-center py-3">
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              to="/dashboard"
              aria-label="EdgeForm"
              className="flex size-10 items-center justify-center rounded-xl transition-transform hover-fine:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          }
        >
          <BrandLogo compact />
        </TooltipTrigger>
        <TooltipContent side="right">EdgeForm Studio</TooltipContent>
      </Tooltip>

      <div className="my-2.5 h-px w-6 bg-sidebar-border" aria-hidden="true" />

      <nav
        aria-label="Main navigation"
        className="flex flex-1 flex-col items-center gap-1.5 overflow-y-auto px-2"
      >
        <Tooltip>
          <TooltipTrigger
            render={
              <Link
                to="/dashboard"
                aria-current={isDashboard ? "page" : undefined}
                aria-label="My Forms"
                className={cn(
                  "vs-pressable flex size-10 items-center justify-center rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isDashboard
                    ? "studio-glossy-pill"
                    : "text-muted-foreground hover-fine:bg-sidebar-accent hover-fine:text-foreground"
                )}
              />
            }
          >
            <HugeiconsIcon icon={DashboardSquare01Icon} className="size-4" />
          </TooltipTrigger>
          <TooltipContent side="right">My Forms</TooltipContent>
        </Tooltip>

        {onCreateForm && (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={onCreateForm}
                  aria-label="New Form"
                  className="vs-pressable flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover-fine:bg-sidebar-accent hover-fine:text-foreground"
                />
              }
            >
              <HugeiconsIcon icon={Add01Icon} className="size-4" />
            </TooltipTrigger>
            <TooltipContent side="right">New Form</TooltipContent>
          </Tooltip>
        )}

        <Tooltip>
          <TooltipTrigger
            render={
              <Link
                to="/"
                aria-label="Public Landing"
                className="vs-pressable flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover-fine:bg-sidebar-accent hover-fine:text-foreground"
              />
            }
          >
            <HugeiconsIcon icon={Globe02Icon} className="size-4" />
          </TooltipTrigger>
          <TooltipContent side="right">Public Landing</TooltipContent>
        </Tooltip>
      </nav>

      <div className="mt-2 flex flex-col items-center gap-1.5 border-t border-sidebar-border pt-2.5">
        <ThemeToggle />

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="size-9 rounded-xl"
                onClick={toggleCollapsed}
                aria-label="Expand sidebar"
              />
            }
          >
            <HugeiconsIcon icon={SidebarLeft01Icon} className="size-4" />
          </TooltipTrigger>
          <TooltipContent side="right">Expand sidebar</TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                aria-label="Account menu"
                className="studio-glossy-pill vs-pressable flex size-9 items-center justify-center rounded-xl text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            }
          >
            {initials}
          </DropdownMenuTrigger>
          {renderAccountMenu()}
        </DropdownMenu>
      </div>
    </div>
  );

  // Expanded Tactile Studio Sidebar
  const renderExpandedSidebar = (onNavClick?: () => void) => (
    <div className="flex h-full flex-col">
      {/* 1. Compact Brand Header + Collapse/Close Control */}
      <div className="flex h-15 shrink-0 items-center justify-between gap-2 px-3.5">
        <Link
          to="/dashboard"
          onClick={onNavClick}
          className="flex min-w-0 items-center gap-2 rounded-xl py-1 pr-2 pl-0.5 transition-colors hover-fine:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BrandLogo />
        </Link>

        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          {!onNavClick ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-8 rounded-xl text-muted-foreground hover-fine:text-foreground"
              onClick={toggleCollapsed}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <HugeiconsIcon icon={SidebarLeft01Icon} className="size-4" />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-8 rounded-xl text-muted-foreground hover-fine:text-foreground"
              onClick={onNavClick}
              aria-label="Close navigation"
            >
              <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
            </Button>
          )}
        </div>
      </div>

      {/* 2. Tactile Recessed Quick Search Pill (BoardUI signature) */}
      <div className="px-3 pb-3.5">
        <button
          type="button"
          onClick={() => {
            onNavClick?.();
            onFocusSearch?.();
          }}
          className="vs-pressable flex h-9.5 w-full items-center justify-between gap-2 rounded-xl bg-[var(--studio-tray-deep)]/85 px-3 text-xs text-muted-foreground transition-colors duration-150 hover-fine:bg-[var(--studio-tray-deep)] hover-fine:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex items-center gap-2">
            <HugeiconsIcon
              icon={Search01Icon}
              className="size-3.5 shrink-0 text-muted-foreground"
            />
            <span className="font-medium">Quick search</span>
          </span>
          <span className="rounded-md bg-[var(--studio-island)] px-1.5 py-0.5 text-[10.5px] font-semibold text-muted-foreground shadow-xs">
            {shortcutLabel}
          </span>
        </button>
      </div>

      {/* 3. Scrollable Main Nav & Direct Forms Switcher */}
      <nav
        aria-label="Workspace navigation"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-0.5"
      >
        {/* Collapsible Workspace Group */}
        <div>
          <button
            type="button"
            onClick={() => setWorkspaceOpen((p) => !p)}
            aria-expanded={workspaceOpen}
            className="mb-1.5 flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover-fine:text-foreground"
          >
            <span>Workspace</span>
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              className={cn(
                "size-3.5 transition-transform duration-150",
                !workspaceOpen && "-rotate-90"
              )}
            />
          </button>

          {workspaceOpen && (
            <div className="space-y-1">
              <Link
                to="/dashboard"
                onClick={onNavClick}
                aria-current={isDashboard ? "page" : undefined}
                className={cn(
                  "vs-pressable group flex h-10 items-center justify-between gap-2 rounded-xl px-3 text-[13.5px] font-medium transition-colors duration-150",
                  isDashboard
                    ? "studio-glossy-pill"
                    : "text-sidebar-foreground hover-fine:bg-sidebar-accent/70 hover-fine:text-foreground"
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <HugeiconsIcon
                    icon={DashboardSquare01Icon}
                    className={cn(
                      "size-4 shrink-0",
                      isDashboard
                        ? "text-white"
                        : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  <span className="truncate">My Forms</span>
                </span>
                {forms.length > 0 && (
                  <span
                    className={cn(
                      "rounded-lg px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                      isDashboard
                        ? "bg-white/22 text-white"
                        : "bg-[var(--studio-tray-deep)] text-muted-foreground"
                    )}
                  >
                    {forms.length}
                  </span>
                )}
              </Link>

              {onCreateForm && (
                <button
                  type="button"
                  onClick={() => {
                    onNavClick?.();
                    onCreateForm();
                  }}
                  className="vs-pressable group flex h-9.5 w-full items-center gap-2.5 rounded-xl px-3 text-left text-[13.5px] font-medium text-sidebar-foreground transition-colors duration-150 hover-fine:bg-sidebar-accent/70 hover-fine:text-foreground"
                >
                  <HugeiconsIcon
                    icon={Add01Icon}
                    className="size-4 shrink-0 text-primary"
                  />
                  <span className="truncate">Create form</span>
                </button>
              )}

              <Link
                to="/"
                onClick={onNavClick}
                className="vs-pressable group flex h-9.5 items-center gap-2.5 rounded-xl px-3 text-[13.5px] font-medium text-sidebar-foreground transition-colors duration-150 hover-fine:bg-sidebar-accent/70 hover-fine:text-foreground"
              >
                <HugeiconsIcon
                  icon={Globe02Icon}
                  className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground"
                />
                <span className="truncate">Public landing</span>
              </Link>
            </div>
          )}
        </div>

        {/* Direct Forms Quick-Jump Switcher */}
        <div>
          <div className="mb-1.5 flex items-center justify-between px-2">
            <button
              type="button"
              onClick={() => setFormsOpen((p) => !p)}
              aria-expanded={formsOpen}
              className="flex items-center gap-1.5 rounded-lg py-1 text-xs font-medium text-muted-foreground transition-colors hover-fine:text-foreground"
            >
              <span>Your forms</span>
              <HugeiconsIcon
                icon={ArrowDown01Icon}
                className={cn(
                  "size-3.5 transition-transform duration-150",
                  !formsOpen && "-rotate-90"
                )}
              />
            </button>

            {onCreateForm && (
              <button
                type="button"
                onClick={() => {
                  onNavClick?.();
                  onCreateForm();
                }}
                title="Create new form"
                aria-label="Create new form"
                className="flex size-6 items-center justify-center rounded-lg text-muted-foreground transition-colors hover-fine:bg-sidebar-accent hover-fine:text-foreground"
              >
                <HugeiconsIcon icon={Add01Icon} className="size-3.5" />
              </button>
            )}
          </div>

          {formsOpen && (
            <div className="space-y-1">
              {visibleForms.length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    onNavClick?.();
                    onCreateForm?.();
                  }}
                  className="flex h-9.5 w-full items-center gap-2 rounded-xl border border-dashed border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover-fine:border-primary/40 hover-fine:text-foreground"
                >
                  <HugeiconsIcon icon={Add01Icon} className="size-3.5" />
                  <span>New form</span>
                </button>
              ) : (
                visibleForms.map((f) => {
                  const isActive = location.pathname.includes(f.id);
                  return (
                    <Link
                      key={f.id}
                      to="/builder/$formId"
                      params={{ formId: f.id }}
                      onClick={onNavClick}
                      className={cn(
                        "vs-pressable flex h-9.5 w-full items-center justify-between gap-2 rounded-xl px-2.5 text-left text-[13px] transition-colors duration-150",
                        isActive
                          ? "studio-island font-semibold text-foreground"
                          : "font-medium text-sidebar-foreground hover-fine:bg-sidebar-accent/70 hover-fine:text-foreground"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold shadow-xs",
                            getFormBadgeTone(f.id)
                          )}
                        >
                          {(f.title || "F").slice(0, 1).toUpperCase()}
                        </span>
                        <span className="truncate">{f.title}</span>
                      </span>
                      {f.status === "published" && (
                        <span className="studio-pill-lime shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold">
                          Live
                        </span>
                      )}
                    </Link>
                  );
                })
              )}
            </div>
          )}
        </div>
      </nav>

      {/* 4. Bottom Dock: Tactile Edge Status Island + User Profile Card */}
      <div className="mt-auto space-y-2.5 px-3 pt-2 pb-3.5">
        <div className="studio-island flex items-center justify-between gap-2 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <svg
              viewBox="0 0 24 24"
              className="size-6 shrink-0 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                className="text-muted"
              />
              <circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                stroke="#84cc16"
                strokeWidth="3"
                strokeDasharray="56.55"
                strokeDashoffset={liveCount > 0 ? "8" : "24"}
                strokeLinecap="round"
              />
            </svg>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[12.5px] font-semibold text-foreground">
                Cloudflare Edge
              </div>
              <div className="truncate text-[11.5px] text-muted-foreground">
                {liveCount} live {liveCount === 1 ? "form" : "forms"} active
              </div>
            </div>
          </div>
          <Link
            to="/"
            onClick={onNavClick}
            className="shrink-0 rounded-lg bg-[var(--studio-tray)] px-2 py-1 text-[11.5px] font-medium text-primary transition-colors hover-fine:bg-primary/10"
          >
            Home
          </Link>
        </div>

        {/* Recessed User Profile Card */}
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--studio-tray-deep)]/75 p-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="studio-glossy-pill flex size-8.5 shrink-0 items-center justify-center rounded-xl text-xs font-semibold">
              {initials}
            </div>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[13px] font-semibold text-foreground">
                {user.name}
              </div>
              <div className="truncate text-[11.5px] text-muted-foreground">
                {user.email}
              </div>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="size-8 shrink-0 rounded-xl text-muted-foreground hover-fine:bg-[var(--studio-island)] hover-fine:text-foreground"
                  aria-label="Account menu"
                />
              }
            >
              <HugeiconsIcon icon={MoreHorizontalIcon} className="size-4" />
            </DropdownMenuTrigger>
            {renderAccountMenu()}
          </DropdownMenu>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Desktop Flush Collapsible Left Sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-[var(--ease-out)] lg:block",
          collapsed ? "w-[64px]" : "w-[264px]"
        )}
      >
        {collapsed ? renderCollapsedRail() : renderExpandedSidebar()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[280px] border-r border-sidebar-border bg-sidebar shadow-xl">
            {renderExpandedSidebar(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Whisper-soft luminous daylight header wash */}
        <div
          aria-hidden="true"
          className="studio-daylight-wash pointer-events-none absolute inset-x-0 top-0 h-56"
        />

        {/* Compact Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md lg:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <HugeiconsIcon icon={Menu01Icon} className="size-4" />
            </Button>
            <span className="truncate text-sm font-semibold text-foreground">
              {title}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerActions}
            <ThemeToggle />
          </div>
        </header>

        <main
          id="main-content"
          className="relative mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8"
        >
          {/* Standard Borderless Page Header for secondary routes (like Responses) */}
          {!hidePageHeader && (
            <div className="mb-6 hidden items-end justify-between gap-4 lg:flex">
              <div className="min-w-0 space-y-1">
                <h1 className="truncate text-[26px] font-medium tracking-[-0.025em] text-foreground">
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {subtitle}
                  </p>
                )}
              </div>
              {headerActions && (
                <div className="flex shrink-0 items-center gap-2">
                  {headerActions}
                </div>
              )}
            </div>
          )}

          {children}
        </main>
      </div>
      <DeleteAccountDialog user={user} open={deleteAccountOpen} onOpenChange={setDeleteAccountOpen} />
    </div>
  );
}
