"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { useEnabledToolIds } from "@/lib/enabledTools";
import { getToolsByCategory } from "@/lib/tools";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { ToolSearch } from "@/components/tools/ToolSearch";

const ALL_CONVERT_TOOLS = getToolsByCategory("convert");

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/tools", label: "All Tools" },
  { href: "/compress-pdf", label: "Compress PDF" },
] as const;

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label={`${siteConfig.name} home`}
      className={cn("inline-flex items-center gap-2.5 rounded-lg", className)}
    >
      <Image
        src={siteConfig.logo.mark}
        alt=""
        width={40}
        height={40}
        className="size-9 object-contain sm:size-10"
        priority
      />
      <span className="font-display text-xl font-extrabold tracking-tight text-navy uppercase">
        PAGE<span className="ml-1 font-bold text-blue">XO</span>
      </span>
    </Link>
  );
}

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function Header() {
  const pathname = usePathname();
  // Panels remember the pathname they were opened on, so they close automatically on navigation.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [searchPath, setSearchPath] = useState<string | null>(null);
  const [convertPath, setConvertPath] = useState<string | null>(null);
  const [mobileConvertOpen, setMobileConvertOpen] = useState(false);

  const menuOpen = menuPath === pathname;
  const searchOpen = searchPath === pathname;
  const convertOpen = convertPath === pathname;
  const isAdmin = pathname.startsWith("/admin");

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const convertRef = useRef<HTMLDivElement>(null);
  const mobilePanelRef = useRef<HTMLDivElement>(null);

  const enabledToolIds = useEnabledToolIds();
  const CONVERT_TOOLS = ALL_CONVERT_TOOLS.filter((t) => enabledToolIds.has(t.id));
  const convertActive = CONVERT_TOOLS.some((t) => isActive(pathname, t.href));

  // Close popovers on outside click / Escape.
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (convertRef.current && !convertRef.current.contains(event.target as Node)) setConvertPath(null);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (convertOpen) convertRef.current?.querySelector("button")?.focus();
      else if (menuOpen) menuButtonRef.current?.focus();
      else if (searchOpen) searchButtonRef.current?.focus();
      setConvertPath(null);
      setMenuPath(null);
      setSearchPath(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [convertOpen, menuOpen, searchOpen]);

  // Lock page scroll behind the mobile menu.
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  // Keep Tab focus inside the open mobile menu (header bar stays reachable via the toggle button).
  function onMobileKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const focusable = mobilePanelRef.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input");
    const toggle = menuButtonRef.current;
    const items = [...(focusable ?? [])];
    if (toggle) items.unshift(toggle);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const linkClass = (active: boolean) =>
    cn(
      "rounded-lg px-3 py-2 text-sm font-semibold transition-colors duration-200",
      active ? "bg-blue-soft text-blue-dark" : "text-navy-soft hover:bg-surface-strong hover:text-navy",
    );

  // Admin has its own full-screen shell — skip the public chrome.
  if (isAdmin) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/90 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className={linkClass(isActive(pathname, link.href))}
            >
              {link.label}
            </Link>
          ))}

          <div ref={convertRef} className="relative">
            <button
              type="button"
              aria-expanded={convertOpen}
              aria-haspopup="true"
              aria-controls="convert-menu"
              onClick={() => setConvertPath(convertOpen ? null : pathname)}
              className={cn(linkClass(convertActive || convertOpen), "inline-flex items-center gap-1")}
            >
              Convert PDF
              <ChevronDown
                className={cn("size-4 transition-transform duration-200", convertOpen && "rotate-180")}
                aria-hidden="true"
              />
            </button>
            {convertOpen && (
              <ul
                id="convert-menu"
                className="absolute top-full left-0 z-50 mt-2 w-72 rounded-xl border border-border bg-white p-1.5 shadow-lift animate-slide-down"
              >
                {CONVERT_TOOLS.map((tool) => (
                  <li key={tool.id}>
                    <Link
                      href={tool.href}
                      onClick={() => setConvertPath(null)}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-blue-soft"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-soft text-blue">
                        <ToolIcon name={tool.icon} className="size-4" />
                      </span>
                      <span className="text-sm font-semibold text-navy">{tool.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            href="/about"
            aria-current={pathname === "/about" ? "page" : undefined}
            className={linkClass(isActive(pathname, "/about"))}
          >
            About
          </Link>
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            ref={searchButtonRef}
            type="button"
            aria-expanded={searchOpen}
            aria-controls="header-search-panel"
            onClick={() => {
              setSearchPath(searchOpen ? null : pathname);
              setMenuPath(null);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-strong bg-white px-3 text-sm font-semibold text-navy-soft transition-colors hover:border-blue hover:text-blue-dark"
          >
            <Search className="size-4.5" aria-hidden="true" />
            <span className="hidden sm:inline">Search tools</span>
            <span className="sr-only sm:hidden">Search tools</span>
          </button>

          <button
            ref={menuButtonRef}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => {
              setMenuPath(menuOpen ? null : pathname);
              setSearchPath(null);
            }}
            className="inline-flex size-10 items-center justify-center rounded-xl text-navy transition-colors hover:bg-surface-strong lg:hidden"
          >
            {menuOpen ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {searchOpen && (
        <div id="header-search-panel" className="border-t border-border bg-white animate-slide-down">
          <div className="container-page py-4">
            <div className="mx-auto max-w-2xl">
              <ToolSearch autoFocus onNavigate={() => setSearchPath(null)} placeholder="Search PDF tools, e.g. merge, compress, Word" />
            </div>
          </div>
        </div>
      )}

      {menuOpen && (
        <div
          id="mobile-menu"
          ref={mobilePanelRef}
          onKeyDown={onMobileKeyDown}
          className="fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto border-t border-border bg-white lg:hidden animate-fade-in"
        >
          <nav aria-label="Mobile navigation" className="container-page space-y-1 py-4">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuPath(null)}
                aria-current={pathname === link.href ? "page" : undefined}
                className={cn(linkClass(isActive(pathname, link.href)), "block py-3 text-base")}
              >
                {link.label}
              </Link>
            ))}

            <div>
              <button
                type="button"
                aria-expanded={mobileConvertOpen}
                aria-controls="mobile-convert-list"
                onClick={() => setMobileConvertOpen((v) => !v)}
                className={cn(linkClass(convertActive), "flex w-full items-center justify-between py-3 text-base")}
              >
                Convert PDF
                <ChevronDown
                  className={cn("size-5 transition-transform duration-200", mobileConvertOpen && "rotate-180")}
                  aria-hidden="true"
                />
              </button>
              {mobileConvertOpen && (
                <ul id="mobile-convert-list" className="mt-1 ml-3 space-y-0.5 border-l-2 border-border pl-3">
                  {CONVERT_TOOLS.map((tool) => (
                    <li key={tool.id}>
                      <Link
                        href={tool.href}
                        onClick={() => setMenuPath(null)}
                        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-navy-soft hover:bg-surface-strong hover:text-navy"
                      >
                        <ToolIcon name={tool.icon} className="size-4 text-blue" />
                        {tool.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <Link
              href="/about"
              onClick={() => setMenuPath(null)}
              aria-current={pathname === "/about" ? "page" : undefined}
              className={cn(linkClass(isActive(pathname, "/about")), "block py-3 text-base")}
            >
              About
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
