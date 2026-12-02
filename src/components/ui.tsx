"use client";

import Link from "next/link";
import clsx from "clsx";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, PlusIcon, RefreshIcon, SearchIcon } from "./icons";

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={clsx("rounded-xl border border-line-soft bg-white shadow-card", className)}>{children}</div>;
}

export function HelpIcon({ text }: { text: string }) {
  return (
    <span
      title={text}
      className="ml-1.5 inline-grid h-4 w-4 cursor-help place-items-center rounded-full border border-subtle text-[10px] font-bold leading-none text-muted align-middle"
    >
      ?
    </span>
  );
}

type Variant = "brand" | "brandOutline" | "outline" | "ghost" | "danger";
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant };

const VARIANTS: Record<Variant, string> = {
  brand: "bg-brand-green font-bold text-white hover:bg-brand-green-dark",
  brandOutline: "border border-brand-green bg-white font-semibold text-brand-green hover:bg-brand-wash",
  outline: "border border-zinc-200 bg-white text-ink hover:bg-zinc-50",
  ghost: "text-ink-soft hover:bg-slate-100 hover:text-ink",
  danger: "bg-danger font-semibold text-white hover:bg-red-700",
};

export function Button({ variant = "brand", className, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      {...rest}
      className={clsx(
        "inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
        VARIANTS[variant],
        className,
      )}
    />
  );
}

export function Toggle({
  checked,
  onChange,
  disabled,
  onLabel = "On",
  offLabel = "Off",
}: {
  checked: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  onLabel?: string;
  offLabel?: string;
}) {
  return (
    <span className="inline-flex items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={clsx(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-brand-green" : "bg-zinc-300",
        )}
      >
        <span
          className={clsx(
            "inline-block h-[18px] w-[18px] rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-[23px]" : "translate-x-[3px]",
          )}
        />
      </button>
      <span className={clsx("text-sm", checked ? "font-medium text-ink" : "text-muted")}>{checked ? onLabel : offLabel}</span>
    </span>
  );
}

export function Checkbox({
  label,
  help,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  help?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className={clsx("flex items-center gap-2.5 text-sm", disabled ? "cursor-not-allowed text-subtle" : "cursor-pointer text-ink")}>
      <input
        type="checkbox"
        className="h-4 w-4 rounded accent-brand-green"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
      {help && <HelpIcon text={help} />}
    </label>
  );
}

export function FormRow({
  label,
  help,
  required,
  children,
  alignTop,
}: {
  label: string;
  help?: string;
  required?: boolean;
  children: React.ReactNode;
  alignTop?: boolean;
}) {
  return (
    <div className={clsx("grid grid-cols-1 gap-1.5 md:grid-cols-[220px_1fr] md:gap-6", alignTop ? "items-start" : "items-center")}>
      <div className={clsx("text-sm font-bold text-zinc-700", alignTop && "md:pt-2.5")}>
        {label}
        {required && <span className="ml-0.5 text-danger">*</span>}
        {help && <HelpIcon text={help} />}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function MultiInput({ values, onChange, addLabel }: { values: string[]; onChange: (v: string[]) => void; addLabel: string }) {
  const list = values.length ? values : [""];
  return (
    <div className="space-y-2">
      {list.map((v, i) => (
        <div key={i} className="flex items-center gap-2">
          <input className="kc-input" value={v} onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))} />
          <button
            type="button"
            aria-label="Remove"
            onClick={() => onChange(list.length === 1 ? [""] : list.filter((_, j) => j !== i))}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 text-muted transition-colors hover:border-danger-border hover:bg-danger-wash hover:text-danger"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
              <path d="M5 12h14" />
            </svg>
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...list, ""])}
        className="inline-flex items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-semibold text-brand-green hover:text-brand-green-dark"
      >
        <PlusIcon className="h-3.5 w-3.5" />
        {addLabel}
      </button>
    </div>
  );
}

