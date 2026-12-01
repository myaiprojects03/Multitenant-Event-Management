"use client";

import { LogIn } from "lucide-react";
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

const FEATURES = [
  ["Event assistant", "Answers from the event's own sessions, speakers and exhibitors, with sources, and refuses what the user may not see."],
  ["Matchmaking", "Explainable recommendations for people, sessions and exhibitors. Contact details appear only after both sides accept."],
  ["BI copilot", "Plain-English questions become guarded, read-only SQL over approved reporting views, with a chart and a summary."],
  ["Workflow agents", "Lead qualification and operations agents draft follow-ups and room changes. A person approves before anything is sent."],
  ["Tenant isolation", "Row-level security on every table. Each token is scoped to one tenant, event and role, and the database enforces it."],
  ["Telemetry", "Every model call is logged with latency, tokens, cache hits and fallbacks, so cost and quality stay visible."],
];

const STEPS = [
  ["Sara Ahmed, attendee", "Ask the assistant, bookmark sessions and review recommendations."],
  ["Maya Chen, exhibitor at MedScan", "See anonymized prospects, then approve the follow-ups the agent drafts."],
  ["Ali Raza, organizer", "Ask the BI copilot, act on anomaly flags and approve a room change."],
];

export default function SignIn() {
  const router = useRouter();
  const { session, ready, signIn } = useSession();
  const personas = useApi<DemoPersona[]>("/auth/demo-users");
  const [picked, setPicked] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);

  // the hosted API sleeps when idle (free tier): say so instead of looking broken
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

  // default to the start of the suggested walkthrough
  const selected =
    personas.data?.find((p) => key(p) === picked) ??
    personas.data?.find((p) => p.full_name === "Sara Ahmed" && p.event_name.startsWith("HealthTech")) ??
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
          <div className="brand-name">EventAI</div>
          <div className="brand-sub">Multi-tenant event platform</div>
        </div>
        <div className="landing-signin">
          <label className="landing-label" htmlFor="demo-user">
            Sign in as
          </label>
          <select
            id="demo-user"
            className="select"
            value={selected ? key(selected) : ""}
            onChange={(e) => setPicked(e.target.value)}
            disabled={personas.loading || busy}
          >
            {personas.loading && <option value="">Loading demo users…</option>}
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
                <div style={{ marginTop: 6 }}>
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
              <span>Waking up the API. The free hosting sleeps when idle, so the first load can take up to a minute.</span>
            </div>
          )}
        </div>
        <div className="spacer" />
        <div className="sidebar-foot">Synthetic data only. Email and platform calls are simulated.</div>
      </aside>

      <main className="landing-main">
        <section className="landing-wrap landing-hero">
          <h1>One platform for every event, with AI that stays inside its lane.</h1>
          <p>
            Assistant, matchmaking, analytics and approval-gated agents for event organizers, exhibitors and
            attendees. Pick a demo user from the sign-in menu: each one gets a token scoped to a single tenant, event and role.
          </p>
        </section>

        <section className="landing-band">
          <div className="landing-wrap landing-grid">
            {FEATURES.map(([title, body]) => (
              <div key={title}>
                <h2>{title}</h2>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="landing-band landing-band-tint">
          <div className="landing-wrap">
            <h2 className="landing-h2">Suggested walkthrough</h2>
            <ol className="landing-steps">
              {STEPS.map(([who, what], i) => (
                <li key={who}>
                  <span className="landing-step">Step {i + 1}</span>
                  <strong>{who}</strong>
                  {what}
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
    </div>
  );
}
