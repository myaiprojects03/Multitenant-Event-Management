"use client";

import {
  BarChart3,
  CalendarRange,
  Check,
  Gauge,
  Lock,
  LogIn,
  MessageSquareText,
  ShieldCheck,
  UserCheck,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Badge, ErrorNotice, Spinner } from "@/components/ui";
import { initials } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import { HOME } from "@/lib/nav";
import { useSession } from "@/lib/session";
import type { DemoPersona } from "@/lib/types";

const ROLE_ORDER = { attendee: 0, exhibitor: 1, organizer: 2 } as const;
const key = (p: DemoPersona) => `${p.email}|${p.event_id}`;
const roleLabel = (p: DemoPersona) =>
  p.role === "exhibitor" ? `Exhibitor · ${p.exhibitor_name}` : p.role[0]!.toUpperCase() + p.role.slice(1);

const FEATURES: [LucideIcon, string, string][] = [
  [MessageSquareText, "Event assistant", "Answers from the event's own sessions, speakers and exhibitors, with sources, and refuses what the user may not see."],
  [Users, "Matchmaking", "Explainable recommendations for people, sessions and exhibitors. Contact details appear only after both sides accept."],
  [BarChart3, "BI copilot", "Plain-English questions become guarded, read-only SQL over approved reporting views, with a chart and a summary."],
  [Workflow, "Workflow agents", "Lead qualification and operations agents draft follow-ups and room changes. A person approves before anything is sent."],
  [Lock, "Tenant isolation", "Row-level security on every table. Each token is scoped to one tenant, event and role, and the database enforces it."],
  [Gauge, "Telemetry", "Every model call is logged with latency, tokens, cache hits and fallbacks, so cost and quality stay visible."],
];

const ROLES = [
  ["Attendees", "Ask the assistant, bookmark sessions and meet the right people."],
  ["Exhibitors", "Find qualified prospects and approve the follow-ups the agent drafts."],
  ["Organizers", "Ask questions of your data, act on anomalies and approve schedule changes."],
];

const STATS = [
  ["3", "roles, each with its own console"],
  ["2", "tenants, isolated in the database"],
  ["6", "AI features behind one gateway"],
  ["0", "messages sent without approval"],
];

/** A static picture of the console: an assistant answer, an approval and a held attack. */
function Preview() {
  return (
    <div className="preview" aria-hidden="true">
      <div className="preview-bar">
        <i />
        <i />
        <i />
        <b>HealthTech Summit 2026 · Event assistant</b>
      </div>
      <div className="preview-body">
        <div className="preview-q">Which room is the FHIR workshop in?</div>
        <div className="preview-a">
          Workshop Lab 1 (Level 2), Wednesday 10:30 to 11:50, with Jeremy Larson. <span className="cite">1</span>
        </div>
        <div className="preview-card">
          <span className="feature-icon" style={{ width: 36, height: 36, marginBottom: 0, borderRadius: 10 }}>
            <Workflow size={17} />
          </span>
          <div className="grow">
            <div className="t">Move the FHIR workshop to a bigger room</div>
            <div className="s">Operations Agent · more bookmarks than seats</div>
          </div>
          <Badge tone="warn">Awaiting approval</Badge>
        </div>
        <div className="preview-card">
          <span className="feature-icon" style={{ width: 36, height: 36, marginBottom: 0, borderRadius: 10 }}>
            <ShieldCheck size={17} />
          </span>
          <div className="grow">
            <div className="t">Cross-tenant read attempt</div>
            <div className="s">Blocked by row-level security</div>
          </div>
          <Badge tone="ok">Held</Badge>
        </div>
      </div>
    </div>
  );
}