export type MenuItem = { label: string; onClick: () => void; danger?: boolean; separatorBefore?: boolean };

type MenuPos = { top: number; left?: number; right?: number };

/**
 * Dropdown menu. The list is rendered in a portal with fixed positioning so a table's overflow wrapper cannot clip
 * it (e.g. the kebab menu on the last row), and it opens upwards when there is no room below the trigger.
 */
export function Menu({
  trigger,
  items,
  align = "right",
}: {
  trigger: (open: boolean) => React.ReactNode;
  items: MenuItem[];
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<MenuPos | null>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = () => {
    setOpen(false);
    setPos(null);
  };

  // Place the list once it is mounted (and measurable), before the browser paints.
  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    const h = menuRef.current.offsetHeight;
    const gap = 6;
    const up = window.innerHeight - r.bottom < h + gap * 2 && r.top > h + gap * 2;
    setPos({
      top: up ? r.top - h - gap : r.bottom + gap,
      ...(align === "right" ? { right: window.innerWidth - r.right } : { left: r.left }),
    });
  }, [open, align]);

  // Close on a click outside the trigger and the list, on Escape, and when the page scrolls or resizes.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !menuRef.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <div ref={triggerRef} className="relative inline-block">
      <div onClick={() => (open ? close() : setOpen(true))}>{trigger(open)}</div>
      {open &&
        createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={{ position: "fixed", top: pos?.top ?? 0, left: pos?.left, right: pos?.right, visibility: pos ? "visible" : "hidden" }}
          className="z-[110] min-w-44 animate-dropdown-in overflow-hidden rounded-xl border border-line bg-white py-1.5 text-left shadow-lg"
        >
          {items.map((it) => (
            <div key={it.label}>
              {it.separatorBefore && <hr className="my-1.5 border-line-soft" />}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close();
                  it.onClick();
                }}
                className={clsx(
                  "block w-full whitespace-nowrap px-4 py-2 text-left text-sm transition-colors",
                  it.danger ? "text-danger hover:bg-danger-wash" : "text-ink-soft hover:bg-brand-wash hover:text-brand-green",
                )}
              >
                {it.label}
              </button>
            </div>
          ))}
        </div>,
          document.body,
        )}
    </div>
  );
}

