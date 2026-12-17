import * as React from "react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  Cancel01Icon,
  Menu01Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "@/client/lib/utils";
import { BrandLogo } from "@/client/components/brand-logo";
import { ThemeToggle } from "@/client/components/theme-toggle";
import { SPRING_SNAPPY } from "@/client/components/motion/micro-primitives";

const PRODUCT_ITEMS = [
  {
    id: "builder",
    title: "Live studio builder",
    desc: "Edit titles, reorder questions, and preview desktop or mobile side by side.",
    href: "#playground",
  },
  {
    id: "fields",
    title: "Eight question types",
    desc: "Short text, paragraphs, choices, checkboxes, dropdowns, ratings, dates, and numbers.",
    href: "#playground",
  },
  {
    id: "analytics",
    title: "Funnels & response charts",
    desc: "Completion funnels, daily response heatmaps, and option breakdowns built in.",
    href: "#analytics",
  },
  {
    id: "guard",
    title: "One entry per Google account",
    desc: "Server-verified identity and database uniqueness keep polls and RSVPs fair.",
    href: "#fairness",
  },
  {
    id: "templates",
    title: "Starter blueprints",
    desc: "Launch with Event registration, Product feedback, or a clean blank canvas.",
    href: "#templates",
  },
  {
    id: "exports",
    title: "Clean CSV & JSON exports",
    desc: "Download spreadsheet-safe files formatted cleanly for Excel and Google Sheets.",
    href: "#self-host",
  },
] as const;

interface LandingNavbarProps {
  isAdmin: boolean;
  onSignIn: () => void;
}

export function LandingNavbar({ isAdmin, onSignIn }: LandingNavbarProps) {
  const [scrolled, setScrolled] = React.useState(false);
  const [openMenu, setOpenMenu] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const navRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(false);
        setMobileMenuOpen(false);
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, []);

  return (
    <header
      ref={navRef}
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,box-shadow] duration-200",
        scrolled || mobileMenuOpen
          ? "border-b border-[var(--ef-border)] bg-white/92 backdrop-blur-xl shadow-[0_1px_14px_-6px_rgba(15,23,42,0.1)] dark:bg-[#0b0d12]/90"
          : "border-b border-transparent bg-transparent"
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1220px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-7">
          <Link
            to="/"
            onClick={() => setOpenMenu(false)}
            className="focus-visible:outline-none"
          >
            <BrandLogo />
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((prev) => !prev)}
                aria-expanded={openMenu}
                aria-haspopup="true"
                className={cn(
                  "inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ef-accent)]",
                  openMenu
                    ? "bg-[var(--ef-tray)] text-[var(--ef-ink)]"
                    : "text-[var(--ef-muted)] hover-fine:bg-[var(--ef-tray)] hover-fine:text-[var(--ef-ink)]"
                )}
              >
                <span>Product</span>
                <motion.span
                  animate={{ rotate: openMenu ? 180 : 0 }}
                  transition={SPRING_SNAPPY}
                  className="inline-flex shrink-0"
                >
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    className="size-3.5 opacity-80"
                  />
                </motion.span>
              </button>

              <AnimatePresence>
                {openMenu && (
                  <motion.div
                    key="product-menu"
                    role="region"
                    aria-label="EdgeForm capabilities"
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98 }}
                    transition={SPRING_SNAPPY}
                    style={{ transformOrigin: "top left" }}
                    className="ef-specimen-frame absolute top-full left-0 mt-3 w-[640px] max-w-[calc(100vw-2rem)] p-3"
                  >
                    <div className="ef-soft-tray grid grid-cols-2 gap-2 p-2">
                      {PRODUCT_ITEMS.map((item) => (
                        <a
                          key={item.id}
                          href={item.href}
                          onClick={() => setOpenMenu(false)}
                          className="rounded-2xl bg-[var(--ef-island)]/85 p-3.5 transition-colors hover-fine:bg-[var(--ef-island)] hover-fine:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ef-accent)]"
                        >
                          <span className="block text-[13.5px] font-semibold text-[var(--ef-ink)]">
                            {item.title}
                          </span>
                          <span className="mt-1 block text-[12px] leading-relaxed text-[var(--ef-muted)]">
                            {item.desc}
                          </span>
                        </a>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {[
              { href: "#playground", label: "Live studio" },
              { href: "#analytics", label: "Analytics" },
              { href: "#fairness", label: "Google 1:1" },
              { href: "#templates", label: "Templates" },
              { href: "#self-host", label: "Self-host" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setOpenMenu(false)}
                className="inline-flex h-9 items-center rounded-full px-3.5 text-[14px] font-medium text-[var(--ef-muted)] transition-colors hover-fine:bg-[var(--ef-tray)] hover-fine:text-[var(--ef-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ef-accent)]"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />

          {isAdmin ? (
            <Link
              to="/dashboard"
              className="ef-glossy-btn hidden h-9 rounded-xl px-4 text-[13px] sm:inline-flex"
            >
              Open dashboard
            </Link>
          ) : (
            <>
              <button
                type="button"
                onClick={onSignIn}
                className="hidden h-9 items-center rounded-xl px-3.5 text-[13.5px] font-medium text-[var(--ef-muted)] transition-colors hover-fine:bg-[var(--ef-tray)] hover-fine:text-[var(--ef-ink)] sm:inline-flex"
              >
                Sign in
              </button>

              <button
                type="button"
                onClick={onSignIn}
                className="ef-glossy-btn hidden h-9 rounded-xl px-4 text-[13px] sm:inline-flex"
              >
                Start building
              </button>
            </>
          )}

          <button
            type="button"
            className="ef-surface-btn inline-flex size-9 items-center justify-center rounded-xl lg:hidden"
            onClick={() => {
              setOpenMenu(false);
              setMobileMenuOpen((prev) => !prev);
            }}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            <HugeiconsIcon
              icon={mobileMenuOpen ? Cancel01Icon : Menu01Icon}
              className="size-4"
            />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-drawer"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={SPRING_SNAPPY}
            className="border-t border-[var(--ef-border)] bg-[var(--ef-canvas)] px-4 py-4 shadow-xl lg:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {[
                { href: "#playground", label: "Live studio" },
                { href: "#analytics", label: "Analytics" },
                { href: "#fairness", label: "Google 1:1" },
                { href: "#templates", label: "Templates" },
                { href: "#self-host", label: "Self-host" },
                { href: "#faq", label: "Questions" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2 text-[14px] font-medium text-[var(--ef-ink)] transition-colors hover-fine:bg-[var(--ef-tray)]"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="mt-4 border-t border-[var(--ef-border)] pt-4">
              {isAdmin ? (
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="ef-glossy-btn flex h-10 w-full rounded-xl text-[14px]"
                >
                  Open dashboard
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignIn();
                  }}
                  className="ef-glossy-btn flex h-10 w-full rounded-xl text-[14px]"
                >
                  Start building
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
