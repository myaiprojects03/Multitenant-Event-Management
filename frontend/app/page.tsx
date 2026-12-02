"use client";

import {
  BarChart3,
  CalendarRange,
  Gauge,
  Lock,
  LogIn,
  MessageSquareText,
  Users,
  Workflow,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { FeatureCarousel, type FeatureSlide } from "@/components/FeatureCarousel";
import { Shell } from "@/components/Shell";
import { RotatingWord } from "@/components/RotatingWord";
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

const FEATURES: FeatureSlide[] = [
  {
    icon: MessageSquareText,
    title: "Event assistant",
    body: "Answers from the event's own sessions, speakers and exhibitors, with sources, and refuses what the user may not see.",
    points: ["Room and time questions answered straight from the schedule", "Numbered sources on every grounded answer", "Private exhibitor content stays with that exhibitor"],
  },
  {
    icon: Users,
    title: "Matchmaking",
    body: "Explainable recommendations for people, sessions and exhibitors. Contact details appear only after both sides accept.",
    points: ["Every match states the facts behind it", "Separate opt-ins for networking and exhibitor matching", "Prospects stay anonymous until a meeting is accepted"],
  },
  {
    icon: BarChart3,
    title: "BI copilot",
    body: "Plain-English questions become guarded, read-only SQL over approved reporting views, with a chart and a summary.",
    points: ["The model sees approved reporting views only", "A SQL guard allows a single SELECT, deny by default", "Runs as a read-only role with a 5-second timeout"],
  },
  {
    icon: Workflow,
    title: "Workflow agents",
    body: "Lead qualification and operations agents draft follow-ups and room changes. A person approves before anything is sent.",
    points: ["Scores and room choices are computed in code", "Approval chains before any message or schedule change", "Idempotent delivery with automatic retries"],
  },
  {
    icon: Lock,
    title: "Tenant isolation",
    body: "Row-level security on every table. Each token is scoped to one tenant, event and role, and the database enforces it.",
    points: ["Postgres row-level security on every table", "Scope comes from the signed-in token, never the model", "Attack tests built into the console"],
  },
  {
    icon: Gauge,
    title: "Telemetry",
    body: "Every model call is logged with latency, tokens, cache hits and fallbacks, so cost and quality stay visible.",
    points: ["Latency, tokens and cost for every route", "Cache hits and model fallbacks at a glance", "Prompts and answers are never stored"],
  },
];

const EVENT_KINDS = ["conference", "trade show", "summit", "expo"];

/** The landing content: shown beside the sign-in panel, or inside the console when signed in. */
function LandingContent() {
  return (
    <main className="landing-main">
      <section className="landing-wrap landing-hero">
        <div>
          <h1>
            One platform for every <RotatingWord words={EVENT_KINDS} srText="event" />,
            <br />
            with AI that stays inside its lane.
          </h1>
          <p>
            An assistant, matchmaking, analytics and approval-gated agents for organizers, exhibitors and attendees.
            Every session is scoped to a single tenant, event and role, and the database enforces it.
          </p>
        </div>
      </section>

      <section className="landing-band landing-band-tint landing-fill">
        <div className="landing-wrap">
          <div className="landing-kicker">What&apos;s inside</div>
          <h2 className="landing-h2">Six AI features, one security model</h2>
          <p className="landing-lead">
            The model never decides who can see what. Scope comes from the signed-in user, and the database enforces it.
          </p>
          <FeatureCarousel slides={FEATURES} />
        </div>
      </section>
    </main>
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

  // signed in (logo click or browser back from the console): same landing content, console sidebar
  if (ready && session) {
    return (
      <Shell key={`${session.user_id}:${session.event_id}`} bare>
        <LandingContent />
      </Shell>
    );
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

      <LandingContent />
    </div>
  );
}
