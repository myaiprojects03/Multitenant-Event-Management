"use client";

import { AlertTriangle, Inbox, Loader2, X, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { NAV } from "@/lib/nav";
import { useEffect, type ReactNode } from "react";

type Tone = "neutral" | "ok" | "warn" | "bad" | "accent";

export function Badge({ tone = "neutral", children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return (
    <span className={`badge${tone === "neutral" ? "" : ` badge-${tone}`}`} title={title}>
      {children}
    </span>
  );
}

const STATUS: Record<string, [string, Tone]> = {
  // workflows
  pending: ["Queued", "neutral"],
  running: ["Drafting", "neutral"],
  awaiting_approval: ["Awaiting approval", "warn"],
  approved: ["Approved", "accent"],
  executing: ["Sending", "accent"],
  completed: ["Completed", "ok"],
  failed: ["Failed", "bad"],
  rejected: ["Rejected", "neutral"],
  expired: ["Expired", "neutral"],
  // outbound actions
  queued: ["Queued", "neutral"],
  retrying: ["Retrying", "warn"],
  sent: ["Sent", "ok"],
  dead_letter: ["Dead letter", "bad"],
  cancelled: ["Cancelled", "neutral"],
  // connections / meetings
  accepted: ["Accepted", "ok"],
  declined: ["Declined", "neutral"],
  // analytics
  ok: ["Answered", "ok"],
  blocked: ["Blocked", "bad"],
  unanswerable: ["Unanswerable", "warn"],
  error: ["Error", "bad"],
};

export function StatusBadge({ status, request }: { status: string; request?: boolean }) {
  // connection / meeting requests: "pending" means waiting for the other person
  if (request && status === "pending") return <Badge tone="warn">Pending</Badge>;
  const [label, tone] = STATUS[status] ?? [status.replace(/_/g, " "), "neutral" as Tone];
  return <Badge tone={tone}>{label}</Badge>;
}

// the page's icon is the one its nav entry uses
const NAV_ICONS = new Map(Object.values(NAV).flatMap((groups) => groups.flatMap((g) => g.items.map((i) => [i.href, i.icon] as const))));

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  const path = usePathname();
  const Icon = [...NAV_ICONS.entries()].find(([href]) => path === href || path.startsWith(href + "/"))?.[1];
  return (
    <div className="page-head">
      {Icon && (
        <span className="page-icon">
          <Icon size={21} strokeWidth={1.9} />
        </span>
      )}
      <div style={{ minWidth: 0 }}>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}

export function Panel({
  title,
  description,
  actions,
  children,
  flush,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  flush?: boolean;
}) {
  return (
    <section className="panel">
      {(title || actions) && (
        <div className="panel-head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {actions && <div className="actions">{actions}</div>}
        </div>
      )}
      {flush ? children : <div className="panel-body">{children}</div>}
    </section>
  );
}

export function Spinner({ size = 14 }: { size?: number }) {
  return <Loader2 size={size} className="spin" aria-label="Loading" />;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Inbox size={20} strokeWidth={1.8} />
      </div>
      <strong>{title}</strong>
      {children}
    </div>
  );
}

/** What a page does, shown before the first question so the page never starts empty. */
export function Starter({ items }: { items: [LucideIcon, string, string][] }) {
  return (
    <section className="panel starter">
      {items.map(([Icon, title, body]) => (
        <div key={title}>
          <span className="starter-icon">
            <Icon size={18} strokeWidth={1.9} />
          </span>
          <h3>{title}</h3>
          <p>{body}</p>
        </div>
      ))}
    </section>
  );
}

export function ErrorNotice({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <div className="notice notice-bad" role="alert">
      <AlertTriangle size={15} />
      <span>{message}</span>
    </div>
  );
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="panel-body" style={{ display: "grid", gap: 10 }}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: ReactNode }[];
}) {
  return (
    <div className="tabs" role="tablist">
      {items.map((it) => (
        <button key={it.value} role="tab" aria-selected={value === it.value} onClick={() => onChange(it.value)}>
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function Drawer({
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true">
        <div className="drawer-head">
          <div style={{ minWidth: 0 }}>
            <h2>{title}</h2>
            {subtitle && <div className="faint small">{subtitle}</div>}
          </div>
          <button className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-foot">{footer}</div>}
      </aside>
    </>
  );
}

export function Meta({ children }: { children: ReactNode }) {
  return <span className="faint small">{children}</span>;
}