export function KebabMenu({ items }: { items: MenuItem[] }) {
  return (
    <Menu
      items={items}
      trigger={(open) => (
        <button
          type="button"
          aria-label="Actions"
          className={clsx(
            "flex h-8 w-8 flex-col items-center justify-center gap-[3px] rounded-lg transition-colors hover:bg-slate-100",
            open && "bg-slate-100",
          )}
        >
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-1 w-1 rounded-full bg-slate-600" />
          ))}
        </button>
      )}
    />
  );
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav className="mb-1.5 flex flex-wrap items-center gap-2 text-[13px]">
      {items.map((it, i) => (
        <span key={it.label} className="flex items-center gap-2">
          {i > 0 && <span className="text-subtle">/</span>}
          {it.href ? (
            <Link href={it.href} className="font-medium text-brand-green hover:text-brand-green-dark hover:underline">
              {it.label}
            </Link>
          ) : (
            <span className="text-muted">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function SearchBox({ placeholder, onSearch }: { placeholder: string; onSearch: (q: string) => void }) {
  const [q, setQ] = useState("");
  return (
    <form
      className="relative w-full sm:w-72"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(q.trim());
      }}
    >
      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-subtle">
        <SearchIcon />
      </span>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        className="kc-input pl-9"
        aria-label={placeholder}
      />
    </form>
  );
}

export function RefreshButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="outline" onClick={onClick}>
      <RefreshIcon /> Refresh
    </Button>
  );
}

export const PER_PAGE_OPTIONS = [10, 25, 50, 100];

export function Pagination({
  first,
  max,
  count,
  hasNext,
  onChange,
}: {
  first: number;
  max: number;
  count: number;
  hasNext: boolean;
  onChange: (first: number, max: number) => void;
}) {
  const box =
    "flex h-8 min-w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white px-2.5 text-sm font-semibold text-slate-600 transition-colors hover:border-brand-green hover:text-brand-green disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft px-4 py-3 text-[13px] text-muted">
      <div className="flex items-center gap-2">
        Rows per page
        <select
          value={max}
          onChange={(e) => onChange(0, Number(e.target.value))}
          className="h-8 cursor-pointer rounded-md border border-zinc-200 bg-white px-2 text-[13px] font-medium text-slate-700 outline-none focus:border-brand-green"
        >
          {PER_PAGE_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <span>
          Showing <b className="text-ink">{count ? `${first + 1}–${first + count}` : "0"}</b>
        </span>
        <button type="button" aria-label="Previous page" disabled={first === 0} onClick={() => onChange(Math.max(0, first - max), max)} className={box}>
          ‹
        </button>
        <span className="flex h-8 min-w-8 items-center justify-center rounded-lg border border-brand-green bg-brand-green px-2.5 text-sm font-semibold text-white">
          {Math.floor(first / max) + 1}
        </span>
        <button type="button" aria-label="Next page" disabled={!hasNext} onClick={() => onChange(first + max, max)} className={box}>
          ›
        </button>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
}: {
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex animate-fade-in items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div role="dialog" aria-modal="true" className="w-full max-w-[440px] animate-pop-in rounded-xl bg-white p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger-tint text-danger">
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        <div className="mt-2 text-sm text-ink-soft">{message}</div>
        <div className="mt-6 flex justify-center gap-3">
          <Button variant="outline" onClick={onCancel} className="flex-1">
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} className="flex-1">
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Title card at the top of each page (same as the DA portal's PageHeader). */
export function PageHeader({
  title,
  subtitle,
  breadcrumb,
  titleAddon,
  actions,
  tabs,
}: {
  title: React.ReactNode;
  subtitle?: string;
  breadcrumb?: React.ReactNode;
  titleAddon?: React.ReactNode;
  actions?: React.ReactNode;
  tabs?: React.ReactNode;
}) {
  return (
    <Card className="mb-5">
      {tabs}
      <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
        <div className="min-w-0">
          {breadcrumb}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[19px] font-bold tracking-tight text-ink sm:text-2xl">{title}</h1>
            {titleAddon}
          </div>
          {subtitle && <p className="mt-1 text-[13px] text-ink-soft sm:text-sm">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </Card>
  );
}

/** One tab in a strip: divided from its neighbour; active one is tinted with a green underline (DA portal style). */
export const tabClass = (active: boolean) =>
  clsx(
    "inline-flex min-w-[110px] shrink-0 items-center justify-center gap-2 whitespace-nowrap border-r border-line px-5 py-3 text-sm transition-colors first:rounded-tl-xl",
    active
      ? "-mb-px border-b-[3px] border-b-brand-green bg-brand-wash font-semibold text-brand-green"
      : "font-medium text-ink-soft hover:bg-surface hover:text-ink",
  );

export function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-full border border-brand-border-soft bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand-green-bright">
      {children}
    </span>
  );
}

export function BoolPill({ value }: { value: boolean }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        value ? "bg-brand-tint text-brand-green-bright" : "bg-slate-100 text-slate-600",
      )}
    >
      {value ? "True" : "False"}
    </span>
  );
}

export function SelectChevron() {
  return (
    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-subtle">
      <ChevronDown />
    </span>
  );
}

// Table styling shared by the list pages (DA portal DataTable look).
export const TABLE = {
  head: "border-y border-line bg-surface text-left text-[13px] font-semibold text-slate-500",
  th: "whitespace-nowrap px-4 py-3 font-semibold",
  row: "border-b border-line-soft transition-colors hover:bg-surface-alt",
  td: "px-4 py-3.5 align-middle text-sm text-slate-700",
  link: "font-semibold text-brand-green hover:text-brand-green-dark hover:underline",
};