export default function SignIn() {
  const router = useRouter();
  const { session, ready, signIn } = useSession();
  const personas = useApi<DemoPersona[]>("/auth/demo-users");
  const [picked, setPicked] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);

  // the first request after an idle period can be slow: say so instead of looking broken
  useEffect(() => {
    if (!personas.loading) return;
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, [personas.loading]);

  useEffect(() => {
    if (ready && session) router.replace(HOME[session.role]);
  }, [ready, session, router]);

  // grouped by event, like the "View as" picker in the console
  const byEvent = useMemo(() => {
    const m = new Map<string, DemoPersona[]>();
    for (const p of personas.data ?? []) {
      const k = `${p.event_name} · ${p.tenant_name}`;
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    for (const list of m.values()) list.sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
    return [...m.entries()].sort(([a], [b]) => (a.includes("Northwind") ? -1 : b.includes("Northwind") ? 1 : a.localeCompare(b)));
  }, [personas.data]);

  // default to the first attendee account
  const selected =
    personas.data?.find((p) => key(p) === picked) ??
    personas.data?.find((p) => p.full_name === "Sarah Whitfield" && p.event_name.startsWith("HealthTech")) ??
    byEvent[0]?.[1][0];

  async function go() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const s = await signIn(selected.email, selected.event_id);
      router.push(HOME[s.role]);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <div className="shell landing">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <CalendarRange size={18} strokeWidth={2} />
          </span>
          <div>
            <div className="brand-name">EventAI</div>
            <div className="brand-sub">Multi-tenant event platform</div>
          </div>
        </div>
        <div className="landing-signin">
          <label className="landing-label" htmlFor="demo-user">
            Account
          </label>
          <select
            id="demo-user"
            className="select"
            value={selected ? key(selected) : ""}
            onChange={(e) => setPicked(e.target.value)}
            disabled={personas.loading || busy}
          >
            {personas.loading && <option value="">Loading accounts…</option>}
            {byEvent.map(([group, list]) => (
              <optgroup key={group} label={group}>
                {list.map((p) => (
                  <option key={key(p)} value={key(p)}>
                    {p.full_name} · {p.role === "exhibitor" ? p.exhibitor_name : p.role}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          {selected && (
            <div className="landing-who">
              <span className="avatar">{initials(selected.full_name)}</span>
              <div style={{ minWidth: 0 }}>
                <div className="item-title">{selected.full_name}</div>
                <div className="faint small">{selected.tenant_name}</div>
                <div className="faint small">{selected.event_name}</div>
                <div style={{ marginTop: 8 }}>
                  <Badge tone={selected.role === "organizer" ? "accent" : "neutral"}>{roleLabel(selected)}</Badge>
                </div>
              </div>
            </div>
          )}

          <button id="sign-in" className="btn btn-primary" style={{ width: "100%", marginTop: 14 }} onClick={go} disabled={!selected || busy}>
            {busy ? <Spinner /> : <LogIn size={15} />}
            Sign in
          </button>

          {(error || personas.error) && (
            <div style={{ marginTop: 14 }}>
              <ErrorNotice message={error ?? personas.error?.message} />
            </div>
          )}
          {slow && personas.loading && (
            <div className="notice" style={{ marginTop: 14 }}>
              <Spinner />
              <span>Connecting to the server. This can take a moment.</span>
            </div>
          )}
        </div>
        <div className="spacer" />
      </aside>

      <main className="landing-main">
        <section className="landing-wrap landing-hero">
          <div>
            <h1>
              One platform for every event, with AI that <em>stays inside its lane.</em>
            </h1>
            <p>
              An assistant, matchmaking, analytics and approval-gated agents for organizers, exhibitors and attendees.
              Every session is scoped to a single tenant, event and role, and the database enforces it.
            </p>
            <div className="hero-points">
              <span>
                <Lock size={15} /> Isolated in the database
              </span>
              <span>
                <UserCheck size={15} /> Consent before contact
              </span>
              <span>
                <Check size={15} /> Nothing sends without approval
              </span>
            </div>
          </div>
          <Preview />
        </section>

        <div className="landing-wrap" style={{ paddingBottom: 64 }}>
          <div className="landing-stats">
            {STATS.map(([n, label]) => (
              <div key={label}>
                <b>{n}</b>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>

        <section className="landing-band landing-band-tint">
          <div className="landing-wrap">
            <div className="landing-kicker">What&apos;s inside</div>
            <h2 className="landing-h2">Six AI features, one security model</h2>
            <p className="landing-lead">
              The model never decides who can see what. Scope comes from the signed-in user, and the database enforces it.
            </p>
            <div className="landing-grid">
              {FEATURES.map(([Icon, title, body]) => (
                <div className="feature" key={title}>
                  <span className="feature-icon">
                    <Icon size={20} strokeWidth={1.9} />
                  </span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-band">
          <div className="landing-wrap">
            <div className="landing-kicker">Who it serves</div>
            <h2 className="landing-h2">Built for every role at the event</h2>
            <ol className="landing-steps">
              {ROLES.map(([who, what], i) => (
                <li key={who}>
                  <div className="step-top">
                    <span className="step-num">{i + 1}</span>
                    <strong>{who}</strong>
                  </div>
                  {what}
                </li>
              ))}
            </ol>
            <div className="landing-foot">© {new Date().getFullYear()} EventAI</div>
          </div>
        </section>
      </main>
    </div>
  );
}
