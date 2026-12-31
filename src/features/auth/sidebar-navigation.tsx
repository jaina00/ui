"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Home,
  LogOut,
  ReceiptText,
  Settings2,
  X,
} from "lucide-react";
import type { AuthenticatedUser } from "./api";
import {
  accountInitials,
  activeNavigationGroup,
  homeNavigation,
  navigationGroups,
  transactionsNavigation,
  userDisplayName,
} from "./navigation";

const itemClass =
  "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";
const activeClass = "bg-app-selected text-app-accent font-medium";
const idleClass = "text-app-foreground hover:bg-app-subtle";

export function SidebarNavigation({
  user,
  open,
  onClose,
  onSignOut,
  signingOut,
  restrictedPropertyAccess = false,
}: {
  user: AuthenticatedUser | undefined;
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
  signingOut: boolean;
  restrictedPropertyAccess?: boolean;
}) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState<string | null>(() =>
    activeNavigationGroup(pathname),
  );
  const [accountOpen, setAccountOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [open, onClose]);
  useEffect(() => {
    if (!accountOpen) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [accountOpen]);
  const displayName = user ? userDisplayName(user) : "Account";
  const initials = user
    ? accountInitials(`${user.first_name} ${user.last_name}`)
    : "A";
  const homeActive = pathname === homeNavigation.href;
  const transactionsActive = pathname.startsWith("/transactions");

  return (
    <>
      {open && (
        <button
          type="button"
          className="bg-app-foreground/30 fixed inset-0 z-40 lg:hidden"
          aria-label="Close navigation"
          onClick={onClose}
        />
      )}
      <aside
        id="app-sidebar"
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        className={`bg-app-sidebar border-app-border fixed inset-y-0 left-0 z-50 flex w-[236px] shrink-0 flex-col border-r transition-transform duration-200 lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0 ${open ? "visible translate-x-0" : "invisible -translate-x-full lg:visible"}`}
        aria-label="Application sidebar"
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Link
            href="/home"
            className="text-app-foreground text-base font-semibold tracking-tight"
            onClick={onClose}
          >
            RealBalance
          </Link>
          <button
            ref={closeButtonRef}
            type="button"
            className="text-app-secondary hover:text-app-foreground rounded-lg p-2 lg:hidden"
            aria-label="Close menu"
            onClick={onClose}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <nav
          aria-label="Main navigation"
          className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-4"
        >
          <Link
            href={homeNavigation.href}
            aria-current={homeActive ? "page" : undefined}
            className={`${itemClass} ${homeActive ? activeClass : idleClass}`}
            onClick={onClose}
          >
            <Home
              aria-hidden="true"
              className="size-[18px] shrink-0 stroke-[1.7]"
            />
            Home
          </Link>
          <Link
            href={transactionsNavigation.href}
            aria-current={transactionsActive ? "page" : undefined}
            className={`${itemClass} ${transactionsActive ? activeClass : idleClass}`}
            onClick={onClose}
          >
            <ReceiptText
              aria-hidden="true"
              className="size-[18px] shrink-0 stroke-[1.7]"
            />
            Transactions
          </Link>
          {navigationGroups.map((group) => {
            const selected = expanded === group.label;
            const active = activeNavigationGroup(pathname) === group.label;
            const Icon = group.icon;
            const panelId = `nav-${group.label.toLowerCase().replace(/\s+/g, "-")}`;
            return (
              <div key={group.label}>
                <button
                  type="button"
                  className={`${itemClass} ${active ? activeClass : idleClass}`}
                  aria-expanded={selected}
                  aria-controls={panelId}
                  onClick={() => setExpanded(selected ? null : group.label)}
                >
                  <Icon
                    aria-hidden="true"
                    className="size-[18px] shrink-0 stroke-[1.7]"
                  />
                  <span className="min-w-0 flex-1">{group.label}</span>
                  {selected ? (
                    <ChevronDown
                      aria-hidden="true"
                      className="text-app-secondary size-4"
                    />
                  ) : (
                    <ChevronRight
                      aria-hidden="true"
                      className="text-app-secondary size-4"
                    />
                  )}
                </button>
                <div
                  id={panelId}
                  hidden={!selected}
                  className="border-app-border ml-[21px] space-y-0.5 border-l pt-1 pb-2 pl-3"
                >
                  {group.items
                    .filter(
                      (item) =>
                        !(
                          restrictedPropertyAccess &&
                          group.label === "Properties" &&
                          (item.label === "Ownership" ||
                            item.label === "Mortgages")
                        ),
                    )
                    .map((item) =>
                      item.href ? (
                        <Link
                          key={item.label}
                          href={item.href}
                          aria-current={
                            pathname === item.href ? "page" : undefined
                          }
                          className={`${itemClass} min-h-10 px-3 ${pathname === item.href || (item.href === "/properties/ownership" && (pathname.startsWith("/properties/ownership/") || pathname.startsWith("/properties/owners"))) || (item.href === "/properties/mortgages" && pathname.startsWith("/properties/mortgages/")) ? activeClass : idleClass}`}
                          onClick={onClose}
                        >
                          {item.label}
                        </Link>
                      ) : (
                        <button
                          key={item.label}
                          type="button"
                          disabled
                          className={`${itemClass} text-app-secondary min-h-10 cursor-default px-3 disabled:opacity-80`}
                        >
                          {item.label}
                        </button>
                      ),
                    )}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="border-app-border shrink-0 border-t px-3 py-3">
          <Link
            href="/settings/members"
            aria-current={pathname === "/settings/members" ? "page" : undefined}
            onClick={onClose}
            className={`${itemClass} ${pathname === "/settings/members" ? activeClass : idleClass}`}
          >
            <Settings2
              aria-hidden="true"
              className="size-[18px] stroke-[1.7]"
            />
            Settings
          </Link>
          <button
            type="button"
            disabled
            className={`${itemClass} text-app-secondary cursor-default disabled:opacity-80`}
          >
            <CircleHelp
              aria-hidden="true"
              className="size-[18px] stroke-[1.7]"
            />
            Help &amp; Support
          </button>
          {user && (
            <div className="border-app-border relative mt-2 border-t pt-3">
              {accountOpen && (
                <div
                  role="menu"
                  className="bg-card border-app-border absolute right-0 bottom-full left-0 mb-2 rounded-xl border p-2 shadow-sm"
                >
                  <p className="text-app-secondary truncate px-2 py-1 text-xs">
                    {user.email}
                  </p>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={signingOut}
                    onClick={onSignOut}
                    className="text-app-foreground hover:bg-app-subtle flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-left text-sm"
                  >
                    <LogOut aria-hidden="true" className="size-4" />
                    {signingOut ? "Signing out…" : "Sign out"}
                  </button>
                </div>
              )}
              <button
                type="button"
                aria-label={`Account menu for ${displayName}`}
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((value) => !value)}
                className="hover:bg-app-subtle focus-visible:outline-app-accent flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left focus-visible:outline-2"
              >
                <span className="bg-app-selected text-app-accent flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-medium">
                  {initials}
                </span>
                <span className="text-app-foreground min-w-0 flex-1 truncate text-sm font-medium">
                  {displayName}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="text-app-secondary size-4"
                />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
